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
    if (!/^(?:(?:assets|studio)\/)?[a-zA-Z0-9_-]+\.[a-z0-9]+$/.test(f) || !fs.existsSync("dist/" + f))
      return route.abort();
    return route.fulfill({ path: "dist/" + f });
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
  await p.addInitScript(engine => {
    if (location.search !== "?widget") return;
    window.isTauri = true;
    window.__TAURI_EVENT_PLUGIN_INTERNALS__ = { unregisterListener() {} };
    window.__TAURI_INTERNALS__ = {
      metadata: { currentWindow: { label: "widget" } },
      transformCallback: () => 1,
      invoke: async (op, args) => {
        if (op === "get_language") return "ru";
        if (op === "control" && args.op === "get") return { e: engine };
        return 1;
      },
    };
  }, engine);
  for (const [size, width, height] of [
    ["normal", 158, 198],
    ["small", 140, 160],
    ["tiny", 140, 70],
  ]) {
    await p.setViewportSize({ width, height });
    await p.goto(url + "widget");
    await p.waitForFunction(() => typeof window.efirUpdate === "function" && document.body.classList.contains("nativeMini"));
    assert.equal(await p.locator("iframe").count(), 0);
    await p.evaluate(
      ({ size, engine }) => {
        localStorage.setItem("efir.widgetSize", size);
        const data = window.widgetData = {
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
    const wave = p.locator(".miniSender");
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
    await p.evaluate(()=>{
      document.querySelector(".miniSender")?.remove();
      window.nudgeChannel = new BroadcastChannel("efir.widget.v5");
      nudgeChannel.onmessage = e=>window.lastCommand=e.data;
      widgetData.self={mode:"dnd"};
      widgetData.nudge={id:"test",from:"b",name:"Регина"};
      efirUpdate(widgetData);
      efirUpdate(widgetData);
    });
    const tag=p.locator("#quietNudge");
    assert.equal(await tag.getAttribute("aria-label"),"Регина зовёт · Скрыть");
    await p.screenshot({path:".tmp-nudge-"+size+".png"});
    await p.evaluate(()=>{
      widgetData.nudge={id:"long",from:"b",name:"Александра Константиновна"};
      efirUpdate(widgetData);
    });
    const bounds=await tag.boundingBox();
    assert(bounds.x>=0 && bounds.x+bounds.width<=width && bounds.y+bounds.height<=height);
    await tag.click();
    await p.waitForFunction(()=>window.lastCommand?.op==="dismissNudge" && lastCommand.value==="long");
    await p.evaluate(()=>{delete widgetData.nudge;efirUpdate(widgetData)});
    assert.equal(await tag.count(),0);
    for (const shared of [false,true]) {
      await p.evaluate(shared=>{
        efirNotify("tick",{...widgetData.engine,overrun:73,
          used:[0,1573,0],rhythm:shared?{joined:"x",phases:{x:[true,227]}}:undefined});
      },shared);
      const clock=p.locator("#mini .miniClock");
      assert.match(await clock.getAttribute("aria-label"),/10 секунд бездействия · −01:13/);
      assert.equal(await clock.locator("strong svg").getAttribute("aria-label"),"−01:13");
      assert.equal(await p.locator("body.remind").count(),0);
      assert.equal(await p.locator("#timer span").first().innerText(),"Ждём паузу");
    }
    await p.screenshot({path:".tmp-overrun-"+size+".png"});
    assert.equal(await p.evaluate(()=>{
      const e={...widgetData.engine,overrun:120,used:[0,1620,0]};
      efirNotify("tick",e);
      efirNotify("tick",e);
      return document.querySelector("#mini .miniClock").getAnimations()
        .filter(a=>a.effect.getTiming().iterations===3).length;
    }),1);
    await p.evaluate(()=>efirNotify("tick",{...widgetData.engine,current:1,left:227,overrun:null}));
    assert.equal(await p.locator("#mini .miniClock strong svg").getAttribute("aria-label"),"03:47");
  }
  await p.setViewportSize({ width: 904, height: 680 });
  await p.goto("http://localhost:14642/studio/index.html?rest");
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
