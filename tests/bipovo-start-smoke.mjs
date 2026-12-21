import { chromium } from "@playwright/test";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
const b = await chromium.launch({ channel: "msedge" });
try {
  const p = await b.newPage({
    viewport: { width: 904, height: 680 },
    deviceScaleFactor: 1,
  });
  const errors = [];
  p.on("pageerror", (e) => {
    errors.push(e.message);
    console.log(e.message);
  });
  p.setDefaultTimeout(4000);
  p.setDefaultNavigationTimeout(20000);
  await p.goto(pathToFileURL("release/preview/Bipovo.html").href);
  const click = (s) => p.locator(s).first().click(),
    shot = async (name) => {
      await p.waitForTimeout(260);
      await p.screenshot({ path: "release/preview/Bipovo-" + name + ".png" });
    };
  await shot("first");
  await click("#createTown");
  await p.fill("#nickname", "Саша");
  await p.fill("#townName", "Северный свет");
  await click('#dyes button:nth-child(2)');
  await shot("found");
  await click("#resident .mainKey");
  await shot("post");
  const code = await p.inputValue("#passCode");
  await click("#copyPost");
  await click("#toVillage");
  await shot("vmap");
  await click("#enterTown");
  assert.equal(await p.locator(".seat").count(), 1);
  await click("#prevHouse");
  await p.waitForFunction(()=>rooms[me.room]==="Кухня");
  await p.reload();
  await p.locator(".seat").first().waitFor();
  assert.equal(await p.evaluate(() => rooms[me.room]), "Кухня");
  assert.equal(await p.evaluate(() => me.name), "Саша");
  assert.equal(await p.locator("#town").isVisible(), false);
  await click("#village");
  await click("#inviteMap");
  await click("#asGuest");
  await click("#readPost .mainKey");
  await shot("newbie");
  await p.fill("#nickname", "Оля");
  await click("#resident .mainKey");
  assert.equal(await p.locator(".seat").count(), 2);
  await click("#village");
  await click("#menuMap");
  await click("#joinTown");
  await p.fill("#letterCode", "неверно");
  await click("#readPost .mainKey");
  assert.match(await p.innerText("#letterError"), /не найден/);
  await p.fill("#letterCode", code);
  await click("#readPost .mainKey");
  await click("#gameBack");
  await click("#exampleLetter");
  await p.fill("#nickname", "Вася");
  await click("#resident .mainKey");
  assert.equal(await p.locator(".seat").count(), 4);
  await click("#village");
  await click("#menuMap");
  await p.setViewportSize({ width: 375, height: 660 });
  await shot("narrow");
  await p.reload();
  await p.locator(".seat").first().waitFor();
  await click("#village");
  await click("#menuMap");
  await click("#travel0");
  await click("#village"); await p.waitForSelector("#menuMap"); assert.equal(await p.innerText("#townLabel"), "Северный свет");
  await click("#menuMap");
  await click("#playSolo");
  assert.equal(await p.locator(".seat").count(), 1);
  assert.deepEqual(errors, []);
  console.log("OK");
} finally {
  await b.close();
}
