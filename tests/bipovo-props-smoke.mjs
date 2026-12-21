import { chromium } from "@playwright/test";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  channel: "msedge",
  args: [
    "--mute-audio",
    "--use-fake-device-for-media-stream",
    "--use-fake-ui-for-media-stream",
    "--autoplay-policy=no-user-gesture-required",
  ],
});
try {
  const ctx = await browser.newContext({
    viewport: { width: 904, height: 680 },
  });
  const errors = [];
  async function tab() {
    const p = await ctx.newPage();
    p.on("pageerror", (e) => {
      errors.push(e.message);
      console.log(e.message);
    });
    p.setDefaultTimeout(3800);
    await p.goto(
      pathToFileURL("release/preview/Bipovo.html").href + "?toys&cat#music",
    );
    await p.waitForTimeout(500);
    return p;
  }
  const q = await tab(),
    p = await tab();
  await p.screenshot({ path: "release/preview/Table.png" });
  assert.equal((await p.innerText("#ptt")).trim(), "В эфир");
  assert(
    await p.evaluate(
      () =>
        document.documentElement.scrollWidth <= innerWidth &&
        document.documentElement.scrollHeight <= innerHeight,
    ),
  );
  const donut = p.locator('[data-prop="104"]');
  const other = q.locator('[data-prop="104"]');
  const whole = await donut.locator("rect").count();
  await donut.click();
  const b1 = await donut.boundingBox();
  await p.mouse.move(b1.x + 20, b1.y + 20);
  await p.mouse.down();
  await p.mouse.move(b1.x - 60, b1.y - 12, { steps: 6 });
  await p.mouse.up();
  for (let i = 1; i <= 3; i++) {
    if (i > 1) await donut.click();
    assert.equal(await donut.getAttribute("data-bites"), String(i));
    await q.waitForSelector('[data-prop="104"][data-bites="' + i + '"]');
    assert((await donut.locator("rect").count()) < whole);
    await p.waitForTimeout(500);
    await donut.screenshot({ path: "release/preview/Donut-" + i + ".png" });
  }
  await donut.click();
  await donut.waitFor({ state: "detached" });
  await other.waitFor({ state: "detached" });
  for (const page of [p,q]) assert.equal(await page.evaluate(() => { furnish(); const found = !!document.querySelector('[data-act="toy:104"]'); document.querySelector(".foldChest")?.click(); return found; }),false);
  await p.click('[data-prop="106"]');
  await p.click("#openLens");
  await p.click("#snap");
  assert(
    await p.evaluate(
      () => document.querySelector("#printDialog video").srcObject === null,
    ),
  );
  await p.click("#publishShot");
  await q.waitForSelector(".instantPrint");
  const print = p.locator(".instantPrint").first();
  const pos = el => [el.style.left, el.style.top];
  const initial = await print.evaluate(pos);
  await print.hover();
  await p.mouse.move(10,10,{steps:10});
  assert.deepEqual(await print.evaluate(pos),initial);
  await print.click();
  await p.waitForSelector("#trashPrint");
  await p.keyboard.press("Escape");
  await p.waitForSelector("#trashPrint",{state:"hidden"});
  await print.hover();
  await p.mouse.move(...await print.evaluate(el=>{const r=el.getBoundingClientRect();return [r.x+r.width/2+6,r.y+r.height/2]}));
  assert.deepEqual(await print.evaluate(pos),initial);
  const rect = await print.boundingBox();
  await p.mouse.down();
  await p.mouse.move(rect.x+rect.width/2+45,rect.y+rect.height/2,{steps:6});
  await p.mouse.up();
  const placed = await print.evaluate(pos);
  assert.notDeepEqual(placed,initial);
  await p.mouse.move(10,10,{steps:12});
  assert.deepEqual(await print.evaluate(pos),placed);
  await q.waitForFunction(([x,y])=>[...document.querySelectorAll(".instantPrint")].some(el=>el.style.left===x&&el.style.top===y),placed);
  console.log("Photo hover, click, drag and peer sync OK");
  assert(
    !(await p.evaluate(() =>
      Object.values(localStorage).some((s) => s.includes("pixels")),
    )),
  );
  await p.click('[data-prop="109"]');
  await p.fill("#what", "Собираемся");
  await p.screenshot({ path: "release/preview/Alarm.png" });
  await p.click("#reminderForm .primary");
  await q.waitForSelector(".alarmBadge");
  await p.evaluate(() => {
    const now = Date.now();
    const d = new Date();
    d.setHours(
      ...document
        .querySelector(".alarmBadge")
        .textContent.split(":")
        .map(Number),
      1,
    );
    Date.now = () => d.getTime();
  });
  await p.waitForSelector("#roomRing");
  await p.click("#roomRing");
  await p.click('[data-prop="100"]');
  await p.click(".chest");
  assert.equal(await p.locator('[data-act="toy:2"]').count(), 0);
  await p.click(".foldChest");
  const b = await p.locator(".tape").boundingBox();
  await p.mouse.move(b.x + 15, b.y + 24);
  await p.mouse.down();
  await p.mouse.move(900, 400, { steps: 10 });
  await p.waitForSelector("#carryDoor");
  await p.mouse.up();
  await q.waitForSelector(".tape", { state: "detached" });
  assert.equal(await p.evaluate(() => me.room), 2);
  await p.waitForSelector(".tape");
  assert(
    !(await q.evaluate(() => document.body.classList.contains("onAirMusic"))),
  );
  await q.evaluate(() => {
    window.knocks = 0;
    const start = OscillatorNode.prototype.start;
    OscillatorNode.prototype.start = function (...args) {
      if (this.type === "sine" && this.frequency.value === 440) knocks++;
      return start.apply(this, args);
    };
  });
  await p.evaluate(() => run("room:1"));
  await q.waitForFunction(() => knocks >= 2);
  const duck = p.locator('[data-prop="100"]');
  const r = await duck.boundingBox();
  await p.mouse.move(r.x + r.width / 2, r.y + r.height / 2);
  await p.mouse.down();
  await p.mouse.move(3, 380, { steps: 10 });
  await p.mouse.up();
  assert.equal(await p.evaluate(() => me.room), 0);
  await duck.waitFor();
  await q.locator('[data-prop="100"]').waitFor({ state: "detached" });
  await p.evaluate(() => {
    for (const id of [
      100, 101, 102, 103, 104, 105, 106, 107, 108, 109, 0, 1, 3, 4, 5,
    ]) {
      furnish();
      document.querySelector('[data-act="toy:' + id + '"]')?.click();
      document.querySelector(".foldChest")?.click();
    }
  });
  assert((await p.locator(".placed").count()) > 12);
  await q.evaluate(() => {
    const Real = Date;
    window.Date = class extends Real {
      constructor(...a) {
        super(...(a.length ? a : [Real.now() + 86400000]));
      }
    };
  });
  await q.waitForSelector(".instantPrint", { state: "detached" });
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
