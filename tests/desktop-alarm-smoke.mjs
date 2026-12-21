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
  for (const n of [1,2,1,2,3,4]) {
    await p.evaluate(n=>{
      data.rooms=Object.fromEntries(Object.entries({a:"A",b:"B",c:"C",d:"D"}).slice(0,n));
      data.clocksSupported=true;
      efirUpdate(data);
      document.getElementById("village").click();
    },n);
    assert.equal(await p.locator("[data-cabin-slot]:visible").count(),Math.min(n,3));
    assert.equal(await p.locator(".door:visible").count(),Math.min(n,3));
    await p.keyboard.press("Escape");
    assert.equal(await p.locator(".signboard").isVisible(),n>1);
    assert.equal(await p.locator(".signboard [data-hint]").count(),n>1?2:0);
    assert.ok(await p.locator("#village").isVisible());
  }
  await p.waitForTimeout(500);
  async function drag(selector){
    const from=await p.locator(".boardProp").boundingBox(), to=await p.locator(selector).boundingBox();
    await p.mouse.move(from.x+from.width/2,from.y+from.height/2);
    await p.mouse.down();
    await p.mouse.move(to.x+to.width/2,to.y+to.height/2,{steps:15});
    await p.mouse.up();
    await p.evaluate(()=>{
      const latest=eventsOut.findLast(e=>e.op==="scene").value;
      if(latest.rev!==(data.scene?.rev||0))throw Error("stale scene");
      data.scene={...structuredClone(latest.data),rev:latest.rev+1};
      efirUpdate(data);
    });
    await p.waitForTimeout(250);
  }
  await drag(".rackGuides i:nth-child(6)");
  assert.equal(await p.evaluate(()=>snapshot().rooms[0].slots[4]),110);
  assert.ok((await p.locator(".boardProp").boundingBox()).x>680);
  await drag(".deskTray");
  assert.ok(await p.evaluate(()=>snapshot().rooms[0].boardTable));
  assert.ok((await p.locator(".boardProp").boundingBox()).x<610);
  await p.locator(".chest").first().click();
  await p.click("#alarmItem");
  await p.click("#placeAlarm");
  assert.equal(await p.evaluate(()=>eventsOut.find(e=>e.op==="alarm").value.room),"a");
  await p.evaluate(()=>{
    data.engine.rhythm={alarms:{a:{minutes:45,slot:4}},phases:{a:[false,1801]},joined:null,pending:null};
    efirUpdate(data);
  });
  await p.click("#shelfAlarm");
  await p.click("#alarmChoice");
  assert.equal(await p.evaluate(()=>eventsOut.find(e=>e.op==="clock-select").value),"a");
  await p.evaluate(()=>{data.engine.rhythm.joined="a";efirUpdate(data)});
  assert.equal(await p.locator("#timer strong svg").getAttribute("aria-label"),"30:01");
  assert.deepEqual(errors,[]);
} finally { await browser.close(); }
