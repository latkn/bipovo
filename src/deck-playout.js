// The capture device and the listener's sound card have independent clocks.
// Only music gets a two-second head start. The radio has its own playout.
class DeckPlayout {
  static target = 2.1;
  next = 0;
  average = DeckPlayout.target;
  credit = 0;
  last = 0;

  full(now) {
    return this.next - now > DeckPlayout.target + 1.5;
  }

  schedule(ctx, input, gain) {
    const now = ctx.currentTime;
    if (this.next < now + 0.005) {
      // Refill once after a real underrun. A late batch may contain the
      // entire missing interval, so use a shorter restart for small stalls.
      const lateBatch = this.next > 0 && now - this.next < DeckPlayout.target;
      this.next = now + (lateBatch ? 0.32 : DeckPlayout.target);
      this.average = DeckPlayout.target;
      this.credit = 0;
    }

    // Measure on the output clock. A batch of 80 packets after a network
    // stall is a single timing observation, not 80 consecutive slow frames.
    const elapsed = Math.min(0.04, Math.max(0, now - this.last));
    this.last = now;
    this.average += (this.next - now - this.average) * elapsed / 1.2;
    const error = DeckPlayout.target - this.average;
    // Ignore ordinary timing jitter. A sustained 1% shortfall should settle
    // about 140 ms below target, retaining most of the reserve for bursts.
    const correction = Math.sign(error) * Math.min(0.1, Math.max(0, Math.abs(error) - 0.08) * 0.16);
    this.credit = Math.max(-input.length, Math.min(input.length, this.credit + input.length * correction));

    // Accumulate fractional corrections. At normal speed most frames go
    // straight through. Keep pitch and stereo alignment when clocks diverge.
    let buffer = input;
    if (Math.abs(this.credit) >= 384 && input.length === 960) {
      buffer = alignMusicFrame(ctx, input, this.credit);
      this.credit -= buffer.length - input.length;
    }
    const node = ctx.createBufferSource();
    node.buffer = buffer;
    node.connect(gain);
    node.start(this.next);
    this.next += buffer.duration;
  }
}

// Waveform-similarity overlap-add within one 20 ms Opus frame at 48 kHz.
// Match two 6 ms windows 4–12 ms apart. Both channels use the same splice.
// No pitch shift, extra capture, or audio history across frames.
function alignMusicFrame(ctx, input, credit) {
  const channels = Array.from({ length: input.numberOfChannels }, (_, i) => input.getChannelData(i));
  const first = 48, overlap = 288;
  // Don't skip or repeat a short isolated attack between two quiet windows.
  // Another frame will arrive in 20 ms. Keep the outstanding correction bounded.
  for (const samples of channels) {
    let peak = 0, power = 0;
    for (let i = 0; i < samples.length; i++) {
      const square = samples[i] * samples[i];
      peak = Math.max(peak, square);
      power += square;
    }
    if (peak * samples.length > power * 32) return input;
  }
  function mismatch(offset, stride) {
    let difference = 0, power = 0;
    for (const samples of channels) {
      for (let i = first; i < first + overlap; i += stride) {
        const a = samples[i], b = samples[i + offset];
        difference += (a - b) * (a - b);
        power += a * a + b * b;
      }
    }
    return difference / (power + 1e-10);
  }
  let best = Infinity, lag = 384;
  for (let offset = 192; offset <= 576; offset++) {
    const score = mismatch(offset, 4);
    if (score < best) {
      best = score;
      lag = offset;
      if (best === 0) break;
    }
  }
  // Recheck the winning alignment at full resolution. Prefer the next
  // frame for noise unless the outstanding correction reaches one frame.
  if (mismatch(lag, 1) > 0.65 && Math.abs(credit) < input.length) return input;
  const from = credit > 0 ? first + lag : first;
  const to = credit > 0 ? first : first + lag;
  const output = ctx.createBuffer(channels.length, input.length + from - to, input.sampleRate);
  channels.forEach((samples, channel) => {
    const out = output.getChannelData(channel);
    out.set(samples.subarray(0, from));
    for (let i = 0; i < overlap; i++) {
      const mix = i / (overlap - 1);
      out[from + i] = samples[from + i] * (1 - mix) + samples[to + i] * mix;
    }
    out.set(samples.subarray(to + overlap), from + overlap);
  });
  return output;
}
