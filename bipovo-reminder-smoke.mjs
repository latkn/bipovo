import { chromium } from "@playwright/test";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "msedge" });
try {
  const p = await browser.newPage({ viewport: { width: 904, height: 680 } });

  p.on("pageerror", console.error);
  await p.addInitScript(() => {
    window.AudioContext = class extends AudioContext {
      constructor() {
        super();
        window.testTune = this;
      }
    };
  });
  await p.clock.setFixedTime(new Date("2026-12-18T12:00:00Z"));
  const url = pathToFileURL("release/preview/Bipovo.html").href;
  await p.goto(url + "#start");
  await p.screenshot({ path: "release/preview/Bipovo-title.png" });
  await p.click("#menuTune", { timeout: 3000 });
  await p.click("#menuTune");

  assert.equal(await p.evaluate(() => testTune.state), "running");
  await p.click("#tryCrowd");
  assert.equal(await p.evaluate(() => testTune.state), "closed");
  await p.goto(url + "#crowd");
  await p.waitForTimeout(650);
  const board = p.locator(".boardProp");
  let b = await board.boundingBox();
  await p.mouse.move(b.x + 30, b.y + 30);
  await p.mouse.down();
  await p.mouse.move(485, 357, { steps: 10 });
  await p.mouse.up();
  await p.waitForTimeout(300);
  console.log(await board.getAttribute("class"), await board.boundingBox());
  await p.screenshot({ path: "release/preview/Bipovo-reminder.png" });
  await p.reload();
  await p.waitForTimeout(500);

  assert.ok(Math.abs((await board.boundingBox()).x - 452) < 2);
  await board.click();
  await p.waitForSelector("#popup[open]", { timeout: 2000 });
  await p.clock.setFixedTime(new Date("2026-07-18T12:00:00Z"));
  await p.goto(url + "?summer#start");
  await p.screenshot({ path: "release/preview/Bipovo-summer.png" });
} finally {
  await browser.close();
}
