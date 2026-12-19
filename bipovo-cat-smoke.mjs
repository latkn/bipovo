import { chromium } from "@playwright/test";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  channel: "msedge",
  args: ["--mute-audio"],
});
try {
  const ctx = await browser.newContext({
    viewport: { width: 904, height: 680 },
  });
  const errors = [];
  async function tab(query) {
    const p = await ctx.newPage();
    p.on("pageerror", (e) => {
      errors.push(e.message);
      console.log(e.message);
    });
    p.setDefaultTimeout(14000);
    await p.goto(
      pathToFileURL("release/preview/Bipovo.html").href +
        "?" +
        query +
        "#music",
    );
    await p.evaluate(() => {
      window.cues = [];
      const play = window.playVillageCue;
      window.playVillageCue = (...args) => {
        cues.push(args[0]);
        play(...args);
      };
    });
    return p;
  }
  const p = await tab("rest");
  await p.evaluate(() => {
    window.notes = [];
    const start = AudioParam.prototype.setValueAtTime;
    AudioParam.prototype.setValueAtTime = function (...args) {
      if(args[0]>=390)notes.push(args[0]);
      return start.apply(this, args);
    };
  });
  await p.click("#sampleRest");
  await p.waitForSelector("#restTime");
  await p.screenshot({ path: "release/preview/Bipovo-break.png" });
  await p.click('[data-act="rest:done"]');
  await p.screenshot({ path: "release/preview/Bipovo-return.png" });
  assert.deepEqual(await p.evaluate(() => cues), [
    "prepare",
    "breakStart",
    "breakEnd",
  ]);
  assert.deepEqual(
    await p.evaluate(() => notes),
    [659, 880, 784, 659, 523, 392, 523, 659, 784, 1047],
  );
  await p.evaluate(() => {
    restMode = "quiet";
    for (const k of ["prepare", "breakStart", "breakEnd"]) breakBell(k);
  });
  assert.equal(await p.evaluate(() => notes.length), 10);
  await p.close();
  const a = await tab("cat"),
    b = await tab("cat"),
    c = await tab("cat");
  await c.evaluate(() => {
    me.room = 0;
    draw();
  });
  const state = (page, v) =>
    page.waitForSelector("#kitty[data-visit=" + v + "]", { state: "attached" });
  await state(a, "nap");
  await state(b, "nap");
  await state(c, "gone");
  await a.bringToFront();
  await a.click("#kitty");
  await b.waitForFunction(() => cues.includes("meow"));
  assert.deepEqual(await c.evaluate(() => cues), []);
  await state(a, "leave");
  await state(b, "gone");
  await c.evaluate(() => {
    me.room = JSON.parse(
      localStorage.getItem(
        Object.keys(localStorage).find((k) =>
          k.startsWith("bipovo.cat.v2.fast."),
        ),
      ),
    ).room;
    draw();
  });
  await c.bringToFront();
  await state(c, "nap");
  await state(a, "gone");
  await c.hover("#kitty");
  await c.mouse.down();
  await c.mouse.move(903, 500, { steps: 10 });
  await c.mouse.up();
  await state(c, "gone");
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
