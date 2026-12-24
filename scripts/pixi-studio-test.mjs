import { build } from "esbuild";
import { chromium } from "@playwright/test";

import assert from "node:assert/strict";
const browser = await chromium.launch({
  channel: "msedge",
  args: [
    "--mute-audio",
    "--use-fake-device-for-media-stream",
    "--use-fake-ui-for-media-stream",
  ],
});

try {
  const entry = await build({
    stdin: {
      contents:
        'import {initializeLanguage} from "./src/locale";import {loadStudio} from "./src/studio";window.start=async mode=>{await initializeLanguage();await loadStudio(mode)}',
      resolveDir: process.cwd(),
    },
    bundle: true,
    write: false,
  });
  for (const [lang, mode] of [
    ["ru", "office"],
    ["en", "office"],
    ["ru", "widget"],
    ["ru", "rest"],
  ]) {
    const p = await browser.newPage({ viewport: { width: 904, height: 680 } });
    const errors = [];
    p.on("pageerror", (e) => {
      errors.push(e.message);
      console.error(e.stack);
    });
    p.on("console", (m) => {
      if (["warning", "error"].includes(m.type()))
        console.log(m.text().slice(0, 160));
    });
    p.setDefaultTimeout(16000);
    await p.route("**/*", (route) => {
      const u = new URL(route.request().url());
      if (u.origin !== "http://localhost:14642") return route.abort();
      if (u.pathname === "/")
        return route.fulfill({
          contentType: "text/html",
          body: "<!doctype html><meta charset=utf-8><body><div id=app></div></body>",
        });
      if (u.pathname === "/entry.js")
        return route.fulfill({
          contentType: "text/javascript",
          body: entry.outputFiles[0].text,
        });
      if (!/^\/studio\/(en\/)?[a-z0-9.-]+$/.test(u.pathname))
        return route.abort();
      return route.fulfill({ path: (process.argv.includes("--public")?"public":"dist") + u.pathname });
    });
    await p.goto("http://localhost:14642/");
    await p.addScriptTag({ url: "/entry.js" });
    await p.evaluate(
      async ([lang, mode]) => {
        localStorage.setItem("bipovo.language", lang);
        await window.start(mode);
      },
      [lang, mode],
    );
    if (mode !== "office") {
      assert(await p.evaluate(() => !window.PIXI));
      assert.deepEqual(errors, []);
      await p.close();
      continue;
    }
    await p.evaluate(() => {
      window.eventsOut = [];
      window.addEventListener("efir-studio", (e) => eventsOut.push(e.detail));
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
        used: [0, 80, 0],
        current: null,
        left: 242,
      };
      window.data = {
        engine,
        rooms: { a: "Общая", b: "Кухня", c: "Мастерская", d: "Клуб" },
        icons: {},
        peers: [
          { id: "1", name: "Саша", room: "a", presence: "online", radio: true },
          { id: "2", name: "Аня", presence: "online", room: "a", radio: true },
        ],
        id: "1",
        voice: true,
        admin: true,
        title: "Привет",
        airSupported: false,
        solo: true,
        speaking: [],
        scene: {
          rev: 1,
          byRoom: {
            a: {
              objects: [
                { id: 107, x: 46, y: 55 },
                { id: 108, x: 68, y: 55 },
              ],
            },
            b: { objects: [{ id: 100, x: 51, y: 50 }] },
          },
        },
      };
      efirUpdate(data);
    });

    const waitForProp = (id) =>
      p.waitForSelector('.web-rendered[data-prop="' + id + '"]', {
        state: "attached",
      });
    await waitForProp(107);
    await p.waitForSelector("#desks .pixi-actor", { state: "attached" });
    assert.equal(await p.locator("#desks .pixi-actor").count(), 2);
    await p.evaluate(() => {
      data.speaking = ["2"];
      efirUpdate(data);
    });
    await p.waitForSelector("#desks .pixi-actor [data-voice-id]", {
      state: "attached",
    });
    await p.evaluate(() => {
      data.speaking = [];
      efirUpdate(data);
    });
    const lamp = p.locator(".eveningLamp");
    if (lang === "ru") {
      await p.waitForTimeout(500);
      const motion = await p.evaluate(async () => {
        const el = document.querySelector('.placed[data-prop="107"]');
        const x = () => el.getBoundingClientRect().left;
        const packet = {
          room: me.room,
          hut: keys[me.room],
          rev: lastVersion,
          id: 107,
          x: 28,
          y: 55,
        };
        const before = x();
        const deliver = (payload) =>
          window.tableEvent({
            room: keys[me.room],
            data: {
              kind: "drag",
              day: layout(me.room).day,
              scope: "village",
              ...payload,
            },
          });
        await deliver({ ...packet, hut: "wrong" });
        if (window.hasTableMotion()) return false;
        await deliver(packet);
        const samples=[x()];
        const start=performance.now();
        do {
          await new Promise(resolve=>requestAnimationFrame(resolve));
          samples.push(x());
        } while(performance.now()-start<140);
        if(new Set(samples).size<3 || samples.some((v,i)=>i && v>samples[i-1]+.5))return false;

        const moved = x(),
          running = window.hasTableMotion(),
          changed = moved < before - 30;
        await new Promise((resolve) => setTimeout(resolve, 1150));
        return running && changed && Math.abs(x() - before) < 1;
      });
      assert(motion, "Remote motion and room isolation");
      await p.waitForTimeout(160);
      await p.screenshot({ path: ".tmp-main-pixi.png" });
      const item = p.locator('.placed[data-prop="107"]');
      const a = await item.boundingBox();
      const start = a.x + a.width / 2,
        y = a.y + a.height / 2;
      await p.mouse.move(start, y);
      await p.mouse.down();
      await p.mouse.move(start - 70, y, { steps: 10 });
      await p.mouse.up();
      await p.waitForTimeout(250);
      assert((await item.boundingBox()).x < a.x - 35, "item did not move");
    }
    await lamp.click();
    assert.equal(await lamp.getAttribute("aria-pressed"), "false");
    const move = (room) =>
      p.evaluate((room) => {
        data.peers[0].room = room;
        efirUpdate(data);
      }, room);
    await move("b");
    await waitForProp(100);
    assert.equal(await lamp.getAttribute("aria-pressed"), "true");
    assert.equal(await p.locator('.placed[data-prop="107"]').count(), 0);
    await move("a");
    await waitForProp(107);
    assert.equal(await lamp.getAttribute("aria-pressed"), "false");
    if (lang === "ru") {
      await p.evaluate(() =>
        document.documentElement.classList.add("scene-paused"),
      );
      await p.waitForSelector(".web-layer", { state: "detached" });
      await p.evaluate(() =>
        document.documentElement.classList.remove("scene-paused"),
      );
      await waitForProp(107);
      assert.equal(await lamp.getAttribute("aria-pressed"), "false");
    }
    // Simulate the scene round trip through the desktop bridge.
    await p.evaluate(() => {
      // Acknowledge the drag, then any lamp switch queued during that drag.
      let acknowledged;
      for(let i=0;i<2;i++){
        const next=eventsOut.filter(e=>e.op==="scene").at(-1);
        if(!next||next===acknowledged)break;
        acknowledged=next;
        data.scene={...structuredClone(next.value.data),rev:data.scene.rev+1};
        efirUpdate(data);
      }
      if(data.scene.byRoom.a.objects.find(o=>o.id===111)?.magic!==false)throw Error("lamp switch lost");
      data.scene.rev++;
      data.scene.byRoom.a.objects.push({ id: 112, x: 27, y: 51 });
      efirUpdate(data);
    });
    await waitForProp(112);
    await p.click('.placed[data-prop="112"]');
    await p.locator(".photoLab input").setInputFiles({
      name: "test.png",
      mimeType: "image/png",
      buffer: Buffer.from(
        await p.evaluate(
          () => document.createElement("canvas").toDataURL().split(",")[1],
        ),
        "base64",
      ),
    });
    assert.equal(await p.locator("[data-place]").count(), 0);
    await p.click(".photoLab .primary");
    await p.waitForFunction(() =>
      eventsOut.some(
        (e) => e.op === "scene" && e.value.data?.library?.length === 1,
      ),
    );
    await p.evaluate(() => {
      data.scene = {
        ...eventsOut.filter((e) => e.op === "scene").at(-1).value.data,
        rev: data.scene.rev + 1,
      };
      efirUpdate(data);
    });
    await p.click('.placed[data-prop="8"]:not(.onRack,.pinnedPrint)');
    await p.waitForFunction(
      () => document.querySelector(".printViewer img")?.naturalWidth === 300,
    );
    await p.click(".viewClose");
    const sizes = await p.evaluate(() => {
      const photo = data.scene.library[0];
      window.saveRooms();
      const last = eventsOut.filter((e) => e.op === "scene").at(-1).value.data
        .library[0];
      return [
        JSON.stringify(photo).length,
        JSON.stringify(last).length,
        last.printRef,
      ];
    });
    console.log("Print bytes before and after reuse", sizes);
    assert.equal(sizes[2], 0);
    assert(sizes[1] < sizes[0]);
    await p.locator("#village").click();
    await p.waitForSelector("#town.pixi-town .pixi-map");
    await p.waitForSelector('[data-cabin-slot="1"].vacant', {
      state: "attached",
    });
    await p.keyboard.press("ArrowRight");
    await p.keyboard.press("Escape");
    await p.waitForSelector(".studio .web-layer");
    assert.equal(await p.locator(".web-layer").count(), 1);
    await p.evaluate(()=>{
      const objects=[3,5,4,104,101,602].map((id,i)=>({id,x:8+i*15,y:55}));
      data.scene={rev:data.scene.rev+1,byRoom:{a:{objects}}};
      efirUpdate(data);
      window.addEventListener("efir-studio",({detail:{op,value}})=>{
        if(op!=="scene")return;
        data.scene=JSON.parse(JSON.stringify({...value.data,rev:value.rev+1}));
        queueMicrotask(()=>efirUpdate(data));
      });
    });
    const cactus=await p.waitForSelector('.placed[data-prop="3"]');
    for(const id of [3,5,4,104,602]){
      await p.locator('.placed[data-prop="'+id+'"]').click();
      assert(await cactus.evaluate(el=>el.isConnected),"scene acknowledgement replaced neighbouring props after "+id);
    }
    assert.equal(await p.locator(".litProp").count(),2);
    assert.equal(await p.locator(".spinning .reel").count(),3);
    await p.locator('.placed[data-prop="101"]').click();
    await p.waitForSelector(".walker");
    assert.deepEqual(errors, []);
    console.log(lang, mode, "ok");
    await p.close();
  }
} finally {
  await browser.close();
}
