import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
const b = await chromium.launch({ channel: "msedge", args: ["--mute-audio"] });
try {
  const p = await b.newPage({ viewport: { width: 1100, height: 840 } });
  p.setDefaultTimeout(4000);
  const errors = [];
  p.on("pageerror", (e) => {
    errors.push(e.message);
    console.log(e.message);
  });
  await p.goto(
    pathToFileURL("release/preview/Bipovo-15.html").href + "?magic#music",
  );
  const g = p.locator(".garlandSwitch");
  await g.waitFor();
  const bulb = p.locator(".bulbGlass").nth(7);
  const r = await bulb.boundingBox();
  console.log(
    r,
    await g.boundingBox(),
    await p.evaluate(
      () => document.querySelector("meta[name=bipovo-toys]")?.outerHTML,
    ),
  );
  const click = () => p.mouse.click(r.x + r.width / 2, r.y + r.height / 2);
  await click();
  assert.equal(await g.getAttribute("aria-pressed"), "false");
  assert.equal(
    await bulb.evaluate((el) => getComputedStyle(el).fill),
    "rgb(73, 55, 76)",
  );
  await p.reload();
  await g.waitFor();
  assert.equal(await g.getAttribute("aria-pressed"), "false");
  await click();
  assert.equal(await g.getAttribute("aria-pressed"), "true");
  await p.evaluate(() =>
    getSelection().selectAllChildren(document.querySelector("#desks")),
  );
  const t = p.locator('[data-prop="101"]'),
    rect = await t.boundingBox();
  await p.mouse.move(rect.x + 20, rect.y + 20);
  await p.mouse.down();
  await p.mouse.move(rect.x + 80, rect.y + 35, { steps: 10 });
  await p.mouse.up();
  assert.equal(await p.evaluate(() => getSelection().isCollapsed), true);
  assert(Math.abs(rect.x - (await t.boundingBox()).x) > 20);
  await p.evaluate(() => {
    const original = AudioContext.prototype.createOscillator;
    window.tones = 0;
    AudioContext.prototype.createOscillator = function (...args) {
      if(new Error().stack.includes("toySound"))window.tones++;
      return original.apply(this, args);
    };
  });
  const tree = p.locator('[data-prop="5"]');
  await tree.click();
  assert.equal(await p.evaluate(() => window.tones), 2);
  await p.evaluate(() => run("sound"));
  await p.click("#villageTones summary");
  await p.locator('[data-cue="toys"]').click();
  assert.equal(
    await p.evaluate(
      () => JSON.parse(localStorage.getItem("bipovo.sounds.v1")).toys,
    ),
    false,
  );
  await p.keyboard.press("Escape");
  await p.waitForTimeout(500);
  const before = await p.evaluate(() => window.tones);
  await tree.click();
  assert.equal(await tree.locator(".lights").count(), 0);
  assert.equal(await p.evaluate(() => window.tones), before);
  await p.locator(".chest").first().click();
  await p.locator('[data-act="customToy"]').click();
  assert.equal(
    await p.locator("#toyName").evaluate((e) => getComputedStyle(e).userSelect),
    "text",
  );
  assert.equal(
    await p
      .locator("#toyPrompt")
      .evaluate((e) => getComputedStyle(e).userSelect),
    "text",
  );
  assert.deepEqual(errors, []);
  console.log("Garland, drag, sound switch OK");
} finally {
  await b.close();
}

