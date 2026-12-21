import { chromium } from "@playwright/test";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
const errors = [];
const b = await chromium.launch({ channel: "msedge" });
try {
  for (const q of ["", "?widget", "?rest"]) {
    const p = await b.newPage({
      viewport:
        q === "?widget"
          ? { width: 160, height: 224 }
          : { width: 920, height: 720 },
    });
    p.on("pageerror", (e) => errors.push(e.message));
    await p.goto(pathToFileURL("public/studio/index.html").href + q);
    if(q==="?rest"){
      assert.equal(await p.locator("#cabin").isVisible(),false);
      assert.equal(await p.locator("body").evaluate(el=>getComputedStyle(el).visibility),"hidden");
      await p.waitForTimeout(300);
      assert.equal(await p.locator("#cabin").isVisible(),false);
    }
    await p.evaluate((q) => {
      const engine = {
        cfg: {
          idle: 30,
          idle_reset: 120,
          every: [600, 1500, 7200],
          duration: [30, 300, 1200],
          enabled: [false, true, false],
          mode: "studio",
        },
        day: { done: 2, active: 3200 },
        used: [0, 1504, 0],
        current: q === "?rest" ? 1 : null,
        left: 242,
      };
      window.addEventListener("efir-studio", (e) => console.log(e.detail.op));
      if (q === "?rest") return efirRest(engine);
      efirUpdate({
        engine,
        rooms: { a: "Общая", b: "Кухня" },
        icons: {},
        peers: [
          { id: "1", name: "Саша", room: "a", presence: "online", radio: true },
          { id: "2", name: "Аня", presence: "online", room: "a", radio: true },
        ],
        id: "1",
        voice: true,
        admin: true,
        title: "Привет",
        speaking: [],
        scene: null,
      });
    }, q);

    if (q === "?rest"){
      assert.equal(await p.locator("#restBar").evaluate((el) => el.value), 242);
      assert.equal(await p.locator("#popup[open] #restTime svg").isVisible(),true);
      assert.equal(await p.locator("#cabin").isVisible(),false);
    }
    else {
      assert.equal(
        await p
          .locator("body")
          .evaluate((el) => el.classList.contains("overdue")),
        true,
      );
      assert.equal(await p.locator(".chest").getAttribute("title"), null);
      if (q) assert.equal(await p.locator(".miniTalk").isVisible(), true);
      await p.evaluate(() =>
        efirNotify("tick", { ...model.engine, used: [0, 1494, 0] }),
      );
      assert.equal(
        await p
          .locator("body")
          .evaluate((el) => el.classList.contains("warning")),
        true,
      );
    }

    if (!q)
      for (const op of [
        "settings",
        "rhythm",
        "today",
        "person:0",
        "manage",
        "deck",
        "furnish",
        "sound",
      ]) {
        await p.evaluate((op) => {
          close();
          run(op);
        }, op);
      }
    await p.close();
  }
  assert.deepEqual(errors, []);
  console.log("Studio, widget and rest passed");
} finally {
  await b.close();
}
