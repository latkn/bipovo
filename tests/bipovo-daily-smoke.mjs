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
  const p = await ctx.newPage();
  const errors = [];
  p.on("pageerror", (e) => {
    errors.push(e.message);
    console.log(e.message);
  });
  p.setDefaultTimeout(4000);
  await p.goto(
    pathToFileURL("release/preview/Bipovo.html").href + "?daily#music",
  );
  const names = async () => {
    await p.waitForSelector('#chestBox .toys > [data-act^="toy:"]');
    assert.equal(await p.locator(".dailyRow,.dailyTitle").count(),0);
    const entries = await p.locator('#chestBox .toys > [data-act^="toy:"]').evaluateAll(buttons =>
      buttons.map(b => ({id:Number(b.dataset.act.split(":")[1]),name:b.ariaLabel})));
    const ids=entries.map(e=>e.id);
    assert.equal(ids.length,new Set(ids).size);
    for(const id of [110,6,106,109]){
      const onTable=await p.locator(id===6?".deskTray .tape":'[data-prop="'+id+'"]').count();
      assert.equal(Number(ids.includes(id))+onTable,1);
    }
    return entries.filter(({id})=>id>=200&&id<584).sort((a,b)=>a.id-b.id).map(e=>e.name);
  };
  const today = await names();
  await p.screenshot({ path: "release/preview/Daily.png" });
  await p.locator("#chestBox").screenshot({path:"release/preview/Chest.png"});
  assert.equal(today.length, 3);
  await p.reload();
  assert.deepEqual(await names(), today);
  const q = await p.context().newPage();
  await q.goto(pathToFileURL("release/preview/Bipovo.html").href + "#music");
  q.setDefaultTimeout(4000);
  await p.bringToFront();
  await p.click('[data-act="toy:203"]');
  await q.waitForSelector('[data-prop="203"]');
  const toy = p.locator('[data-prop="203"]');
  await toy.click();
  const outcome = await toy.getAttribute("data-result");
  if (outcome !== null) {
    await q.waitForFunction(
      (v) => document.querySelector('[data-prop="203"]').dataset.result === v,
      outcome,
    );
  } else {
    assert.equal(
      await q.innerText(".dailyResult"),
      await p.innerText(".dailyResult"),
    );
  }
  await q.close();
  const r = await toy.boundingBox();
  await p.mouse.move(r.x + 20, r.y + 20);
  await p.mouse.down();
  await p.mouse.move(900, 410, { steps: 10 });
  await p.mouse.up();
  assert.equal(await p.evaluate(() => me.room), 2);
  await toy.waitFor();
  await p.click(".chest");
  const next = await names();
  assert.equal(next.length, 3);
  assert(!next.some((n) => today.includes(n)));
  await p.click(".foldChest");
  await p.click("#prevHouse");
  await p.click(".chest");
  assert.deepEqual(await names(), today.slice(1));
  await p.reload();
  assert.deepEqual(await names(), today.slice(1));
  await p.click(".foldChest");
  await p.evaluate(() => {
    const Real = Date;
    window.Date = class extends Real {
      constructor(...a) {
        super(...(a.length ? a : [Real.now() + 86400000]));
      }
    };
    window.dispatchEvent(new Event("focus"));
  });
  await p.click(".chest");
  const tomorrow = await names();
  assert.equal(tomorrow.length, 3);
  assert(!today.some((s) => tomorrow.includes(s)));
  console.log(today, next, tomorrow);
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
