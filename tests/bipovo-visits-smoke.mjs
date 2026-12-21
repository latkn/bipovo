import { chromium } from "@playwright/test";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  channel: "msedge",
  args: ["--mute-audio"],
});
const errors = [];
const url = pathToFileURL("release/preview/Bipovo.html").href;
const ctx = await browser.newContext({
  viewport: { width: 1080, height: 840 },
});
async function open(query) {
  const p = await ctx.newPage();
  p.setDefaultTimeout(4900);
  p.on("pageerror", (e) => {
    errors.push(e.message);
    console.log(e.message, e.stack.slice(0, 200));
  });
  await p.addInitScript(() => {
    window.steps = [];
    const native = AudioParam.prototype.setValueAtTime;
    AudioParam.prototype.setValueAtTime = function (f, t) {
      if ([217, 248, 166, 395].includes(f)) steps.push(f);
      return native.call(this, f, t);
    };
  });
  await p.goto(url + query + "#music");
  return p;
}
try {
  const p = await open("?visits&cat");
  const mushroom = p.locator('.placed[data-prop="101"]');
  await mushroom.waitFor();
  const guest = p.locator("#desks .seat").filter({ hasText: "Лера" });
  await guest.waitFor();
  await p.locator("#kitty[data-visit=nap]").click();
  await p.locator("#kitty[data-visit=leave]").waitFor();
  await p.locator("#kitty[data-visit=gone]").waitFor({ state: "attached" });
  assert(await p.evaluate(() => steps.includes(395)));
  await guest.waitFor({ state: "detached" });
  const a = await mushroom.locator("svg").boundingBox();
  await mushroom.click();
  const b = await p.locator(".parcelDeparture .bootWalk svg").boundingBox();
  console.log("start", a, b);
  assert(
    Math.abs(a.x + a.width / 2 - b.x - b.width / 2) < 4 &&
      Math.abs(a.y + a.height - b.y - b.height) < 5,
  );
  await p.locator(".parcelVisit .walker").waitFor();
  await p.locator(".parcelVisit").waitFor({ state: "detached" });
  await mushroom.waitFor();
  console.log(
    "arrived",
    await p.evaluate(() => [me.room, steps]),
    await mushroom.getAttribute("class"),
  );
  assert(
    await p.evaluate(
      () =>
        steps.includes(166) &&
        steps.filter((f) => f === 217 || f === 248).length >= 14,
    ),
  );
  assert((await mushroom.getAttribute("class")).includes("giantToy"));
  await p.locator("#nextHouse").click();
  await p.waitForTimeout(550);
  assert(await p.evaluate(() => me.room === 1));
  assert.equal(await mushroom.count(), 0);
  const p1 = await open("?pair=misha");
  const p2 = await open("?pair=lera");
  await p1.locator("#prevHouse").click();
  const m = p2.locator("#desks .seat").filter({ hasText: "Миша" });
  await m.waitFor();
  assert(await m.evaluate((e) => e.getAnimations().length > 0));
  await p1.locator("#nextHouse").click();
  await m.waitFor({ state: "detached" });
  console.log("Guest left");
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
