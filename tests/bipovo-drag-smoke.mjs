import { chromium } from "@playwright/test";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
const b = await chromium.launch({ channel: "msedge" });
try {
  const errors = [];
  for (const w of [904, 390]) {
    const p = await b.newPage({ viewport: { width: w, height: 680 } });
    p.on("pageerror", (e) => errors.push(e.message));
    p.setDefaultTimeout(6000);
    p.setDefaultNavigationTimeout(20000);
    const url = pathToFileURL(process.argv[2] || "release/preview/Bipovo.html").href + "#map";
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
    await p.goto(url);
    await p.locator(".door").nth(1).click();
    await p.locator(".boardProp").waitFor();
    await drag(".boardProp", await mid(".chest"));
    assert.equal(await p.locator(".boardProp").count(), 0);
    await p.locator(".tape").scrollIntoViewIfNeeded();
    const x = w / 2,
      [, y] = await mid(".playmat");
    await drag(".tape", [x, y]);
    const [u, v] = await mid(".tape");
    assert(Math.hypot(u - x, v - y) < 2);
    assert.equal(await p.locator("dialog[open]").count(), 0);
    // On a narrow screen, slide the long table back to the chest while holding the deck.
    await p.mouse.move(u, v);
    await p.mouse.down();
    await p.mouse.move(15, v, { steps: 10 });
    await p.waitForFunction(() => document.querySelector(".tableTrack").scrollLeft < 1);
    await p.mouse.move(...(await mid(".chest")));
    await p.mouse.up();
    assert.equal(await p.locator(".tape").count(), 0);
    await p.click(".chest");
    await drag('[data-act="toy:6"]', [x, y]);
    assert.equal(await p.locator(".tape").count(), 1);
    await p.click(".tape");
    await p.locator("#deckPanel").waitFor();
    await p.keyboard.press("Escape");
    await p.click(".chest");
    await p.click('[data-act="toy:110"]');
    await p.locator(".boardProp").waitFor();
    await p.close();
  }
  assert.deepEqual(errors, []);
} finally {
  await b.close();
}
