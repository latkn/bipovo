import capture from "./capture.js?url&no-inline";
import { path, voiceFault } from "./voiceDiagnostics";
const format = { codec: "opus", sampleRate: 48000, numberOfChannels: 1 };
const baseDelay = 0.32;
// Leave room for the 100 ms repair copy, decoding and scheduler jitter.
const stableDelay = 0.18;
const maxDelay = 0.8;
const queueLimit = 1.4;
// A rolling 100 ms of compressed packets, scoped to one push-to-talk press.
const repairDistance = 5;
export class VoiceRepair {
  private ring: string[] = [];
  take(packet: string) {
    this.ring.push(packet);
    return this.ring.length > repairDistance ? this.ring.shift() : undefined;
  }
}
function unpack(packet: string) {
  if (typeof packet !== "string" || packet.length > 1800) return;
  let raw: string;
  try { raw = atob(packet); } catch { return; }
  const bytes = Uint8Array.from(raw, x => x.charCodeAt(0));
  if (bytes.length < 13 || bytes.length > 1287 || bytes[0] !== 128 || (bytes[1] & 127) !== 111) return;
  const header = new DataView(bytes.buffer);
  return { seq: header.getUint16(2), ssrc: header.getUint32(8), marker: !!(bytes[1]&128), data: bytes.subarray(12) };
}
// Seconds on the AudioContext clock. One controller per remote speaker.
export class VoicePlayout {
  next = 0;
  target = baseDelay;
  private steadySeconds = 0;
  // Switch only at phrase boundaries. Never skip queued sound to catch up.
  nextPhraseDelay() {
    if (this.target > baseDelay) return this.target;
    return this.steadySeconds >= 1.5 ? stableDelay : this.target;
  }

  private lastDip = -Infinity;
  private lowSince?: number;
  private recovery = 0;

  schedule(now: number, duration: number) {
    if (!this.next) this.next = now + this.target;
    const ahead = this.next - now;
    // Bound latency even after the renderer has been stalled for seconds.
    const previousTarget = this.target;
    if (ahead < this.target - 0.06 || ahead > this.target + 0.06) {
      this.steadySeconds = 0;
      if (this.target < baseDelay) this.target = baseDelay;
    } else {
      this.steadySeconds += duration;
    }
    if (ahead > queueLimit) return;
    if (ahead < 0.1) {
      if (now - this.lastDip > 0.4)
        this.target = Math.max(baseDelay, Math.min(maxDelay, previousTarget + Math.max(0.04, 0.12 - ahead)));
      this.lastDip = now;
    } else if (this.target > baseDelay && now - this.lastDip > 5) {
      this.target = Math.max(baseDelay, this.target - duration * 0.01);
    }
    // A delayed batch usually contains the missing interval. Don't insert
    // a whole new startup buffer on top of it. Ease back to target instead.
    const start = ahead < 0.003 ? now + 0.012 : this.next;
    const drift = start - now - this.target;
    const nominal = Math.abs(drift) < 0.012 ? 1 :
      1 + Math.max(-0.015, Math.min(0.015, drift * 0.4));
    // A long push-to-talk press can drain faster than capture on a busy
    // machine. Only slow further after sustained low headroom. A single
    // delayed batch or the optional 180 ms fast start must not trigger it.
    const floor = Math.min(0.17, this.target - 0.08);
    if (ahead < floor) this.lowSince ??= now;
    else this.lowSince = undefined;
    const needed = this.lowSince !== undefined && now - this.lowSince > 0.25
      ? Math.min(0.055, (floor - ahead) * 0.45) : 0;
    this.recovery += Math.max(-duration * 0.08, Math.min(duration * 0.15, needed - this.recovery));
    const rate = nominal - this.recovery;
    this.next = start + duration / rate;
    return { start, rate };
  }
}
// Hold only packets behind a hole, using time already reserved for playout.
// RTP sequence numbers wrap every 65536 frames. Never wait again for the
// same burst after its deadline, even when several frames were missing.
export class VoiceOrder {
  private next?: number;
  private first = true;
  private queue = new Map<number, { data: Uint8Array; due: number }>();
  private timer?: ReturnType<typeof setTimeout>;
  constructor(private emit: (data: Uint8Array) => void, private onGap?: () => void) {}

  push(seq: number, marker: boolean, data: Uint8Array, budgetMs: number) {
    if (this.queue.has(seq)) return;
    if (this.next === undefined) this.next = seq;
    const distance = (seq - this.next) & 65535;
    if (distance >= 32768) {
      // The first IPC notification can overtake the beginning of a press.
      if (!this.first || distance < 65536 - 12) return;
      this.next = seq;
    }
    if (marker && this.first) this.first = false;
    const wait = this.first ? 135 : Math.min(170, Math.max(0, budgetMs - 45));
    this.queue.set(seq, { data, due: performance.now() + wait });
    this.drain();
  }
  private drain() {
    clearTimeout(this.timer);
    while (this.queue.size) {
      const expected = this.next!;
      if (this.first || !this.queue.has(expected)) {
        let due = Infinity, nearest = 65536;
        for (const [seq, packet] of this.queue) {
          due = Math.min(due, packet.due);
          nearest = Math.min(nearest, (seq - expected) & 65535);
        }
        const left = due - performance.now();
        if (left > 0 && this.queue.size < 16) {
          this.timer = setTimeout(() => this.drain(), Math.ceil(left));
          return;
        }
        this.first = false;
        // Only a skipped sequence number after waiting for repair is a gap.
        // A quiet channel or the start of a new transmission is not.
        if (nearest > 0) this.onGap?.();
        this.next = (expected + nearest) & 65535;
      }
      const seq = this.next!;
      const packet = this.queue.get(seq)!;
      this.queue.delete(seq);
      this.next = (seq + 1) & 65535;
      this.emit(packet.data);
    }
  }
  close() {
    clearTimeout(this.timer);
    this.queue.clear();
  }
}

type Listener = {
  decoder: AudioDecoder;
  gain: GainNode;
  playout: VoicePlayout;
  order: VoiceOrder;
  retired: number[];
  ssrc: number;
  expires: number;
};
export class HomeAudio {
  get state() { return this.ctx.state; }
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
    this.ready.catch(() => { voiceFault("voiceWorklet"); fail(); });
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
    send: (data: string, repair?: string) => void,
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
    const repair = new VoiceRepair();
    const encoder = new AudioEncoder({
      error: () => {
        if (valid()) { voiceFault("voiceEncode"); this.fail(); }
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
        const packet = btoa(String.fromCharCode(...bytes));
        path.encoded = true;
        send(packet, repair.take(packet));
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
      if (valid() && encoder.encodeQueueSize >= 32) voiceFault("voiceQueue");
      if (
        !valid() ||
        encoder.state !== "configured" ||
        encoder.encodeQueueSize >= 32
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
  receive(id: string, data: string, repair?: string) {
    const packet = unpack(data);
    if (!packet) { voiceFault("voicePacket"); return; }
    path.received = true;
    if (this.ctx.state !== "running") voiceFault("voiceSuspended");
    const {seq,ssrc} = packet;
    let s = this.streams.get(id);
    if (!s || s.ssrc !== ssrc) {
      if (s?.retired.includes(ssrc)) return;
      // A quick second press changes SSRC while the first phrase is still playing.
      // Keep its output connected and start the next phrase after the queued tail.
      if (s) {
        clearTimeout(s.expires);
        s.order.close();
        if (s.decoder.state !== "closed") s.decoder.close();
      }
      const ctx = this.ctx,
        gain = s?.gain ?? ctx.createGain();
      const playout = new VoicePlayout();
      for (const [peer, hint] of this.recent)
        if (hint.until <= ctx.currentTime) this.recent.delete(peer);
      const hint = s?.playout.nextPhraseDelay() ?? this.recent.get(id)?.target ?? baseDelay;
      playout.target = hint;
      if (hint < baseDelay) {
        // Read once per phrase. Missing or inaccessible storage keeps the safe buffer.
        playout.target = baseDelay;
        try {
          if (localStorage.getItem("bipovo.fastVoice") === "1") playout.target = hint;
        } catch { /* use the default */ }
      }
      if (s?.playout.next && s.playout.next > ctx.currentTime)
        playout.next = Math.max(s.playout.next, ctx.currentTime + playout.target);
      gain.gain.value = this.level(id);
      if (!s) gain.connect(this.outputLimiter);
      const decoder = new AudioDecoder({
        error: () => {
          if (this.streams.get(id)?.decoder === decoder) {
            voiceFault("voiceDecode");
            this.remove(id);
          }
        },
        output: (frame) => {
          try {
            const live = this.streams.get(id);
            if (live?.decoder !== decoder) return;
            path.decoded = true;
            if (ctx.state !== "running") return voiceFault("voiceSuspended");
            const timing = playout.schedule(ctx.currentTime, frame.numberOfFrames / frame.sampleRate);
            if (!timing) return voiceFault("voiceQueue");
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
              if (this.streams.get(id)?.gain === gain) {
                path.played = true;
                path.zeroGain = gain.gain.value < 0.0001;
                this.meter(id, amplitude);
              }
            };
            player.start(timing.start);
          } catch {
            voiceFault("voicePlay");
          } finally {
            frame.close();
          }
        },
      });
      decoder.configure(format);
      const retired = s ? [s.ssrc, ...s.retired.slice(0, 3)] : [];
      let stamp = 0;
      const order = new VoiceOrder(data => {
        if (decoder.state !== "configured") return;
        if (decoder.decodeQueueSize >= 80) return voiceFault("voiceQueue");
        try { decoder.decode(new EncodedAudioChunk({type:"key", timestamp:stamp, data})); }
        catch { voiceFault("voiceDecode"); return; }
        stamp += 20000;
      }, () => {
        if (this.streams.get(id)?.decoder === decoder) window.showVoiceGap?.(id);
      });
      s = { decoder, gain, order, retired, ssrc, playout, expires: 0 };
      this.streams.set(id, s);
      this.active(id, true);
    }
    const ahead = s.playout.next ? s.playout.next - this.ctx.currentTime : s.playout.target;
    if (repair) {
      const prior = unpack(repair);
      if (prior && prior.ssrc === ssrc && ((seq - prior.seq) & 65535) === repairDistance)
        s.order.push(prior.seq, prior.marker, prior.data, ahead * 1000);
    }
    s.order.push(seq, packet.marker, packet.data, ahead * 1000);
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

  }
  private remove(id: string) {
    const s = this.streams.get(id);
    if (!s) return;
    clearTimeout(s.expires);
    if (s.decoder.state !== "closed") s.decoder.close();
    s.order.close();
    s.gain.disconnect();
    this.streams.delete(id);
    const target = s.playout.nextPhraseDelay();
    if (target !== baseDelay)
      this.recent.set(id, { target, until: this.ctx.currentTime + 30 });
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
