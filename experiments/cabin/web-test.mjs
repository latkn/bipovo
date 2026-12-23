import { chromium } from "@playwright/test";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "msedge", args: ["--mute-audio"] });
try {
  for (const width of [980, 390]) {
    const p = await browser.newPage({ viewport: { width, height: 740 } });
    const errors = [];
    p.on("pageerror", (e) => {
      errors.push(e.message);
      console.log(e.message);
    });
    p.setDefaultTimeout(5000);
    await p.goto(pathToFileURL("release/preview/Bipovo-Pixi.html").href);
    await p.locator(".door").nth(1).click();
    await p.waitForSelector(".web-rendered");
    await p.click(".chest");
    await p.click('[data-act="toy:100"]');
    await p.waitForSelector('[data-prop="100"].web-rendered');
    const snap = () =>
      p.evaluate(() =>
        [...document.querySelectorAll(".playmat .placed")].map((e) => [
          e.dataset.prop,
          e.style.left,
          e.style.top,
        ]),
      );

    assert.equal(await p.locator("[data-play], .web-tools").count(), 0);
    const duck = p.locator('[data-prop="100"].web-rendered');
    await duck.scrollIntoViewIfNeeded();
    const box = await duck.boundingBox();
    const initial = await snap();
    const x = box.x + box.width / 2,
      y = box.y + box.height / 2;
    await p.mouse.move(x, y);
    await p.mouse.down();
    await p.mouse.move(x > width / 2 ? x - 55 : x + 55, y - 20, { steps: 10 });
    await p.mouse.up();
    await p.waitForSelector('[data-prop="100"].web-rendered');
    const moved = await snap();
    assert.notDeepEqual(moved, initial);
    await p.screenshot({ path: ".tmp-decor-" + width + ".png" });
    await p.click("#village");
    await p.locator(".door").nth(0).click();
    await p.waitForTimeout(500);
    assert.equal(await p.locator(".playmat [data-prop='100']").count(), 0);
    await p.click("#village");
    await p.locator(".door").nth(1).click();
    await p.waitForSelector('[data-prop="100"].web-rendered');
    assert.deepEqual(await snap(), moved);
    assert.equal(await p.locator(".web-layer").count(), 1);
    assert.deepEqual(errors, []);
    await p.close();
    console.log(width, "OK");
  }
} finally {
  await browser.close();
}
