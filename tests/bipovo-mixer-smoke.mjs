import { chromium } from "@playwright/test";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  channel: "msedge",
  args: ["--mute-audio"],
});
try {
  const p = await browser.newPage({ viewport: { width: 904, height: 680 } });
  p.on("pageerror", (e) => console.log(e.message));
  p.setDefaultTimeout(2800);
  await p.goto(pathToFileURL("release/preview/Bipovo.html").href + "#music");
  const shot = async (n) =>
    p.screenshot({ path: "release/preview/Mixer-" + n + ".png" });
  await p.waitForTimeout(500);
  await shot("room");
  await p.click(".tableLamp");
  assert.equal(await p.locator("#popup").isVisible(), false);
  await p.click(".tableLamp");
  await p.click("#tools [data-act=quickAudio]");
  await shot("radio");
  await p.click(".allAudio");
  await p.waitForSelector("#vol");
  await p.keyboard.press("Escape");
  await p.click(".tape");
  await shot("music");
  await p.click("[data-act=takeDeck]");

  await p.click(".sourceDial button:last-child");
  assert.equal(await p.locator(".sourceDial output").textContent(), "Spotify");
  await shot("source");
  await p.keyboard.press("Escape");
  const tape = p.locator(".tape"),
    lamp = p.locator(".tableLamp");
  const b = await tape.boundingBox();
  await p.mouse.move(b.x + 20, b.y + 30);
  await p.mouse.down();
  await p.mouse.move(440, 410, { steps: 10 });
  await p.mouse.up();
  await p.waitForTimeout(100);
  const a = await tape.boundingBox(),
    l = await lamp.boundingBox();
  assert.ok(Math.abs(a.x - b.x) > 100 && Math.abs(a.x + a.width - l.x) < 35);
  await p.click(".tableLamp");
  assert.equal(await lamp.getAttribute("data-off"), "true");
  await p.setViewportSize({ width: 390, height: 680 });
  await p.click("#tools [data-act=quickAudio]");
  assert.ok((await p.locator("#radioQuick").boundingBox()).x >= 0);
} finally {
  await browser.close();
}
