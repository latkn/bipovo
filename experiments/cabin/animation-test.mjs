import { chromium } from "@playwright/test";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  channel: "msedge",
  args: ["--mute-audio"],
});
try {
  const p = await browser.newPage({ viewport: { width: 980, height: 740 } });
  const errors = [];
  p.on("pageerror", (e) => {
    errors.push(e.message);
    console.error(e.stack);
  });
  p.setDefaultTimeout(16000);
  await p.goto(
    pathToFileURL("release/preview/Bipovo-Village-Pixi.html").href + "#map",
  );
  const map = () => p.waitForSelector("#town.pixi-town .pixi-map");
  const cabin = () => p.waitForSelector(".studio:not(.pixi-away) .web-layer");
  await map();

  await p.locator(".door").nth(1).click();
  await cabin();
  await p.evaluate(() => {
    const d = layout(me.room);
    d.objects = [107, 108, 604].map((id, i) => ({ id, x: 25 + i * 24, y: 66 }));
    d.slots = [];
    renderDecor();
  });

  await p.waitForSelector('[data-prop="604"].web-rendered');
  for (const id of [108, 604]) {
    const results = await p.evaluate(async (id) => {
      const el = document.querySelector('[data-prop="' + id + '"]'),
        art = el.querySelector("svg");
      const samples = new Set();
      if(id===108){
        const rect=PIXI.Graphics.prototype.rect;
        PIXI.Graphics.prototype.rect=function(...args){
          if(this.label==="blossom") samples.add(args.join(","));
          return rect.apply(this,args);
        };
      }
      let gaps = [],
        last;
      el.click();
      const start = performance.now(),
        duration = id === 604 ? 480 : 300;
      while (performance.now() - start < duration) {
        const now = await new Promise((r) => requestAnimationFrame(r));
        if (last) gaps.push(now - last);
        last = now;
        const css = getComputedStyle(art);
        if (id!==108 && css.opacity !== "0")
          samples.add(id === 604 ? css.transform : css.scale);
      }
      return {
        poses: samples.size,
        duration,
        frames: gaps.length + 1,
        longestGap: Math.round(Math.max(...gaps)),
      };
    }, id);
    console.log(id, results);
    assert(results.poses > 1);
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
