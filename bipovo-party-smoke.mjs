import { chromium } from "@playwright/test";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  channel: "msedge",
  args: ["--mute-audio"],
});
try {
  const p = await browser.newPage({ viewport: { width: 1100, height: 840 } });
  p.setDefaultTimeout(3300);
  const errors = [];
  p.on("pageerror", (e) => {
    if (errors.length < 3) console.log(e.message, e.stack?.slice(0, 200));
    errors.push(e.message);
  });
  const url = pathToFileURL("release/preview/Bipovo.html").href;
  await p.goto(url + "?games#music");
  await p.waitForTimeout(600);
  console.log(await p.locator("#partyPanel").allInnerTexts());
  await p.locator("#partyPanel .gameKey").click();
  await p.waitForTimeout(2300);
  await p.screenshot({ path: "release/preview/Party.png" });
  await p.locator("#partyPanel .gameGrid button").first().click();
  await p.waitForTimeout(1500);
  console.log(await p.locator("#partyPanel").innerText());
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
