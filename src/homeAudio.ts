import capture from "./capture.js?url&no-inline";
const format = { codec: "opus", sampleRate: 48000, numberOfChannels: 1 };
const baseDelay = 0.32;
const maxDelay = 0.8;
const queueLimit = 1.4;
// Seconds on the AudioContext clock. One controller per remote speaker.
export class VoicePlayout {
  next = 0;
  target = baseDelay;
  private lastDip = -Infinity;

  schedule(now: number, duration: number) {
    if (!this.next) this.next = now + this.target;
    const ahead = this.next - now;
    // Bound latency even after the renderer has been stalled for seconds.
    if (ahead > queueLimit) return;
    if (ahead < 0.1) {
      if (now - this.lastDip > 0.4)
        this.target = Math.min(maxDelay, this.target + Math.max(0.04, 0.12 - ahead));
      this.lastDip = now;
    } else if (now - this.lastDip > 5) {
      this.target = Math.max(baseDelay, this.target - duration * 0.01);
    }
    // A delayed batch usually contains the missing interval. Don't insert
    // a whole new startup buffer on top of it. Ease back to target instead.
    const start = ahead < 0.003 ? now + 0.012 : this.next;
    const drift = start - now - this.target;
    const rate = Math.abs(drift) < 0.012 ? 1 :
      1 + Math.max(-0.015, Math.min(0.015, drift * 0.4));
    this.next = start + duration / rate;
    return { start, rate };
  }
}
type Listener = {
  decoder: AudioDecoder;
  gain: GainNode;
  playout: VoicePlayout;
  seq: number;
  ssrc: number;
  expires: number;
};
export class HomeAudio {
  private ctx = new AudioContext({ sampleRate: 48000 });
  private outputLimiter = this.ctx.createDynamicsCompressor();
  private ready = this.ctx.audioWorklet.addModule(capture);
  private streams = new Map<string, Listener>();
  private recent = new Map<string, { target: number; until: number }>();
  private disconnect?: () => void;
  constructor(
    private level: (id: string) => number,
    private active: (id: string, on: boolean) => void,
    private meter: (id: string, value: number) => void,
    private fail: () => void,
  ) {
    // Leave quiet speech unchanged. Limit combined peaks when boosting voices.
    const limiter = this.outputLimiter;
    limiter.threshold.value = -4;
    limiter.knee.value = 4;
    limiter.ratio.value = 16;
    limiter.attack.value = 0.003;
    limiter.release.value = 0.16;
    limiter.connect(this.ctx.destination);
    this.ready.catch(fail);
  }
  async output(id: string) {
    const c = this.ctx as AudioContext & {
      setSinkId?: (id: string) => Promise<void>;
    };
    if (id && !c.setSinkId) throw Error("Output unavailable");
    await c.setSinkId?.(id);
  }
  resume() {
    return this.ctx.resume();
  }
  adjust() {
    for (const [id, s] of this.streams) s.gain.gain.setTargetAtTime(this.level(id), this.ctx.currentTime, 0.02);
  }
  async start(
    stream: MediaStream,
    send: (data: string) => void,
    valid: () => boolean,
    meterId: string,
  ) {
    await Promise.all([this.ready, this.resume()]);
    if (!valid()) return;
    const source = this.ctx.createMediaStreamSource(stream);
    const node = new AudioWorkletNode(this.ctx, "microphone", {
      channelCount: 1,
      channelCountMode: "explicit",
    });
    const [ssrc, initial, clock] = crypto.getRandomValues(new Uint32Array(3));
    let seq = initial,
      frames = 0;
    const encoder = new AudioEncoder({
      error: () => {
        if (valid()) this.fail();
      },
      output: (chunk) => {
        if (!valid()) return;
        // RFC 3550 fixed header, RFC 7587 Opus, 48 kHz RTP clock.
        const bytes = new Uint8Array(12 + chunk.byteLength);
        const header = new DataView(bytes.buffer);
        header.setUint8(0, 0x80);
        header.setUint8(1, 111 | (seq === initial ? 128 : 0));
        header.setUint16(2, seq++);
        header.setUint32(4, clock + Math.round(chunk.timestamp * 0.048));
        header.setUint32(8, ssrc);
        chunk.copyTo(bytes.subarray(12));
        send(btoa(String.fromCharCode(...bytes)));
      },
    });
    this.disconnect = () => {
      node.port.close();
      source.disconnect();
      node.disconnect();
      if (encoder.state !== "closed") encoder.close();
    };
    encoder.configure({ ...format, bitrate: 24000 });
    node.port.onmessage = ({ data }) => {
      if (
        !valid() ||
        encoder.state !== "configured" ||
        encoder.encodeQueueSize > 4
      )
        return;
      let sum = 0;
      for (let i = 0; i < data.length; i++) sum += data[i] * data[i];
      this.meter(meterId, Math.min(1, Math.sqrt(sum / data.length) * 4));
      const frame = new AudioData({
        ...format,
        format: "f32",
        numberOfFrames: 960,
        timestamp: 20000 * frames++,
        data,
      });
      try {
        encoder.encode(frame);
      } finally {
        frame.close();
      }
    };
    source.connect(node).connect(this.ctx.destination);
  }
  stop() {
    this.disconnect?.();
    this.disconnect = undefined;
  }
  receive(id: string, data: string) {
    if (typeof data !== "string" || data.length > 1800) return;
    const bytes = Uint8Array.from(atob(data), (x) => x.charCodeAt(0));
    if (bytes.length < 13 || bytes[0] !== 128 || (bytes[1] & 127) !== 111)
      return;
    const header = new DataView(bytes.buffer),
      seq = header.getUint16(2),
      ssrc = header.getUint32(8);
    let s = this.streams.get(id);
    if (!s || s.ssrc !== ssrc) {
      // A quick second press changes SSRC while the first phrase is still playing.
      // Keep its output connected and start the next phrase after the queued tail.
      if (s) {
        clearTimeout(s.expires);
        if (s.decoder.state !== "closed") s.decoder.close();
      }
      const ctx = this.ctx,
        gain = s?.gain ?? ctx.createGain();
      const playout = new VoicePlayout();
      for (const [peer, hint] of this.recent)
        if (hint.until <= ctx.currentTime) this.recent.delete(peer);
      playout.target = s?.playout.target ?? this.recent.get(id)?.target ?? baseDelay;
      if (s?.playout.next && s.playout.next > ctx.currentTime)
        playout.next = Math.max(s.playout.next, ctx.currentTime + playout.target);
      gain.gain.value = this.level(id);
      if (!s) gain.connect(this.outputLimiter);
      const decoder = new AudioDecoder({
        error: () => {
          if (this.streams.get(id)?.decoder === decoder) this.remove(id);
        },
        output: (frame) => {
          try {
            const live = this.streams.get(id);
            if (
              live?.decoder !== decoder ||
              ctx.state !== "running"
            )
              return;
            const timing = playout.schedule(ctx.currentTime, frame.numberOfFrames / frame.sampleRate);
            if (!timing) return;
            const buffer = ctx.createBuffer(
              1,
              frame.numberOfFrames,
              frame.sampleRate,
            );
            frame.copyTo(buffer.getChannelData(0), {
              format: "f32-planar",
              planeIndex: 0,
            });
            const samples = buffer.getChannelData(0);
            let sum = 0;
            for (let i = 0; i < samples.length; i++) sum += samples[i] * samples[i];
            const amplitude = Math.min(1, Math.sqrt(sum / samples.length) * 4);
            const player = ctx.createBufferSource();
            player.buffer = buffer;
            player.connect(gain);
            player.playbackRate.value = timing.rate;
            player.onended = () => {
              if (this.streams.get(id)?.gain === gain) this.meter(id, amplitude);
            };
            player.start(timing.start);
          } finally {
            frame.close();
          }
        },
      });
      decoder.configure(format);
      s = { decoder, gain, seq: seq - 1, ssrc, playout, expires: 0 };
      this.streams.set(id, s);
      this.active(id, true);
    }
    const delta = (seq - s.seq) & 65535;
    if (!delta || delta > 32767) return;
    s.seq = seq;
    clearTimeout(s.expires);
    const stream = s;
    const expire = () => {
      if (this.streams.get(id) !== stream) return;
      const left = stream.playout.next - this.ctx.currentTime;
      if (this.ctx.state === "running" && left > 0)
        stream.expires = window.setTimeout(expire, Math.ceil(left * 1000) + 60);
      else this.remove(id);
    };
    stream.expires = window.setTimeout(expire, 950);
    if (s.decoder.decodeQueueSize < 80)
      s.decoder.decode(
        new EncodedAudioChunk({
          type: "key",
          timestamp: Math.round(header.getUint32(4) / 0.048),
          data: bytes.subarray(12),
        }),
      );
  }
  private remove(id: string) {
    const s = this.streams.get(id);
    if (!s) return;
    clearTimeout(s.expires);
    if (s.decoder.state !== "closed") s.decoder.close();
    s.gain.disconnect();
    this.streams.delete(id);
    if (s.playout.target > baseDelay)
      this.recent.set(id, { target: s.playout.target, until: this.ctx.currentTime + 30 });
    else this.recent.delete(id);
    this.active(id, false);
    this.meter(id, 0);
  }
  reset() {
    for (const id of this.streams.keys()) this.remove(id);
    this.recent.clear();
  }
  close() {
    this.stop();
    this.reset();
    void this.ctx.close();
  }
}
