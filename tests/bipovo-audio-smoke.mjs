import {toyClips} from "../scripts/table-build.mjs";
import { chromium } from "@playwright/test";
import fs from "node:fs";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  channel: "msedge",
  args: ["--mute-audio"],
});
try {
  const page = await browser.newPage();
  const results = await page.evaluate(
    async (code) => {
      const output = [];
      for (const kind of [
        "melonSplit",
        "melonHit",
        "roundWin",
        "seat",
        "balloonPop",
        "fusePop",
        "postPlane",
        "postStars",
        "postDucks",
        ...Array.from({ length: 10 }, (_, i) => "play" + i),
      ]) {
        const fx = new OfflineAudioContext(1, 110400, 48000);
        // Route recorded cues through the same offline peak check as synthesized sounds.
        let clip;
        class OfflineClip {
          constructor(url){this.url=url;}
          play(){
            clip=(async()=>{
              const src=fx.createBufferSource(), gain=fx.createGain();
              src.buffer=await fx.decodeAudioData(await (await fetch(this.url)).arrayBuffer());
              gain.gain.value=this.volume;
              src.playbackRate.value=this.playbackRate;
              src.connect(gain).connect(fx.destination);
              src.start();
            })();
            return clip;
          }
        }
        const render = Function(
          "Audio",
          "fx",
          "me",
          "silent",
          "localStorage",
          code + ";return toySound;",
        )(OfflineClip, fx, { mode: "open" }, () => false, {
          getItem: () => '{"level":100}',
        });
        render(kind);
        await clip;
        const samples = (await fx.startRendering()).getChannelData(0);
        output.push({
          kind,
          peak: samples.reduce((n, x) => Math.max(n, Math.abs(x)), 0),
          pcm:
            kind === "postDucks" || kind.startsWith("melon")
              ? Array.from(samples)
              : null,
        });
      }
      return output;
    },
    fs.readFileSync("preview/toy-sounds.js", "utf8").replace('"__TOY_CLIPS__"',toyClips()),
  );
  for (const { kind, peak } of results)
    assert(peak > 0 && peak < 0.5, kind + " " + peak);
  function writeCue(samples, filename) {
    const wav = Buffer.alloc(44 + samples.length * 2);
    wav.write("RIFF");
    wav.writeUInt32LE(wav.length - 8, 4);
    wav.write("WAVEfmt ", 8);
    wav.writeUInt32LE(16, 16);
    wav.writeUInt16LE(1, 20);
    wav.writeUInt16LE(1, 22);
    wav.writeUInt32LE(48000, 24);
    wav.writeUInt32LE(96000, 28);
    wav.writeUInt16LE(2, 32);
    wav.writeUInt16LE(16, 34);
    wav.write("data", 36);
    wav.writeUInt32LE(wav.length - 44, 40);
    for (let i = 0; i < samples.length; i++)
      wav.writeInt16LE(Math.round(32767 * samples[i]), 44 + 2 * i);
    fs.writeFileSync("release/preview/" + filename + ".wav", wav);
  }
  writeCue(results[1].pcm.slice(0, 24000).concat(results[0].pcm), "Watermelon");
  writeCue(results.find((x) => x.kind === "postDucks").pcm, "DuckMarch");
  console.log(results.length, "sounds rendered");
} finally {
  await browser.close();
}
