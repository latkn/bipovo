import { chromium } from "@playwright/test";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  channel: "msedge",
  args: ["--mute-audio"],
});
try {
  const p = await browser.newPage({ viewport: { width: 1050, height: 840 } });
  p.setDefaultTimeout(5800);
  const errors = [];
  p.on("pageerror", (e) => {
    errors.push(e.message);
    console.log(e.message);
  });
  const url = pathToFileURL("release/preview/Bipovo.html").href;
  await p.goto(url + "?games&repair#music");
  await p.locator("#partyPanel .gameKey").click();
  const panel = p.locator("#partyPanel");
  await p.locator(".repairScreen").waitFor();
  assert((await p.locator('.patch .bright').first().boundingBox()).height>8);
  await panel.screenshot({ path: "release/preview/Repair.png" });
  for (let i = 0; i < 5; i++) {
    await p.waitForFunction(
      (n) =>
        document.querySelector(".repairInfo b")?.textContent === n + " / 5",
      i,
    );
    const index = await p.evaluate(() => {
      const mask = [...document.querySelectorAll(".repairScreen i")]
        .filter((_, j) => j % 7 >= 2 && j % 7 <= 4 && j >= 7 && j < 28)
        .map((e) => !e.className)
        .join();
      return [...document.querySelectorAll(".patch")].findIndex(
        (x) => [...x.children].map((c) => !!c.className).join() === mask,
      );
    });
    assert(index >= 0);
    await p.locator(".patchKeys button").nth(index).click();
  }
  await p.locator(".partyWin").waitFor();
  await p.locator(".partyPiece").waitFor({ state: "detached" });
  await p.locator(".chest").first().click();
  assert.equal(
    await p.locator('[data-act="toy:102"],[data-act="toy:700"]').count(),
    0,
  );
  assert.deepEqual(errors, []);
  console.log("5 repairs and daily removal OK");
} finally {
  await browser.close();
}
