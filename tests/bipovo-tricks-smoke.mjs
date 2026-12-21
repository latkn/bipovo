import fs from "node:fs";
import { chromium } from "@playwright/test";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  channel: "msedge",
  args: ["--mute-audio"],
});
try {
  const p = await browser.newPage({ viewport: { width: 1100, height: 860 } });
  const errors = [];
  p.on("pageerror", (e) => {
    errors.push(e.message);
    console.log(e.message);
  });
  p.setDefaultTimeout(7000);
  await p.goto(
    pathToFileURL("release/preview/Bipovo-15.html").href + "?magic#music",
  );
  const toy = (id) => p.locator('[data-prop="' + id + '"]');
  await toy(105).waitFor();
  for (const id of [101, 108, 5, 4]) await toy(id).click();
  await p.waitForTimeout(500);
  assert.equal(await p.locator(".giantToy").count(), 2);
  assert.equal(await p.locator(".toyFx.lights").count(), 1);
  const box = await toy(105).boundingBox();
  await p.screenshot({
    path: "release/preview/Magic.png",
    clip: { x: 0, y: box.y - 95, width: 1100, height: 190 },
  });
  await toy(105).click();
  assert.equal(await toy(105).count(), 0);
  await p.reload();
  await toy(4).waitFor();
  assert.equal(await toy(105).count(), 0);
  await p.locator(".chest").first().click();
  assert.equal(await p.locator('#chestBox [data-act$=":105"]').count(), 0);

  assert.equal(await p.locator(".giantToy").count(), 2);
  await p.locator('[data-act="customToy"]').click();
  await p.locator("#toyTrick").selectOption("grow");
  await p
    .locator("#toyFile")
    .setInputFiles({
      name: "item.png",
      mimeType: "image/png",
      buffer: fs.readFileSync("release/preview/Magic.png"),
    });
  await p.locator("#keepToy").click();
  await p.locator('[data-act="toy:8"]').click();
  await toy(8).click();
  assert.equal(await p.locator(".giantToy").count(), 3);
  const r = await toy(101).boundingBox();
  await p.mouse.move(r.x + 20, r.y + 20);
  await p.mouse.down();
  await p.mouse.move(1097, r.y + 20, { steps: 10 });
  await p.mouse.up();
  await toy(101).waitFor();
  assert.equal(await p.locator('.giantToy[data-prop="101"]').count(), 1);
  assert.equal(await toy(4).count(), 0);
  await p.clock.setFixedTime(new Date(Date.now() + 86400000));
  await p.reload();
  await toy(105).waitFor();
  assert.deepEqual(errors, []);
} finally {
  await Promise.race([
    browser.close(),
    new Promise((r) => setTimeout(r, 3000)),
  ]);
}
