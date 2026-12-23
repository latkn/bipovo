import { chromium } from "@playwright/test";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "msedge", args: ["--mute-audio"] });
try {
  const p = await browser.newPage({ viewport: { width: 980, height: 740 } });
  p.setDefaultTimeout(7500);
  p.on("pageerror", (err) => console.error(err.message));
  await p.goto(pathToFileURL("release/preview/Bipovo-Pixi.html").href);
  await p.locator(".door").nth(1).click();
  await p.waitForSelector(".web-rendered");
  await p.click(".chest");
  await p.click('[data-act="toy:100"]');
  await p.waitForSelector('[data-prop="100"].web-rendered');
  const mat = await p.locator(".playmat").boundingBox();
  const read = () =>
    p.evaluate(() =>
      [1, 100].map((id) => {
        const el = document.querySelector('.playmat [data-prop="' + id + '"]');
        const r = el.getBoundingClientRect();
        return [r.x + r.width / 2, r.y + r.height / 2];
      }),
    );
  const [[x, y], [u, v]] = await read();
  const right = mat.x + mat.width;
  const cdp = await p.context().newCDPSession(p);
  await cdp.send("Network.enable");
  let requests = 0;
  cdp.on("Network.webSocketFrameSent", () => requests++);
  cdp.on("Network.requestWillBeSent", (e) => {
    if (/^https?:/.test(e.request.url)) requests++;
  });
  await p.mouse.move(x, y);
  await p.mouse.down();
  await p.mouse.move(u - 90, v, { steps: 10 });
  await p.mouse.move(right - 60, v, { steps: 12 });
  const pushed = await read();
  await p.mouse.move(right + 35, v);
  const edge = await read();
  await p.mouse.move(right + 55, v + 3);
  await p.mouse.up();
  await p.waitForSelector('[data-prop="100"].web-rendered');
  const saved = await read();
  console.log({ pushed, edge, saved, requests });
  for (const [a, b] of [pushed, edge, saved]) {
    assert(b[0] > u + 100 && b[0] <= right + 0.2, "Neighbour snapped back");
    assert(a[0] + 30 < b[0], "Dragged item crossed neighbour");
  }
  await p.reload();
  await p.locator(".door").nth(1).click();
  await p.waitForSelector('[data-prop="100"].web-rendered');
  assert.deepEqual(await read(), saved);
  const [[ax, ay], [bx]] = await read();
  await p.mouse.move(ax, ay);
  await p.mouse.down();
  await p.mouse.move(right + 45, ay);
  await p.mouse.move(right - 200, ay);
  await p.mouse.up();
  await p.waitForSelector('[data-prop="1"].web-rendered');
  const [[returned], [stayed]] = await read();
  assert(returned < right - 180 && Math.abs(stayed - bx) < 1, "Return must not pull the neighbour back");
  await p.waitForFunction(() => propShape.profiles.has(1) && propShape.profiles.has(100));
  async function drag(from, to, steps = 1) {
    await p.mouse.move(...from);
    await p.mouse.down();
    await p.mouse.move(...to, { steps });
    await p.mouse.up();
    await p.waitForSelector('[data-prop="100"].web-rendered');
  }
  const mid = Math.round(mat.x + mat.width / 2);
  await drag((await read())[0], [mid, mat.y + 6], 12);
  await drag((await read())[1], [mid, mat.y + mat.height - 6], 12);
  for (const up of [true, false]) {
    const start = (await read())[up ? 1 : 0];
    const end = mat.y + (up ? 0 : mat.height);
    await drag(start, [mid, end], up ? 24 : 1);
    const [top, bottom] = await read();
    console.log({ top, bottom, end });
    assert(Math.abs((up ? top : bottom)[1] - end) < 1);
    assert(bottom[1] - top[1] > 20);
    assert([top, bottom].every(([cx]) => Math.abs(cx - mid) < 2));
  }
  const report = await p.evaluate(() => {
    const results = [];
    for (const count of [2, 6, 12]) {
      const room = {
        objects: Array.from({ length: count }, (_, i) => ({ id: 9000 + i, x: 4 + i * 8, y: 55 })),
      };
      for (const [i, o] of room.objects.entries())
        propShape.profiles.set(o.id, propShape.profiles.get(i % 2 ? 100 : 1));
      const samples = [];
      for (let round = 0; round < 12; round++) {
        const state = tableContact.begin(room, room.objects[0], { width: 720, height: 100 });
        const start = performance.now();
        for (let n = 0; n < 120; n++) tableContact.moveTo(state, 4 + n * 0.9, 55);
        const elapsed = performance.now() - start;
        if (round >= 3) samples.push(elapsed / 120);
        for (let i = 1; i < count; i++)
          if (state.items[i].x <= state.items[i - 1].x) throw Error("Crossed in chain");
      }
      results.push([count, samples.sort((a, b) => a - b)[4]]);
    }
    return results;
  });
  console.log("Median ms per move, contact only", report);
} finally {
  await browser.close();
}
