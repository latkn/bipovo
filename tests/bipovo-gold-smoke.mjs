import { chromium } from "@playwright/test";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  channel: "msedge",
  args: ["--mute-audio", "--autoplay-policy=no-user-gesture-required"],
});
try {
  const ctx = await browser.newContext({
    viewport: { width: 904, height: 680 },
  });
  const errors = [];
  async function tab() {
    const p = await ctx.newPage();
    p.on("pageerror", (e) => {
      errors.push(e.message);
      console.log(e.message);
    });
    p.setDefaultTimeout(4000);
    await p.goto(
      pathToFileURL("release/preview/Bipovo.html").href + "?gold#music",
    );
    await p.waitForSelector('[data-prop="600"]');
    return p;
  }
  const a = await tab(),
    b = await tab();
  await b.click("#nextHouse");
  await b.evaluate(() => {
    window.bells = 0;
    const set = AudioParam.prototype.setValueAtTime;
    AudioParam.prototype.setValueAtTime = function (...args) {
      if (args[0] === 880) bells++;
      return set.apply(this, args);
    };
  });
  assert.equal(await b.locator('[data-prop="600"]').count(), 0);
  await a.bringToFront();
  const duck = a.locator('[data-prop="600"]');
  await duck.click();
  await b.waitForFunction(() => bells === 1);
  await duck.click();
  await a.waitForTimeout(300);
  assert.equal(await b.evaluate(() => bells), 1);
  await a.screenshot({ path: "release/preview/Golden-duck.png" });
  await b.evaluate(() => (me.mode = "dnd"));
  await a.waitForTimeout(3950);
  await duck.click();
  await b.waitForTimeout(180);
  assert.equal(await b.evaluate(() => bells), 1);
  const r = await duck.boundingBox();
  await a.mouse.move(r.x + 20, r.y + 20);
  await a.mouse.down();
  await a.mouse.move(900, 400, { steps: 10 });
  await a.mouse.up();
  await b.waitForSelector('[data-prop="600"]');
  assert.equal(await a.evaluate(() => me.room), 2);
  assert.deepEqual(errors, []);
  console.log("Cross-room bells, cooldown, DND and transfer passed");
} finally {
  await browser.close();
}
