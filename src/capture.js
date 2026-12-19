// 20 ms at 48 kHz. No output to the local speakers.
class Microphone extends AudioWorkletProcessor {
  frame = new Float32Array(960);
  index = 0;
  process(inputs) {
    for (const sample of inputs[0][0] || []) {
      this.frame[this.index++] = sample;
      if (this.index === 960) {
        this.port.postMessage(this.frame, [this.frame.buffer]);
        this.frame = new Float32Array(960);
        this.index = 0;
      }
    }
    return true;
  }
}
registerProcessor("microphone", Microphone);
