// Stereo Opus input, 20 ms per frame. Never monitor the captured stream locally.
class DeckCapture extends AudioWorkletProcessor {
  frame = new Float32Array(1920);
  offset = 0;
  process(inputs) {
    const [left, right = left] = inputs[0];
    if (!left) return true;
    for (let i = 0; i < left.length; i++) {
      this.frame[this.offset++] = left[i];
      this.frame[this.offset++] = right[i];
      if (this.offset === this.frame.length) {
        this.port.postMessage(this.frame, [this.frame.buffer]);
        this.frame = new Float32Array(1920);
        this.offset = 0;
      }
    }
    return true;
  }
}
registerProcessor("deck-capture", DeckCapture);
