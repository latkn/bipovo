import { chromium } from "@playwright/test";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
const b = await chromium.launch({ channel: "msedge" });
try {
  const p = await b.newPage({ viewport: { width: 904, height: 680 } });
  p.on("pageerror", (e) => console.log(e.message));
  p.setDefaultTimeout(2200);
  p.setDefaultNavigationTimeout(20000);await p.goto(pathToFileURL("release/preview/Bipovo.html").href+"#map");
  await p.locator(".door").nth(1).click();
  const mid = async (s) => {
    const r = await p.locator(s).boundingBox();
    return [r.x + r.width / 2, r.y + r.height / 2];
  };
  const drag = async (s, [x, y]) => {
    await p.mouse.move(...(await mid(s)));
    await p.mouse.down();
    await p.mouse.move(x, y, { steps: 14 });
    await p.mouse.up();
  };
  for (const w of [904, 390]) {
    await p.setViewportSize({ width: w, height: 680 });
    const [x, y] = await mid(".playmat");
    await drag(".boardProp",await mid(".chest"));assert.equal(await p.locator(".boardProp").count(),0);await p.click(".chest");await p.click("[data-act=\"toy:110\"]");await p.locator(".boardProp").waitFor();
    await drag(".tape", [x, y]);
    const [u, v] = await mid(".tape");
    assert(Math.hypot(u - x, v - y) < 2);
    assert.equal(await p.locator("dialog[open]").count(), 0);
    await drag(".tape", await mid(".chest"));
    assert.equal(await p.locator(".tape").count(), 0);
    await p.click(".chest");
    await drag('[data-act="toy:6"]', [x, y]);
    assert.equal(await p.locator(".tape").count(), 1);
    await p.click(".tape");
    await p.locator("#deckPanel").waitFor();
    await p.keyboard.press("Escape");
  }
} finally {
  await b.close();
}

