import { chromium } from "@playwright/test";
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
import vm from "node:vm";

const deck = readFileSync("src/studio-deck.js", "utf8");
const schedule = vm.runInNewContext(
  "(" +
    deck.slice(
      deck.indexOf("function scheduleDeck"),
      deck.indexOf("function listenDeck"),
    ) +
    ")",
);
const s = { ctx: { currentTime: 0 }, time: 0 };
let end = 0;
const node = {
  playbackRate: {},
  start(at) {
    if (end) assert.ok(Math.abs(at - end) < 1e-8);
    end = at + 0.02 / this.playbackRate.value;
  },
};
for (let i = 0; i < 30000; i++) {
  // Ordered delivery with a 300 ms stall every five seconds.
  s.ctx.currentTime = Math.max(
    s.ctx.currentTime,
    i * 0.02 + (i % 250 === 100 ? 0.3 : 0),
  );
  schedule(s, node, 0.02);
}
s.ctx.currentTime = end + 0.014;
end = 0;
schedule(s, node, 0.02);
assert.ok(end - s.ctx.currentTime < 0.13);
s.ctx.currentTime += 2;
end = 0;
schedule(s, node, 0.02);
assert.ok(end - s.ctx.currentTime > 1.24);
console.log("10 simulated minutes, 300 ms stalls, restart OK");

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
