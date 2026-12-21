import { chromium } from "@playwright/test";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  channel: "msedge",
  args: ["--mute-audio"],
});
try {
  const p = await browser.newPage({ viewport: { width: 1000, height: 760 } });
  p.setDefaultTimeout(7500);
  const errors = [];
  p.on("pageerror", (e) => {
    errors.push(e.message);
    console.log(e.message);
  });
  const url = pathToFileURL("release/preview/Bipovo-15.html").href;
  await p.goto(url + "?longBreak#music");
  await p.locator("#creditNote").waitFor();
  const act = (n) =>
    p
      .locator('[data-act="' + n + '"]')
      .first()
      .click();
  await p.locator('[data-act="rest:miss"].primary').waitFor();
  await act("rest:miss");
  await p.evaluate(() => {
    run("policy:quiet");
    close();
    run("person:0");
  });
  await act("mode:meeting");
  await p.keyboard.press("Escape");
  assert.equal(await p.evaluate(() => restMode), "paused");
  await p.evaluate(() => run("person:0"));
  await act("mode:open");
  await p.keyboard.press("Escape");
  assert.equal(await p.evaluate(() => restMode), "quiet");
  await p.evaluate(() => run("rest:active"));
  await act("rest:hold");
  assert.equal(await p.evaluate(() => restMode), "paused");
  await p.evaluate(() => run("today"));
  await act("policy:normal");
  assert.equal(await p.evaluate(() => restMode), "normal");
  assert.equal(await p.locator(".tableMeter").count(), 0);
  assert.deepEqual(errors, []);
  console.log("Rest and meeting OK");
} finally {
  await browser.close();
}
