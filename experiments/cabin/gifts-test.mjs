import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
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
  p.setDefaultTimeout(5000);
  await p.goto(pathToFileURL("release/preview/Bipovo-Desk.html").href);
  const pc = p.locator("#desks .seat").nth(1).locator("svg.machine");
  await pc.waitFor();
  await p.waitForTimeout(600);
  for (const [id, ms] of [
    [30, 1280],
    [7, 1540],
    [26, 676],
  ]) {
    await pc.click({ button: "right" });
    await p.click('.airMenu [data-emote="' + id + '"]');
    await p.waitForTimeout(ms);
    await p.screenshot({
      path: ".tmp-gift" + id + ".png",
      clip: { x: 358, y: 156, width: 360, height: 328 },
    });
    await p.waitForTimeout(2400);
  }
  const slot = p.locator('.placed[data-prop="602"]');
  await slot.click();
  await p.waitForSelector(".flyingJackpot");
  await p.waitForTimeout(380);
  await p.screenshot({
    path: ".tmp-jackpot.png",
    clip: { x: 185, y: 96, width: 481, height: 490 },
  });
  await p.waitForSelector("#desks .jackpotChain");
  await p.waitForSelector(".flyingJackpot", { state: "detached" });
  assert.deepEqual(errors, []);
  console.log("Gifts and jackpot OK");
} finally {
  await browser.close();
}
