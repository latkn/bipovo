import { chromium } from "@playwright/test";
import fs from "node:fs";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel:"msedge",args:["--mute-audio","--use-fake-device-for-media-stream","--use-fake-ui-for-media-stream"] });
try {
  const ctx = await browser.newContext({ viewport: { width: 904, height: 680 } });
  const p=await ctx.newPage();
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
  await p.context().route("http://localhost:14642/**", async (route) => {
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
      airSupported:false, solo:true, speaking:[],
      scene: null,
    };
    efirUpdate(data);
  });
  const own=p.locator("#desks .seat .machine").first();
  await own.click({button:"right"});
  await p.waitForSelector("#message");
  assert.equal(await p.locator(".modeCards").count(),0);
  await p.keyboard.press("Escape");
  await own.click();
  assert.equal(await p.locator(".airMenu button").count(),15);
  await p.click('.airMenu [data-emote="15"]');
  await p.waitForSelector(".throwLayer");
  assert.equal(await p.evaluate(()=>eventsOut.some(e=>e.op==="air")),false);
  await p.evaluate(()=>{data.solo=false;data.airSupported=true;efirUpdate(data)});
  await p.waitForTimeout(300);
  await p.locator("#desks .seat .machine").nth(1).click({button:"right"});
  await p.click('.airMenu [data-emote="12"]');
  assert.equal(await p.evaluate(()=>eventsOut.find(e=>e.op==="air")?.value.target),"2");
  const w=await p.context().newPage();
  w.on("pageerror",e=>{errors.push(e.message);console.error(e.message)});
  w.setDefaultTimeout(4000);
  await w.goto("http://localhost:14642/index.html?widget");
  for(const [size,width,height] of [["normal",158,198],["small",140,160],["tiny",140,70]]){
    await w.setViewportSize({width,height});
    await w.evaluate(s=>localStorage.setItem("efir.widgetSize",s),size);
    await p.evaluate(()=>efirUpdate(data));
    await w.waitForSelector('#mini[data-size="'+size+'"]');
    await p.evaluate(()=>efirNotify("air",{type:"reaction",room:"a",from:"1",target:"2",index:5}));
    await w.waitForTimeout(140);
    assert.equal(await w.locator(".throwLayer").count(),0);
    await p.evaluate(()=>efirNotify("air",{type:"reaction",room:"a",from:"2",target:"1",index:5}));
    await w.waitForSelector(".throwLayer");
    await w.waitForTimeout(910);
    assert.equal(await w.locator(".miniSender span").innerText(),"Аня");
    await w.screenshot({path:".tmp-mini-"+size+".png"});
    assert(await w.evaluate(()=>document.querySelector(".throwLayer").getContext("2d").getImageData(0,0,innerWidth,innerHeight).data.some(x=>x)));
    await w.locator(".throwLayer").waitFor({state:"detached",timeout:8500});
  }
  assert.deepEqual(errors,[]);
  console.log("PASS context menu, solo, targeting, normal / small / tiny");
}finally{await browser.close()}
