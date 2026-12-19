import { chromium } from "@playwright/test";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
const b = await chromium.launch({ channel: "msedge" });
try {
  const p = await b.newPage({ viewport: { width: 904, height: 680 } });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.setDefaultTimeout(6500);
  p.setDefaultNavigationTimeout(20000);
  await p.goto(pathToFileURL("release/preview/Bipovo.html").href + "#map");
  const click = (s) => p.locator(s).first().click(),
    close = () => p.keyboard.press("Escape"),
    shot = async (name) => {
      await p.waitForTimeout(160);
      await p.screenshot({ path: "release/preview/Bipovo-" + name + ".png" });
    };
  await click("#enterTown");
  await p.evaluate(() => {
    light = "dark";
    theme();
  });
  await click("#desks .mood[data-act='person:0']");
  await shot("status");
  await close();
  await click(".chest");
  await shot("chest");
  await close();
  await click(".boardProp");
  await click("#takePaper");
  await p.fill("#pinForm textarea", "В 16:00 показываем новый домик!");
  await click("#submitPin");
  await click("#takePaper");
  await p.fill("#pinForm textarea", "Не забудьте покормить кота");
  await click("#submitPin");
  await click('[data-done="1"]');
  await shot("board");
  const cards = p.locator(".sticky");
  await cards.nth(1).dragTo(cards.first());
  assert.equal(
    await cards.first().locator("p").innerText(),
    "Не забудьте покормить кота",
  );
  await cards.first().dragTo(cards.nth(1));
  await close();
  await shot("room");
  await p.reload();
  await click("#enterTown");
  await click(".boardProp");
  assert.equal(await p.locator(".sticky").count(), 2);
  assert.equal(await p.locator(".complete").count(), 1);
  await click('[data-edit="1"]');
  await p.fill("textarea", "Готово");
  await click("#submitPin");
  assert.equal(await p.locator(".complete p").innerText(), "Готово");
  await click('[data-remove="1"]');
  assert.equal(await p.locator(".sticky").count(), 1);
  await close();
  await click("#nextHouse");
  await shot("product");
  await click("#nextHouse");
  await shot("kitchen");
  await click(".chest");
  await close();
  await click(".boardProp");
  assert.equal(await p.locator(".sticky").count(), 0);
  await close();
  await p.evaluate(() => {
    light = "light";
    theme();
  });
  await p.setViewportSize({ width: 390, height: 700 });
  await click("#desks .mood[data-act='person:0']");
  await close();
  assert.deepEqual(errors, []);
  console.log("OK");
} finally {
  await b.close();
}

