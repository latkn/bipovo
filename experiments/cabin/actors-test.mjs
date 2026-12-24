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
  p.setDefaultTimeout(14000);
  p.on("pageerror", (e) => {
    errors.push(e.message);
    if (errors.length < 4) console.log(e.stack);
  });
  await p.goto(pathToFileURL("release/preview/Bipovo-Actors.html").href);
  await p.locator(".door").nth(1).click();
  await p.waitForTimeout(1200);
  console.log(
    await p.evaluate(() => [
      document.querySelectorAll(".machine.pixi-actor").length,
      document.querySelectorAll("#desks .machine").length,
      window.airIcons?.length,
      !!window.cabinActors,
      !!document.querySelector(".playToggle"),
    ]),
  );
  await p.screenshot({ path: ".tmp-actors.png" });
  await p.evaluate(() => {
    window.actorStats = { pixel: 0, icon: 0, present: 0 };
    for (const key of Object.keys(actorStats)) {
      const original = cabinActors[key];
      cabinActors[key] = (...args) => {
        actorStats[key]++;
        return original(...args);
      };
    }
  });
  await p.locator("#desks .machine").first().click();
  await p.locator(".airMenu .airChoice").first().click();
  await p.waitForTimeout(900);
  console.log(await p.evaluate(() => actorStats));
  await p.locator(".playToggle").click();
  await p.locator(".playDock div button").nth(2).click();
  await p.waitForSelector('.playWipe');
  await p.screenshot({ path: ".tmp-impact.png" });
  console.log(
    await p.evaluate(() => [actorStats, !!document.querySelector(".playWipe")]),
  );
  assert(
    await p.evaluate(
      () =>
        actorStats.pixel > 0 && actorStats.icon > 0 && actorStats.present > 0,
    ),
  );
  async function combo(n, selector) {
    await p.locator(".playToggle").click();
    await p.locator(".playDock div button").nth(n).click();
    await p.waitForSelector(selector, { timeout: 5500, state:"attached" });
    console.log(selector, "ok");
  }
  await p.evaluate(()=>{
    const land=window.playLanding;
    window.laughing=new Set();
    window.playLanding=(f,...args)=>{
      if(f.id===1)laughing.add(f.to);
      return land(f,...args);
    };
  });
  await p.locator(".playToggle").click();
  await p.locator(".playDock div button").nth(0).click();
  await p.waitForFunction(()=>laughing.size>=3);
  console.log("laugh ok");
  await combo(1, ".playBit");
  await combo(5, ".flyingHello");
  await combo(3, ".caughtSnow");
  await p.locator(".caughtSnow").first().click();
  await combo(6, ".playFrost");
  await combo(4, ".playShield");
  await p.reload();
  if (await p.locator("#town:not([hidden])").count())
    await p.locator(".door").nth(1).click();
  await p.waitForSelector("#desks svg.pixi-actor", { state: "attached" });
  await p.evaluate(async () => {
    const fly = installThrows(airIcons, (p) =>
      document.querySelector("#desks .seat"),
    );
    const original = window.playLanding;
    window.hits = new Set();
    window.playLanding = (f, ...args) => {
      hits.add(f.id);
      original(f, ...args);
    };
    for (let i = 0; i < airIcons.length; i++) {
      fly(me, i, me, false);
      await new Promise((resolve) => requestAnimationFrame(resolve));
    }
  });
  const missing=await p.evaluate(()=>airIcons.map((_,i)=>i).filter(i=>!hits.has(i)));
  assert.deepEqual(missing, [], "all reaction IDs must land");
  await p.waitForSelector(".throwLayer", { state: "detached" });
  assert.equal(
    await p
      .locator('#desks .machine g[stroke="#acffda"][style*="display: none"]')
      .count(),
    0,
  );
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
