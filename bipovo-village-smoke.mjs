import { chromium } from "@playwright/test";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  channel: "msedge",
  args: ["--mute-audio"],
});
try {
  const p = await browser.newPage({ viewport: { width: 1040, height: 800 } });
  p.setDefaultTimeout(5800);
  const url = pathToFileURL("release/preview/Bipovo.html").href;
  const errors = [];
  p.on("pageerror", (e) => {
    errors.push(e.message);
    if (errors.length < 3) console.log(e.message);
  });
  await p.goto(url + "#start");
  await p.waitForTimeout(500);
  await p.screenshot({ path: "release/preview/Bipovo.png" });
  console.log(
    await p
      .locator(".tagline")
      .first()
      .evaluate((el) => el.innerHTML.slice(0, 120)),
  );
  await p.goto(url + "?games&melon#music");
  assert.equal(await p.locator("#partyLab select").first().inputValue(), "10");
  await p.evaluate(() => {
    const old = AudioContext.prototype.createOscillator;
    window.tones = 0;
    AudioContext.prototype.createOscillator = function (...args) {
      if (new Error().stack.includes("toySound")) window.tones++;
      return old.apply(this, args);
    };
  });
  await p.locator("#partyPanel .gameKey").click();
  await p.locator(".melonHelmet").first().waitFor();
  await p.waitForTimeout(720);
  assert((await p.evaluate(() => window.tones)) > 0);
  await p.screenshot({ path: "release/preview/Helmet.png" });
  for (let k = 0; k < 4; k++) {
    await p.goto(url + "?post&test=" + k + "#music");
    const id = k===3?101:1103+k;
    const source = p.locator('[data-act="toy:' + id + '"]');
    await source.waitFor();
    assert.equal(await p.locator(".parcelShelf").count(), 0);
    if (k === 1) {
      await p
        .locator("#chestBox")
        .screenshot({ path: "release/preview/Chest.png" });
      const r = await source.boundingBox();
      const box = await p.locator(".playmat").boundingBox();
      await p.mouse.move(r.x + r.width / 2, r.y + r.height / 2);
      await p.mouse.down();
      await p.mouse.move(box.x + box.width * 0.38, box.y + box.height * 0.65, {
        steps: 15,
      });
      await p.mouse.up();
    } else await source.click();
    const item = p.locator('[data-prop="' + id + '"]');
    await p.evaluate(()=>{
      window.calls=[];
      const old=AudioContext.prototype.createOscillator;
      AudioContext.prototype.createOscillator=function(){window.calls.push(performance.now());return old.call(this)};
    });
    await item.click();
    await p.locator(".parcelDeparture").waitFor();
    assert.equal(await item.count(), 0);
    const before=await p.evaluate(()=>window.calls.length);
    await p.locator(".parcelVisit").waitFor();
    console.log("visit",id,await p.evaluate(()=>window.calls.length),before);
    if(k===1)assert(await p.evaluate(()=>window.calls.length)>=before+18);
    if(k===0)await p.locator(".crater").waitFor();
    if(k===3)await p.locator(".parcelVisit .walker").waitFor();
    if(k!==0)assert.equal(await p.locator(".parcelVisit b").count(), 0);
    if (k === 1) {
      await p.waitForTimeout(2240);
      const rect = await p.locator(".tableTrack").boundingBox();
      await p.screenshot({
        path: "release/preview/Ducks.png",
        clip: {
          x: rect.x,
          y: rect.y + rect.height - 200,
          width: rect.width,
          height: 200,
        },
      });
      await p.locator(".parcelVisit b").waitFor();
    }
    assert.equal(await p.locator(".parcelVisit span").count(), [1, 5, 16, 1][k]);
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
