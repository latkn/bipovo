import { chromium } from "@playwright/test";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  channel: "msedge",
  args: ["--mute-audio"],
});
try {
  const ctx = await browser.newContext({
    viewport: { width: 1100, height: 840 },
  });
  const errors = [];
  ctx.on("page", (p) =>
    p.on("pageerror", (e) => {
      if (errors.length < 3) console.log(e.message, e.stack?.slice(0, 200));
      errors.push(e.message);
    }),
  );
  ctx.setDefaultTimeout(5800);
  const url = pathToFileURL("release/preview/Bipovo.html").href;
  const p = await ctx.newPage();
  await p.goto(url + "?games&manual#music");
  const move = (page, n) =>
    page.locator('#partyPanel [data-move="' + n + '"]').click();
  await move(p, -1);
  await p.locator("[data-fold]").click();
  await p.waitForTimeout(12500);
  const q = await ctx.newPage();
  await q.goto(url + "?games&manual&player=1#music");
  await move(q, -1);
  for (const [page, x] of [
    [q, 0], [p, 3], [q, 1], [p, 4], [q, 2],
  ]) {
    if(x===3) await p.locator(".partyPiece.myMove").click();
    await move(page, x);
  }
  await q.locator(".partyWin").waitFor();
  assert.equal(await q.locator(".partyWin").innerText(), "Лера");
  await q.close();
  await p.locator(".partyPiece").waitFor({ state: "detached" });
  await p.locator("#partyLab input").check();
  const choose = (k) =>
    p.locator("#partyLab select").first().selectOption(String(k));
  for (let k = 1; k <= 10; k++) {
    await choose(k);
    if (k === 10) {
      await move(p, 0);
      await p.locator(".melonHelmet").first().waitFor();
      break;
    }
    await move(p, -1);
    await p.waitForSelector("#partyPanel [data-move]:not([data-move='-1'])", {
      timeout: 8500,
    });
    console.log("Game", k);
  }
  await p.waitForTimeout(700); await p.screenshot({ path: "release/preview/Melon.png" });
  await p.goto(url + "#music");
  await p.locator(".chest").first().click();
  await p.locator(".partyItem").first().click();
  await p.locator(".partyPiece").first().click();
  await p.locator("#partyPanel").waitFor();
  assert.deepEqual(errors, []);
  console.log("Two tabs, helmet, chest OK");
} finally {
  await browser.close();
}

