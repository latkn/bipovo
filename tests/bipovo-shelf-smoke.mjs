import { chromium } from "@playwright/test";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
const b = await chromium.launch({ channel: "msedge" });
try {
  const p = await b.newPage({ viewport: { width: 904, height: 680 } });
  const errors = [];
  p.on("pageerror", (e) => {
    errors.push(e.message);
    console.log(e.message);
  });
  p.setDefaultTimeout(6500);
  p.setDefaultNavigationTimeout(20000);
  const url = pathToFileURL(process.argv[2] || "release/preview/Bipovo.html").href;
  await p.goto(url + "#crowd");
  const shot = async (n) => {
    await p.waitForTimeout(650);
    await p.screenshot({ path: "release/preview/Bipovo-" + n + ".png" });
  };
  await shot("15");
  assert.equal(await p.locator(".seat").count(), 15);
  assert(
    await p.evaluate(
      () => $("desks").scrollHeight <= $("desks").clientHeight + 1,
    ),
  );
  await p.locator(".waveComputer").first().click();
  await p.locator(".waved").waitFor();
  const talk = await p.locator("#ptt").boundingBox();
  await p.mouse.move(talk.x + 20, talk.y + 20);
  await p.mouse.down();
  assert((await p.locator(".receiving").count()) > 0);
  await p.mouse.up();
  console.log(
    await p.evaluate(() => [
      $("desks").scrollHeight,
      $("desks").clientHeight,
      document.body.scrollHeight,
    ]),
  );
  await p.setViewportSize({ width: 390, height: 660 });
  await shot("15small");
  await p.setViewportSize({ width: 904, height: 680 });
  const mid = async (s) => {
    const r = await p.locator(s).first().boundingBox();
    return [r.x + r.width / 2, r.y + r.height / 2];
  };
  const drag = async (s, t) => {
    const [x, y] = await mid(t);
    await p.mouse.move(...(await mid(s)));
    await p.mouse.down();
    await p.mouse.move(x, y, { steps: 14 });
    await p.mouse.up();
  };
  await p.click("#village");
  await p.click("#fullHouse");
  await p.click(".chest");
  await drag('[data-act="toy:100"]', ".rackGuides i:nth-child(1)");
  await shot("shelf");
  assert.equal(await p.locator(".onRack").count(), 1);
  await drag(".tape", ".rackGuides i:nth-child(6)");
  await shot("shelf2");
  assert.equal(await p.locator(".onRack").count(), 2);
  await p.reload();
  await p.click("#village");
  await p.click("#fullHouse");
  assert.equal(await p.locator(".onRack").count(), 2);
  await drag(".tape", ".chest");
  assert.equal(await p.locator(".tape").count(), 0);
  await drag(".onRack", ".playmat");
  assert.equal(await p.locator(".onRack").count(), 0);
  await p.click(".skyEdit");
  assert(await p.locator("#popup").isVisible());
  assert.deepEqual(errors, []);
} finally {
  await b.close();
}
