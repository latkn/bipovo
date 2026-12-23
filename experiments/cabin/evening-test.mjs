import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
const browser = await chromium.launch({
  channel: "msedge",
  args: ["--mute-audio"],
});
try {
  const p = await browser.newPage({ viewport: { width: 980, height: 740 } });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.setDefaultTimeout(6000);
  await p.goto(pathToFileURL("release/preview/Bipovo-Evening.html").href);
  await p.locator(".door").nth(1).click();
  const lamp = p.locator(".eveningLamp");
  await p.waitForSelector(".deckLamp[data-off=true]");
  await lamp.click();
  assert.equal(await lamp.getAttribute("aria-pressed"), "false");
  await lamp.click();
  assert.equal(await lamp.getAttribute("aria-pressed"), "true");
  const cup = p.locator('.placed.web-rendered[data-prop="107"]');
  const r = await cup.boundingBox();
  await p.mouse.move(r.x + r.width / 2, r.y + r.height / 2);
  await p.mouse.down();
  await p.mouse.move(r.x - 60, r.y + 12, { steps: 10 });
  await p.mouse.up();
  await cup.waitFor();
  assert(r.x - (await cup.boundingBox()).x > 60);
  await p.reload();
  await p.locator(".door").nth(1).click();
  await cup.waitFor();
  assert.equal(await cup.count(), 1);
  assert.deepEqual(errors, []);
  console.log("Evening, lamp, tea, reload OK");
} finally {
  await browser.close();
}
