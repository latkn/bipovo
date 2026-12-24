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
    const grip = width === 980 ? 12 : 0;
    await p.mouse.move(x + grip, y + 5);
    await p.mouse.down();
    const targetX = x > width / 2 ? x - 55 : x + 55;
    await p.mouse.move(targetX + grip, y - 15, { steps: 10 });
    await p.mouse.up();
    await p.waitForSelector('[data-prop="100"].web-rendered');
    let moved = await snap();
    const shifted = await duck.boundingBox();
    assert(Math.abs(shifted.x + shifted.width / 2 - targetX) < 2, "Keep the original grip");
    assert.notDeepEqual(moved, initial);
    if (width === 980) {
      const base = p.locator('.playmat [data-prop="1"]');
      const center = async (el) => {
        const r = await el.boundingBox();
        return [r.x + r.width / 2, r.y + r.height / 2];
      };
      // Leave space for the full push away from the left-hand obstruction.
      await p.evaluate(()=>{
        layout(me.room).objects.find(o=>o.id===1).x=35;
        renderDecor();
      });
      await base.waitFor();
      await p.waitForTimeout(300);
      const [x0, y0] = await center(base);
      const drag = async (x, y) => {
        await p.mouse.move(...(await center(duck)));
        await p.mouse.down();
        await p.mouse.move(x, y, { steps: 32 });
        await p.mouse.up();
        await p.waitForSelector('[data-prop="100"].web-rendered');
        await p.waitForTimeout(100);
      };
      await drag(x0 + 85, y0);
      await drag(x0 - 20, y0);
      const [left, top] = await center(base);
      assert(left < x0 - 35, "Neighbour should move left");
      assert(Math.abs(top - y0) < 3);
      const still = await snap();
      await p.waitForTimeout(450);
      assert.deepEqual(await snap(), still);
      await drag(left + 65, top - 22);
      await drag(left + 12, top - 22);
      assert(Math.abs((await center(base))[0] - left) < 1, "Depth allows overlap");
      assert(
        +(await duck.evaluate((n) => n.style.getPropertyValue("--prop-order"))) <
          +(await base.evaluate((n) => n.style.getPropertyValue("--prop-order"))),
      );
      moved = await snap();
      await p.click(".chest");
      const donut = p.locator('[data-act="toy:104"]');
      await donut.scrollIntoViewIfNeeded();
      await p.mouse.move(...(await center(donut)));
      await p.mouse.down();
      await p.mouse.move(left, top, { steps: 20 });
      assert(await p.evaluate(() => propShape.profiles.has(104)));
      assert.notDeepEqual(await snap(), moved, "Pulling from chest previews displacement");
      await p.mouse.move(30, 80, { steps: 10 });
      await p.mouse.up();
      assert.deepEqual(await snap(), moved, "Cancelled placement restores neighbours");
      await p.keyboard.press("Escape");
    }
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
