import { chromium } from "@playwright/test";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  channel: "msedge",
  args: ["--mute-audio"],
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
      pathToFileURL("release/preview/Bipovo.html").href + "?play#music",
    );
    await p.waitForSelector('[data-prop="600"]');
    return p;
  }
  const a = await tab(),
    b = await tab();
  await b.click("#nextHouse");
  await a.bringToFront();
  const toy = (id) => a.locator('[data-prop="' + id + '"]');
  await toy(600).click();
  await b.waitForSelector(".royalCall");
  await toy(601).click();
  await toy(602).click();
  await a.waitForTimeout(1000);
  assert.match(await toy(601).getAttribute("data-result"), /^[1-6]$/);
  assert.match(
    await toy(602).getAttribute("data-result"),
    /^[12357] [12357] [12357]$/,
  );
  assert.equal(await a.locator(".dailyResult").count(), 0);
  await a.screenshot({ path: "release/preview/Play-table.png" });
  await toy(604).click();
  const label = toy(604).locator(".dailyResult"),
    before = await label.boundingBox();
  const r = await toy(604).boundingBox();
  await a.mouse.move(r.x + 26, r.y + 23);
  await a.mouse.down();
  await a.mouse.move(r.x + 91, r.y + 66, { steps: 5 });
  await a.mouse.up();
  const after = await label.boundingBox();
  assert(after.x > before.x + 40);
  await toy(603).click();
  await b.waitForSelector(".flyRocket");
  await a.waitForSelector(".flyRocket");
  await toy(603).waitFor({ state: "detached" });
  await a.waitForTimeout(1200);
  await a.screenshot({ path: "release/preview/Flight.png" });
  await a.waitForSelector(".flyRocket", { state: "detached", timeout: 5000 });
  assert.deepEqual(errors, []);
  console.log("Slots, dice, label drag, rocket in two rooms OK");
} finally {
  await browser.close();
}
