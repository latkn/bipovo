import { chromium } from "@playwright/test";
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
import vm from "node:vm";

const deck = readFileSync("src/studio-deck.js", "utf8");
const DeckPlayout = vm.runInNewContext(
  readFileSync("src/deck-playout.js", "utf8") + "\nDeckPlayout",
);
function buffer(numberOfChannels, length, sampleRate) {
  const channels = Array.from({ length: numberOfChannels }, () => new Float32Array(length));
  return { length, sampleRate, numberOfChannels, duration: length / sampleRate, getChannelData: i => channels[i] };
}

// Synthetic stereo with a common period of 192 samples. A correctly aligned
// correction preserves each waveform and the relative phase between channels.
const frame = buffer(2, 960, 48000);
for (let i = 0; i < frame.length; i++) {
  frame.getChannelData(0)[i] = Math.sin(2 * Math.PI * (i % 96) / 96);
  frame.getChannelData(1)[i] = Math.cos(2 * Math.PI * (i % 64) / 64);
}
function simulate(supply, stall) {
  const playout = new DeckPlayout();
  let end = 0, shortest = Infinity, longest = 0, adjustments = 0;
  const ctx = {
    currentTime: 0,
    createBuffer: buffer,
    createBufferSource() {
      return {
        connect() {},
        start(at) {
          if (end) assert.ok(Math.abs(at - end) < 1e-8, "gap or overlap");
          if (this.buffer !== frame) {
            adjustments++;
            assert.equal(this.buffer.length % 192, 0);
            for (let c = 0; c < 2; c++) {
              const data = this.buffer.getChannelData(c);
              const original = frame.getChannelData(c);
              for (let i = 0; i < data.length; i++)
                assert.ok(Math.abs(data[i] - original[i % 192]) < 0.00001);
            }
          }
          end = at + this.buffer.duration;
        },
      };
    },
  };
  for (let i = 0; i < 30000; i++) {
    // Ten minutes of ordered audio, with a burst after every ten seconds.
    ctx.currentTime = Math.max(ctx.currentTime, i * 0.02 / supply + (i % 500 === 100 ? stall : 0));
    assert.ok(!playout.full(ctx.currentTime), "healthy frames must not be discarded");
    playout.schedule(ctx, frame);
    shortest = Math.min(shortest, end - ctx.currentTime);
    longest = Math.max(longest, end - ctx.currentTime);
  }
  assert.ok(shortest > 0.04 && longest < 3.5);
  if (supply === 1) assert.equal(adjustments, 0, "don't stretch for isolated late batches");
  else assert.ok(adjustments > 0);
  console.log({ supply, stall, shortest, longest, adjustments });

  assert.ok(playout.full(end - 4));
  for (const [gap, target] of [[0.014, 0.32], [0.65, 0.32], [3, 2.1]]) {
    ctx.currentTime = end + gap;
    end = 0;
    playout.schedule(ctx, frame);
    assert.ok(Math.abs(end - ctx.currentTime - target - 0.02) < 1e-8);
  }
}
simulate(1, 1.65);
simulate(0.9867, 1.45);
simulate(1.012, 1.45);
simulate(0.94, 0.6);

for (const credit of [-960, 960]) {
  const playout = new DeckPlayout();
  const hit = buffer(2, 960, 48000);
  hit.getChannelData(1)[481] = 0.9;
  const source = { connect() {}, start() {} };
  playout.next = DeckPlayout.target;
  playout.credit = credit;
  playout.schedule({ currentTime: 0, createBuffer: buffer, createBufferSource: () => source }, hit);
  assert.equal(source.buffer, hit, "preserve a transient on either channel");
}

const browser = await chromium.launch({
  channel: "msedge",
  headless: true,
  args: ["--mute-audio"],
});
try {
  const page = await browser.newPage();
  await page.goto(pathToFileURL("preview/output.css").href);
  await page.evaluate(() => {
    document.body.innerHTML = '<div id="anchor"></div>';
    window.notifyOutput = (id) => (window.radio = id);
    navigator.mediaDevices.enumerateDevices = async () =>
      ["phones", "speakers"].map((deviceId) => ({
        deviceId,
        kind: "audiooutput",
        label: deviceId,
      }));
    AudioContext.prototype.setSinkId = async function (id) {
      this.route = id;
    };
  });
  await page.addScriptTag({ path: "preview/output.js" });
  await page.evaluate(() => {
    outputPanel(document.querySelector("#anchor"));
    window.mainAudio = villageAudio();
    window.musicAudio = villageAudio({ sampleRate: 48000 }, true);
  });
  const choices = page.locator(".soundOutput select");
  const check = async (a, b) =>
    assert.deepEqual(
      await page.evaluate(() => [radio, mainAudio.route, musicAudio.route]),
      [a, a, b],
    );
  await choices.first().selectOption("phones");
  await check("phones", "phones");
  // Two enumerations can complete out of order when the panel opens as a
  // device changes. An old list must not reset a valid choice.
  await page.evaluate(async () => {
    const media = navigator.mediaDevices;
    const list = media.enumerateDevices;
    const [, speakers] = await list();
    let finish;
    media.enumerateDevices = () =>
      new Promise((resolve) => {
        finish = resolve;
      });
    media.dispatchEvent(new Event("devicechange"));
    media.enumerateDevices = list;
    media.dispatchEvent(new Event("devicechange"));
    await Promise.resolve();
    finish([speakers]);
  });
  await check("phones", "phones");

  // The boombox loses its destination while Web Audio is switching to it.
  await page.evaluate(async () => {
    const media = navigator.mediaDevices;
    const list = media.enumerateDevices;
    const [phones] = await list();
    let finish;
    musicAudio.setSinkId = async (id) => {
      if (id === "speakers")
        await new Promise((resolve) => {
          finish = resolve;
        });
      musicAudio.route = id;
    };
    const select = document.querySelector("[data-deck-output] select");
    select.value = "speakers";
    const switching = select.onchange({ target: select });
    media.enumerateDevices = async () => [phones];
    media.dispatchEvent(new Event("devicechange"));
    await Promise.resolve();
    finish();
    await switching;
    delete musicAudio.setSinkId;
    media.enumerateDevices = list;
  });
  await check("phones", "phones");
  assert.equal(await choices.last().inputValue(), "@general");
  await page.evaluate(() =>
    navigator.mediaDevices.dispatchEvent(new Event("devicechange")),
  );
  await choices.last().selectOption("speakers");
  await check("phones", "speakers");
  await page.evaluate(async () => {
    const retired = villageAudio();
    retired.setSinkId = async () => {
      await retired.close();
      throw new DOMException("Context closed", "InvalidStateError");
    };
    const select = document.querySelector(".soundOutput select");
    select.value = "speakers";
    await select.onchange({ target: select });
  });
  await check("speakers", "speakers");
  await choices.first().selectOption("");
  await check("", "speakers");
  await choices.last().selectOption("@general");
  await check("", "");
  console.log("Independent and linked outputs OK");
  const result = await page.evaluate(
    async (bitrate) => {
      const config = { codec: "opus", sampleRate: 48000, numberOfChannels: 2 };
      let frames = 0,
        maxPacket = 0,
        error = "";
      const fail = (e) => {
        error = String(e);
      };
      const decoder = new AudioDecoder({
        error: fail,
        output(data) {
          if (data.numberOfChannels === 2) frames += data.numberOfFrames;
          data.close();
        },
      });
      decoder.configure(config);
      const encoder = new AudioEncoder({
        error: fail,
        output(chunk) {
          maxPacket = Math.max(maxPacket, 4 * Math.ceil(chunk.byteLength / 3));
          decoder.decode(chunk);
        },
      });
      encoder.configure({ ...config, bitrate });
      for (let n = 0; n < 100; n++) {
        const data = Float32Array.from(
          { length: 1920 },
          (_, i) =>
            0.2 *
            Math.sin(
              ((n * 960 + (i >> 1)) * 2 * Math.PI * (i % 2 ? 440 : 660)) /
                48000,
            ),
        );
        const audio = new AudioData({
          ...config,
          format: "f32",
          numberOfFrames: 960,
          data,
          timestamp: n * 20000,
        });
        encoder.encode(audio);
        audio.close();
      }
      await encoder.flush();
      await decoder.flush();
      encoder.close();
      decoder.close();
      return { frames, maxPacket, error };
    },
    Number(deck.match(/bitrate: (\d+)/)[1]),
  );
  assert.equal(result.error, "");
  assert.ok(result.frames >= 96000 && result.maxPacket <= 3600);
  console.log("Synthetic stereo Opus OK", result);
} finally {
  await browser.close();
}
