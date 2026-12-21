import { chromium } from "@playwright/test";
import fs from "node:fs";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "msedge" });
try {
  const p = await browser.newPage({ viewport: { width: 904, height: 680 } });
  const errors = [];
  p.on("pageerror", (e) => {
    errors.push(e.message);
    console.error(e.message);
  });
  p.setDefaultTimeout(4500);

  const policy = JSON.parse(
    fs.readFileSync("src-tauri/tauri.conf.json", "utf8"),
  ).app.security.csp;
  const csp = policy.replace(
    "style-src 'self'",
    "style-src 'self' 'nonce-Ymlwb3Zv'",
  );
  await p.route("http://localhost:14642/**", async (route) => {
    const name = new URL(route.request().url()).pathname.slice(1);
    if (!/^[a-z0-9.-]+$/.test(name)) return route.abort();
    const file = (process.env.ITEM_STUDIO||"public/studio/") + name;
    if (name === "index.html")
      return route.fulfill({
        contentType: "text/html; charset=utf-8",
        headers: { "Content-Security-Policy": csp },
        body: fs
          .readFileSync(file, "utf8")
          .replace("<style>", '<style nonce="Ymlwb3Zv">'),
      });
    if (!fs.existsSync(file)) return route.abort();
    return route.fulfill({ path: file });
  });
  await p.goto("http://localhost:14642/index.html");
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
      speaking: [],
      scene: null,
    };
    efirUpdate(data);
  });
  const update = (id,room) => p.evaluate(([id,room])=>{
    const rooms=snapshot().rooms;
    for(const entry of rooms) {
      entry.objects=entry.objects.filter(o=>o.id!==id);
    }
    rooms[room].objects.push({id,x:53,y:65});
    data.scene={rev:(data.scene?.rev||0)+1,library:[],byRoom:Object.fromEntries(Object.keys(data.rooms).map((name,i)=>[name,rooms[i]]))};
    efirUpdate(data);
  },[id,room]);
  const closed=async()=>assert.equal(await p.locator("#popup[open]").count(),0);
  for(const [id,panel] of [[109,"#reminderForm"],[106,"#openLens"]]){
    const item=p.locator('[data-prop="'+id+'"]');
    await update(id,0);
    const box=await item.boundingBox();
    const track=await p.locator(".tableTrack").boundingBox();
    await item.hover();
    await p.mouse.down();
    await p.mouse.move(box.x+85,box.y+8,{steps:5});
    await p.evaluate(()=>document.dispatchEvent(new PointerEvent("pointercancel",{pointerId:1})));
    await p.mouse.up();
    await closed();
    assert.equal((await item.boundingBox()).x,box.x);
    await item.click();
    await p.locator(panel).waitFor();
    if(id===109)await p.evaluate(()=>window.staleSubmit=document.querySelector("#reminderForm").onsubmit);
    await update(id,1);
    await closed();
    if(id===109)assert.equal(await p.evaluate(()=>{
      staleSubmit(new Event("submit"));return eventsOut.some(e=>e.value?.data?.kind==="alarm")
    }),false);
    await update(id,0);
    await item.hover();
    await p.mouse.down();
    await p.mouse.move(track.x+track.width-4,box.y+10,{steps:10});
    await p.waitForSelector("#carryDoor");
    await p.mouse.up();
    await closed();
    assert.equal(await item.count(),0);
    assert(await p.evaluate(id=>eventsOut.some(e=>e.value?.data?.kind==="carry"&&e.value.data.id===id),id));
  }
  assert.deepEqual(errors,[]);
  console.log("Alarm and camera: click, cancel, remote removal and local carry OK");
}finally{await browser.close()}
