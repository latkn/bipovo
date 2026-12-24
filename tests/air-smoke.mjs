import { chromium } from "@playwright/test";
import fs from "node:fs";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel:"msedge",args:["--mute-audio","--use-fake-device-for-media-stream","--use-fake-ui-for-media-stream"] });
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
      airSupported:true, speaking:["2"],
      scene: null,
    };
    efirUpdate(data);
  });
  await p.evaluate(()=>{data.airSupported=false;efirUpdate(data)});
  await p.locator("#desks .seat .machine").nth(1).click({button:"right"});
  assert.match(await p.innerText(".airMenu small"),/обновить/);
  await p.keyboard.press("Escape");
  await p.evaluate(()=>{data.airSupported=true;efirUpdate(data)});
  await p.evaluate(()=>{data.speaking=[];efirUpdate(data)});
  await p.waitForTimeout(600);
  await p.click('.airStrip [data-emote="33"]');
  assert.deepEqual(await p.evaluate(()=>eventsOut.filter(e=>e.op==="air").at(-1).value),{op:"reaction",target:"2",index:33,room:"a"});
  await p.waitForTimeout(350);
  await p.click('.airStrip.afterSpeech [data-emote="3"]');
  assert.deepEqual(await p.evaluate(()=>eventsOut.filter(e=>e.op==="air").at(-1).value),{op:"reaction",target:"2",index:3,room:"a"});
  await p.evaluate(()=>{data.speaking=["2"];efirUpdate(data)});
  await p.waitForTimeout(350);
  await p.click('.airStrip [data-emote="12"]');
  assert.deepEqual(await p.evaluate(()=>eventsOut.filter(e=>e.op==="air").at(-1).value),{op:"reaction",target:"2",index:12,room:"a"});
  await p.evaluate(()=>efirNotify("air",{type:"reaction",room:"a",from:"1",target:"2",index:12}));
  await p.waitForSelector(".throwLayer");
  await p.click(".airMore");
  assert.equal(await p.locator(".airMenu button").count(),17);
  await p.keyboard.press("Escape");
  await p.evaluate(()=>{
    data.speaking=[];
    data.peers[0].dj="Music";
    data.scene={rev:3,byRoom:{a:{sky:3,left:0,right:6,objects:[{id:199,x:45,y:50}]}}};
    efirUpdate(data);
    efirNotify("air",{type:"listener",room:"a",dj:"1",from:"2",playing:true});
  });
  await p.mouse.move(2,2);
  await p.waitForSelector(".airStrip",{state:"detached",timeout:9500});
  await p.hover(".tape .airCount");
  assert.match(await p.innerText(".tape .earList"),/Аня/);
  await p.evaluate(()=>efirNotify("air",{type:"listener",room:"a",dj:"1",from:"2",playing:false}));
  assert.equal(await p.getAttribute(".tape .airCount","data-count"),"0");
  await p.click('[data-prop="199"]');
  await p.click("#rackLab .dub");
  await p.waitForSelector("#rackLab footer button:last-child:enabled");
  await p.waitForTimeout(1250);
  await p.click("#rackLab footer button:last-child");
  await p.waitForSelector("#rackLab footer button:nth-child(3)");
  assert.equal(await p.evaluate(()=>window.airRecording()),false);
  assert.equal(await p.evaluate(()=>eventsOut.some(e=>e.value?.op==="tapePut")),false);
  await p.click("#rackLab footer button:nth-child(2)");
  await p.waitForTimeout(1650);
  assert.equal(await p.locator("#rackLab [role=status]").count(),0);
  await p.click("#rackLab footer button:last-child");
  await p.evaluate(()=>{
    const event=eventsOut.find(e=>e.value?.op==="tapePut").value;
    if(!event.data.length||event.seconds>3)throw Error("Bad tape");
    efirNotify("air",{type:"tapeSaved",room:"a",ok:true});
    efirNotify("air",{type:"tapes",room:"a",items:[{id:"sample",at:Date.now(),name:"Аня",seconds:event.seconds}]});
  });
  await p.click("#rackLab .cassette");
  await p.evaluate(()=>{
    const event=eventsOut.find(e=>e.value?.op==="tapePut").value;
    if(!eventsOut.some(e=>e.value?.op==="tapeGet"))throw Error("No fetch");
    efirNotify("air",{type:"tapeData",id:"sample",room:"a",data:event.data});
    if(JSON.stringify(localStorage).includes(event.data))throw Error("Persistent tape");
  });
  await p.waitForTimeout(1650);
  assert.equal(await p.locator("#rackLab [role=status]").count(),0);
  await p.click("#rackLab .dub");
  await p.waitForSelector("#rackLab footer button:last-child:enabled");
  await p.keyboard.press("Escape");
  assert.equal(await p.evaluate(()=>window.airRecording()),false);
  await p.evaluate(()=>{
    data.peers[0].dj="";data.peers[1].dj="Music";efirUpdate(data);
  });
  await p.waitForTimeout(200);
  assert.equal(await p.evaluate(()=>eventsOut.some(e=>e.value?.op==="listener")),false);
  await p.evaluate(()=>{
    const raw=atob(eventsOut.find(e=>e.value?.op==="tapePut").value.data);
    const packet=raw.slice(2,2+raw.charCodeAt(0)*256+raw.charCodeAt(1));
    for(let i=0;i<10;i++)efirNotify("music",{room:"a",from:"2",data:btoa(packet)});
  });
  await p.waitForFunction(()=>eventsOut.some(e=>e.value?.op==="listener"&&e.value.playing===true&&e.value.dj==="2"));
  await p.waitForTimeout(650);
  assert.equal(await p.evaluate(()=>{return eventsOut.filter(e=>e.value?.op==="listener").at(-1).value.playing}),true,"short music gap should not drop a listener");
  await p.waitForFunction(()=>eventsOut.some(e=>e.value?.op==="listener"&&e.value.playing===false));
  assert.deepEqual(errors,[]);
  console.log("PASS reactions, audience, Opus tape draft / publish / listen / cancel");
} finally { await browser.close(); }
