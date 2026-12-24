import { chromium } from "@playwright/test";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  channel: "msedge",
  args: ["--mute-audio"],
});
try {
  const p = await browser.newPage({ viewport: { width: 980, height: 740 } });
  const errors = [];
  p.on("pageerror", (e) => {
    errors.push(e.message);
    console.error(e.stack);
  });
  p.setDefaultTimeout(16000);
  await p.goto(
    pathToFileURL("release/preview/Bipovo-Village-Pixi.html").href + "#map",
  );
  const map = () => p.waitForSelector("#town.pixi-town .pixi-map");
  const cabin = () => p.waitForSelector(".studio:not(.pixi-away) .web-layer");
  await map();

  await p.locator(".door").nth(1).click();
  await cabin();
  await p.click('[data-act="settings"]');
  await p.click(".visualSwitch");
  assert(await p.locator("html.visuals-off").count());
  assert(await p.isDisabled(".weatherSwitch"));
  await p.click(".visualSwitch");
  await p.click(".weatherSwitch");
  await p.click(".weatherSwitch");
  await p.click('#popup [data-act="close"]');
  await p.evaluate(() => {
    const d = layout(me.room);
    d.objects = [{ id: 104, x: 45, y: 65 }];
    d.objects.push({ id: 111, x: 75, y: 65 });
    d.objects.push({ id: 100, x: 20, y: 60 });
    d.slots = [100];
    renderDecor();
  });
  const donut = p.locator('.placed[data-prop="104"]');
  await p.waitForSelector('.web-rendered[data-prop="104"]');
  const r = await donut.boundingBox();
  for (let i = 1; i <= 4; i++) {
    await p.mouse.click(r.x + r.width / 2, r.y + r.height / 2);
    await p.waitForTimeout(300);
    if (i < 4) assert.equal(await donut.getAttribute("data-bites"), String(i));
    else assert.equal(await donut.count(), 0);
  }
  const lamp = p.locator(".eveningLamp"),
    chest = p.locator(".studio .chest");
  await lamp.dragTo(chest);
  await lamp.waitFor({ state: "hidden" });
  await chest.click();
  const source = p.locator('[data-act="toy:111"]');
  const slot = async (i) => p.locator(".rackGuides i").nth(i).boundingBox();
  async function drop(el, i) {
    const r = await slot(i);
    await el.scrollIntoViewIfNeeded();
    const a = await el.boundingBox();
    await p.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
    await p.mouse.down();
    await p.mouse.move(r.x + r.width / 2, r.y + r.height / 2, { steps: 10 });
    await p.waitForTimeout(160); // Place rather than flick.
  await p.mouse.up();
    await p.waitForTimeout(300);
    assert.equal(await p.evaluate((i) => layout(me.room).slots[i], i), 111);
  }
  await drop(source, 8);
  await drop(lamp, 1);
  await drop(lamp, 8);
  assert(await lamp.evaluate((el) => el.classList.contains("onRack")));
  await lamp.waitFor();
  assert.equal(await p.evaluate(() => layout(me.room).slots[0]), 100);
  await p.evaluate(() => {
    const d = layout(me.room);
    d.objects.push({ id: 108, x: 62, y: 60 });
    d.slots[1] = 108;
    saveRooms();
    renderDecor();
  });
  await p.waitForFunction(
    () => document.querySelectorAll(".placed.onRack").length >= 3,
  );
  assert.equal(await p.evaluate(() => racks.freePair(0)), false);
  await p.click("#nextHouse");
  await p.waitForFunction(() => me.room === 2);
  await p.click("#prevHouse");
  await p.waitForFunction(() => me.room === 1);
  await p.waitForSelector(".eveningLamp.onRack");
  assert.deepEqual(
    await p.evaluate(() => [0, 8, 1].map((i) => layout(me.room).slots[i])),
    [100, 111, 108],
  );
  const boxes = await p
    .locator(".placed.onRack:not(.boardProp)")
    .evaluateAll((els) =>
      els
        .map((el) => el.getBoundingClientRect())
        .sort((a, b) => a.left - b.left)
        .map((r) => [r.left, r.right]),
    );
  assert.equal(boxes.length, 3);
  assert(boxes[0][1] <= boxes[1][0] && boxes[1][1] <= boxes[2][0]);
  const mat = await p.locator(".playmat").boundingBox();
  await lamp.hover();
  await p.mouse.down();
  await p.mouse.move(mat.x + mat.width * 0.55, mat.y + mat.height * 0.68, {
    steps: 14,
  });
  await p.waitForTimeout(160); // Place rather than flick.
  await p.mouse.up();
  await p.waitForFunction(() => !layout(me.room).slots.includes(111));
  assert.equal(await p.locator(".eveningLamp.onRack").count(), 0);
  await p.evaluate(() => {
    const d = layout(me.room);
    d.objects = [107, 108, 604].map((id, i) => ({ id, x: 25 + i * 24, y: 66 }));
    d.slots = [];
    renderDecor();
  });
  const prop = (id) => p.locator('.placed[data-prop="' + id + '"]');
  await prop(107).click();
  await p.waitForSelector(".placed .toyFx.steam", { state: "attached" });
  await prop(107).click();
  assert.equal(await p.locator(".placed .toyFx.steam").count(), 0);
  await p.evaluate(()=>document.addEventListener("table-effect",e=>window.lastEffect=e.detail,{once:true}));
  await prop(108).click();
  await p.waitForFunction(()=>window.lastEffect==="blossom");
  await p.waitForSelector('[data-prop="108"].web-rendered:not(.playingToy)');
  await prop(604).click();
  await p.waitForSelector(".playingToy:not(.web-rendered)");
  await p.waitForSelector('[data-prop="604"].web-rendered');
  await p.evaluate(() => {
    const d = layout(me.room);
    d.objects = [
      { id: 108, x: 65, y: 30, magic: true },
      { id: 101, x: 85, y: 30, magic: true },
      { id: 100, x: 30, y: 85 },
    ];
    renderDecor();
  });
  await p.waitForSelector('[data-prop="101"].web-rendered');
  assert.equal(await p.locator(".giantToy").count(), 0);
  await prop(108).click();
  const duck = await prop(100).boundingBox();
  await p.mouse.move(duck.x + duck.width * 0.5, duck.y + duck.height * 0.5);
  await p.mouse.down();
  await p.mouse.move(mat.x + mat.width * 0.96, mat.y + mat.height * 0.88, {
    steps: 20,
  });
  await p.waitForTimeout(160); // Place rather than flick.
  await p.mouse.up();
  const right = await p.evaluate(
    () => layout(me.room).objects.find((o) => o.id === 100)?.x,
  );
  console.log("Right edge", right);
  assert(right > 90);
  assert.equal(await p.locator(".giantToy").count(), 0);
  assert.deepEqual(errors, []);
  console.log("visuals, four bites and lamp OK");
} finally {
  await browser.close();
}
