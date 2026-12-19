import { chromium } from "@playwright/test";
import fs from "node:fs";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  channel: "msedge",
  args: ["--mute-audio"],
});
try {
  const p = await browser.newPage();
  const errors = [];
  p.on("pageerror", (e) => {
    errors.push(e.message);
    console.log(e.message);
  });
  p.setDefaultTimeout(5000);
  await p.route("http://localhost:14642/**", (route) => {
    const f = new URL(route.request().url()).pathname.slice(1);
    if (!/^[a-z0-9.-]+$/.test(f) || !fs.existsSync("dist/studio/" + f))
      return route.abort();
    return route.fulfill({ path: "dist/studio/" + f });
  });
  const url = "http://localhost:14642/index.html?";
  const engine = {
    cfg: {
      idle: 30,
      idle_reset: 120,
      every: [600, 1500, 7200],
      duration: [30, 300, 1200],
      enabled: [false, true, false],
      mode: "studio",
    },
    day: { done: 0, active: 0 },
    used: [0, 80, 0],
    current: null,
    left: 242,
  };
  for (const [size, width, height] of [
    ["normal", 158, 198],
    ["small", 140, 160],
    ["tiny", 140, 70],
  ]) {
    await p.setViewportSize({ width, height });
    await p.goto(url + "widget");
    await p.evaluate(
      ({ size, engine }) => {
        localStorage.setItem("efir.widgetSize", size);
        const data = {
          title: "Деревня",
          engine,
          id: "a",
          rooms: { x: "Главная" },
          icons: {},
          peers: ["a", "b"].map((id, i) => ({
            id,
            name: i ? "Регина" : "Миша",
            room: "x",
            radio: true,
            presence: "online",
          })),
          speaking: [],
          scene: null,
          voice: true,
        };
        efirUpdate(data);
        efirNotify("wave", "b");
        efirUpdate(data);
      },
      { size, engine },
    );
    await p.waitForTimeout(500);
    assert(!(await p.getByText("Не удалось загрузить обстановку").isVisible()));
    const wave = p.locator("#mini .visitorWave");
    assert.equal(await wave.innerText(), "Регина");
    const b = await wave.boundingBox();
    assert(
      b &&
        b.x >= 0 &&
        b.y >= 0 &&
        b.x + b.width <= width &&
        b.y + b.height <= height,
    );
    assert.equal(await p.locator("#mini [title]").count(), 0);
    assert.equal(
      await p.locator("#mini .pin").getAttribute("aria-label"),
      "Мой статус",
    );
    await p.screenshot({ path: ".tmp-070-" + size + ".png" });
  }
  await p.setViewportSize({ width: 904, height: 680 });
  await p.goto(url + "rest");
  await p.evaluate((e) => efirRest({ ...e, current: 1 }), engine);
  await p.waitForSelector("#popup.restFull .land");
  await p.screenshot({ path: ".tmp-070-rest.png" });
  await p.evaluate(e=>{
    e.cfg.duration[1]=900;
    window.restOps=[];
    window.addEventListener("efir-studio",event=>window.restOps.push(event.detail.op));
    efirRest({...e,current:1,left:601});
  },engine);
  assert.equal(await p.locator('[data-act="rest:miss"].primary').count(),0);
  await p.evaluate(e=>{e.cfg.duration[1]=900;efirRest({...e,current:1,left:600})},engine);
  assert.equal(await p.locator('[data-act="rest:miss"].primary').count(),1);
  await p.locator('[data-act="rest:hold"]').click();
  assert.deepEqual(await p.evaluate(()=>window.restOps),["hold-rest"]);
  assert.deepEqual(errors, []);
  console.log("Widget bounds, native titles and break view OK");
} finally {
  await browser.close();
}
