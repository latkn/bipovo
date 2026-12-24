import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  channel: "msedge",
  args: ["--mute-audio"],
});
try {
  const page = await browser.newPage();
  await page.addScriptTag({ path: "preview/print-view.js" });
  for (const [w, h, noise] of [
    [2560, 1440, 0],
    [1800, 2400, 36],
    [720, 480, 180],
  ]) {
    const sample = await page.evaluate(
      async ([w, h, noise]) => {
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        const pixels = ctx.createImageData(w, h);
        let seed = 5;
        for (let y = 0; y < h; y++)
          for (let x = 0; x < w; x++) {
            const i = 4 * (y * w + x);
            seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
            const shade = noise * (seed / 4294967296 - 0.5);
            pixels.data[i] = 60 + (150 * x) / w + shade;
            pixels.data[i + 1] = 80 + (100 * y) / h + shade;
            pixels.data[i + 2] = 110 + 60 * Math.sin(x / 35 + y / 75) + shade;
            pixels.data[i + 3] = 255;
          }
        ctx.putImageData(pixels, 0, 0);
        ctx.font = "32px sans-serif";
        ctx.fillText("Bipovo 0123456789", 35, 72);
        const { url, printView } = printImages(canvas);
        const inspect = async (src) => {
          const img = new Image();
          img.src = src;
          await img.decode();
          return [img.naturalWidth, img.naturalHeight, src.length];
        };
        return { small: await inspect(url), view: await inspect(printView) };
      },
      [w, h, noise],
    );
    console.log(w, h, noise, sample);
    assert(sample.small[2] <= 30000 && sample.view[2] <= 144000);
    assert(Math.max(...sample.view.slice(0, 2)) <= 1920);
    assert(Math.abs(sample.view[0] / sample.view[1] - w / h) < 0.01);
  }
} finally {
  await browser.close();
}
