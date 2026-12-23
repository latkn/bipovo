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
  await p.waitForTimeout(900);
  await p.screenshot({ path: ".tmp-village.png" });
  await p.evaluate(() => {
    window.testCanvas = document.querySelector(".pixi-map");
    window.crossings = 0;
    new MutationObserver(() => {
      if (testCanvas.classList.contains("pixi-transfer")) window.crossings++;
    }).observe(testCanvas, { attributes: true, attributeFilter: ["class"] });
  });
  await p.locator(".door").nth(1).click();
  await cabin();
  assert.equal(await p.evaluate(() => me.room), 1);
  await p.waitForSelector("#desks .pixi-actor", { state: "attached" });
  await p.locator("#nextHouse").click();
  await p.waitForFunction(() => me.room === 2);
  await cabin();
  console.log("transitions", await p.evaluate(() => window.crossings));
  assert(await p.evaluate(() => window.crossings === 0));
  await p.locator("#prevHouse").click();
  await p.waitForFunction(() => me.room === 1);
  await cabin();
  await p.locator("#village").click();
  await map();
  await p.evaluate(() => {
    for (const person of team) if (person.room === 2) person.room = 0;
    bipMap.select(2);
  });
  await p.waitForSelector('[data-cabin-slot="2"].vacant', {
    state: "attached",
  });
  await p.waitForTimeout(550);
  await p.screenshot({ path: ".tmp-village-empty.png" });
  await p.locator(".door").nth(2).click();
  await cabin();
  await p.locator("#village").click();
  await map();
  assert.equal(await p.locator('[data-cabin-slot="2"].vacant').count(), 1);
  await p.evaluate(() => {
    team[1].room = 2;
    bipMap.select(2);
  });
  assert.equal(await p.locator('[data-cabin-slot="2"].vacant').count(), 0);
  await p.setViewportSize({ width: 575, height: 610 });
  await p.waitForTimeout(700);
  await p.screenshot({ path: ".tmp-village-small.png" });
  await p.emulateMedia({ reducedMotion: "reduce" });
  const before = await p.evaluate(() => crossings);
  await p.locator(".door").first().click();
  await cabin();
  assert.equal(await p.evaluate(() => crossings), before);
  assert(
    await p.evaluate(
      () => testCanvas === document.querySelector(".studio .web-layer"),
    ),
  );
  assert.equal(await p.locator(".web-layer").count(), 1);
  assert.deepEqual(errors, []);
  console.log(
    "Village, entry, arrows, return, vacancy, resize and reduced motion OK",
  );
} finally {
  await browser.close();
}
