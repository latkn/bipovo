import { chromium } from "@playwright/test";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
const b = await chromium.launch({ channel: "msedge" });
try {
  const p = await b.newPage({ viewport: { width: 904, height: 680 } });
  const errors = [];
  p.on("pageerror", (e) => {
    errors.push(e.message);
    console.log(e.message);
  });
  p.setDefaultTimeout(4500);
  p.setDefaultNavigationTimeout(20000);
  const url = pathToFileURL("release/preview/Bipovo-15.html").href;
  await p.goto(url);
  const shot = async (n) => {
    await p.waitForTimeout(500);
    await p.screenshot({ path: "release/preview/Bipovo-" + n + ".png" });
  };
  await shot("15");
  const metrics = () =>
    p.evaluate(() => {
      const t = document.querySelector(".tableTrack");
      return [
        t.scrollWidth,
        t.clientWidth,
        t.scrollLeft,
        ...[".seat", ".placed", ".chest", ".tape", "#ptt"].map(
          (s) => document.querySelector(s).getBoundingClientRect().x,
        ),
      ];
    });
  const start = await metrics();
  console.log(start);
  assert.equal(await p.locator(".seat").count(), 15);
  assert(start[0] > start[1]);
  const swipe = async (x, y, d) => {
    await p.mouse.move(x, y);
    await p.mouse.down();
    await p.mouse.move(x - d, y, { steps: 20 });
    await p.mouse.up();
  };
  await swipe(555, 255, 370);
  await shot("15middle");
  const moved = await metrics();
  console.log(moved);
  for (let i = 3; i < 7; i++) assert(Math.abs(start[i] - moved[i] - 370) < 2);
  assert.equal(start[7], moved[7]);
  assert.equal(await p.locator(".waved").count(), 0);
  for (let i = 0; i < 3; i++) await swipe(800, 397, 720);
  await shot("15end");
  console.log(await metrics());
  const pos = await p.locator(".tape").boundingBox();
  await p.mouse.move(pos.x + 30, pos.y + 24);
  await p.mouse.down();
  await p.mouse.move(10, 440, { steps: 10 });
  await p.waitForFunction(
    () => document.querySelector(".tableTrack").scrollLeft === 0,
    null,
    { timeout: 8500 },
  );
  const chest = await p.locator(".chest").boundingBox();
  await p.mouse.move(chest.x + 30, chest.y + 30);
  await p.mouse.up();
  assert.equal(await p.locator(".tape").count(), 0);
  await p.click("#village");
  await p.click("#fullHouse");
  await shot("empty");
  assert.equal(await p.locator(".seat").count(), 4);
  const touch = await b.newPage({
    viewport: { width: 390, height: 700 },
    hasTouch: true,
    isMobile: true,
  });
  await touch.goto(url);
  const cdp = await touch.context().newCDPSession(touch);
  const touchAt = async (type, x) =>
    cdp.send("Input.dispatchTouchEvent", {
      type,
      touchPoints: x ? [{ x, y: 280 }] : [],
    });
  await touchAt("touchStart", 340);
  for (let x = 320; x > 40; x -= 20) await touchAt("touchMove", x);
  await touchAt("touchEnd", 0);
  await touch.waitForFunction(
    () => document.querySelector(".tableTrack").scrollLeft > 100,
    null,
    { timeout: 3500 },
  );
  assert.deepEqual(errors, []);
} finally {
  await b.close();
}
