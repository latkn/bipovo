import { chromium } from "@playwright/test";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  channel: "msedge",
  args: ["--mute-audio"],
});
try {
  const p = await browser.newPage({ viewport: { width: 1080, height: 780 } });
  const errors = [];
  p.on("pageerror", (e) => {
    errors.push(e.message);
    console.error(e.message);
  });
  p.setDefaultTimeout(13000);
  const url = pathToFileURL("release/preview/Bipovo-Desk.html").href;
  await p.goto(url + "?cat#music", { waitUntil: "domcontentloaded" });
  const kitty = p.locator("#kitty");
  const pose = async (state) => {
    await p.waitForSelector('#kitty[data-visit="' + state + '"]', {
      state: "attached",
    });
    console.log(state);
  };
  const snap = async (name) => {
    const box = await kitty.boundingBox();
    await p.screenshot({
      path: ".tmp-tabby-" + name + ".png",
      clip: {
        x: Math.min(830, box.x - 12),
        y: box.y - 16,
        width: 250,
        height: 158,
      },
    });
  };
  await pose("arrive");
  await pose("nap");
  await p.waitForTimeout(300);
  await snap("nap");
  assert.equal(await kitty.locator("canvas.tabby").count(), 1);
  await kitty.hover();
  await p.mouse.down();
  await p.mouse.move(830, 624, { steps: 5 });
  await kitty.evaluate((e) => {
    if (!e.classList.contains("carried")) throw Error("Not carried");
  });
  await snap("held");
  await p.mouse.up();
  await kitty.click();
  await snap("pet");
  await pose("leave");
  await pose("gone");
  await p.goto(url + "#map", { waitUntil: "domcontentloaded" });
  await p.waitForSelector(".pixi-town");
  await p.waitForTimeout(1300);
  await p.screenshot({ path: ".tmp-tabby-map.png" });
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
