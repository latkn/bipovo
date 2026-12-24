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
    const file = "public/studio/" + name;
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
  const duck = p.locator('.placed[data-prop="100"]');
  await p.evaluate(() => {
    furnish();
    document.querySelector('[data-act="toy:100"]').click();
    data.scene = {...eventsOut.findLast(e=>e.op==="scene").value.data,rev:3};
    efirUpdate(data);
  });
  await duck.hover();
  await p.mouse.down();
  await p.mouse.move(435,410,{steps:5});
  assert.ok(await p.evaluate(()=>{
    const node=document.querySelector('.placed[data-prop="100"]');
    data.speaking=["2"];
    efirUpdate(data);
    return node.isConnected && eventsOut.some(e=>e.op==="toy" && e.value.data.kind==="drag" && e.value.data.hut==="a");
  }));
  const moveTo = room=>p.evaluate(room=>{
    data.peers[0].room=room;
    efirUpdate(data);
  },room);
  const saves = ()=>p.evaluate(()=>eventsOut.filter(e=>e.op==="scene").length);
  const before=await saves();
  await moveTo("b");
  await p.mouse.up();
  assert.equal(await saves(),before);
  assert.equal(await duck.count(),0);
  await moveTo("a");
  assert.equal(await duck.count(),1);
  const paints = await p.evaluate(()=>{
    data.scene.byRoom.b.objects.push({id:100,x:20,y:75});
    data.scene.rev++;
    const observer=new MutationObserver(()=>{});
    observer.observe(document.querySelector(".deskTray").parentNode,{childList:true});
    efirUpdate(data);
    const added=observer.takeRecords().flatMap(r=>[...r.addedNodes]);
    observer.disconnect();
    return added.filter(el=>el.classList?.contains("deskTray")).length;
  });
  assert.equal(paints,1);
  await duck.hover();
  await p.mouse.down();
  await p.mouse.move(900,400,{steps:10});
  await p.waitForSelector("#carryDoor");
  await p.mouse.up();
  assert.equal(await saves(),before);
  assert.equal(await duck.count(),1);
  await moveTo("b");
  assert.equal(await duck.evaluate(el=>el.style.left),"20%");
  const startX=await duck.evaluate(el=>el.getBoundingClientRect().left);
  await p.evaluate(()=>{
    const packet=eventsOut.find(e=>e.op==="toy" && e.value.data.kind==="drag").value.data;
    window.tableEvent({room:"b",from:"2",data:{...packet,rev:data.scene.rev}});
  });
  assert.equal(await p.evaluate(()=>window.hasTableMotion()),false);
  assert.equal(await duck.evaluate(el=>el.getBoundingClientRect().left),startX);
  await p.evaluate(()=>{
    const packet=eventsOut.find(e=>e.op==="toy" && e.value.data.kind==="drag").value.data;
    window.tableEvent({room:"b",from:"2",data:{...packet,hut:"b",x:65,rev:data.scene.rev}});
  });
  await p.waitForFunction(x=>document.querySelector('.placed[data-prop="100"]').getBoundingClientRect().left>x+50,startX);
  assert.equal(await duck.evaluate(el=>el.style.left),"20%");
  await moveTo("a");
  assert.equal(await p.evaluate(()=>window.hasTableMotion()),false);
  await p.evaluate(()=>{
    data.rooms={b:data.rooms.b,a:data.rooms.a,c:data.rooms.c,d:data.rooms.d};
    data.scene.byRoom.a.sky=-99;
    data.peers[0].room="b";
    efirUpdate(data);
  });
  assert.equal(await duck.evaluate(el=>el.style.left),"20%");
  await moveTo("a");
  assert.notEqual(await duck.evaluate(el=>el.style.left),"20%");
  assert.deepEqual(errors, []);
  console.log("Room items OK");
} finally {
  await browser.close();
}
