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
  await p.keyboard.down("Space");
  await p.keyboard.down("Space");
  await p.keyboard.up("Space");
  assert.deepEqual(await p.evaluate(()=>eventsOut.filter(e=>["press","release"].includes(e.op)).map(e=>[e.op,e.value??null])), [["press","room"],["release",null]]);
  await p.evaluate(()=>{const input=document.createElement("textarea");document.body.append(input);input.focus()});
  await p.keyboard.press("Space");
  assert.equal(await p.evaluate(()=>document.activeElement.value)," ");
  await p.evaluate(()=>document.activeElement.remove());
  await p.keyboard.down("Space");
  await p.evaluate(()=>window.dispatchEvent(new Event("blur")));
  await p.keyboard.up("Space");
  assert.deepEqual(await p.evaluate(()=>eventsOut.filter(e=>["press","release"].includes(e.op)).map(e=>e.op)),["press","release","press","release"]);
  // A sleeping cat leaves A, crosses the yard and enters B at the server's deadline.
  await p.evaluate(()=>{
    window.beforeCat=structuredClone(data);
    data.online=true;
    data.rooms={a:"Oak"};
    data.peers.forEach(peer=>peer.room="a");
    data.catVisit={room:"a",start:Date.now()-4000,rise:Date.now()+10000};
    efirUpdate(data);
  });
  const windowView=p.locator(".studio .view");
  await p.waitForSelector('#kitty[data-visit="nap"]');
  const soloView=await windowView.evaluate(el=>el.style.backgroundImage);
  await windowView.screenshot({path:".tmp-yard-empty.png"});
  await p.evaluate(()=>{
    data.rooms.b="Maple";
    data.catVisit.rise=Date.now()-650;
    efirUpdate(data);
  });
  await p.waitForSelector('#kitty[data-visit="leave"]',{state:"attached"});
  assert.notEqual(await windowView.evaluate(el=>el.style.backgroundImage),soloView);
  await p.waitForSelector('#kitty[data-visit="gone"]',{state:"attached"});
  await p.evaluate(()=>{
    const start=Date.now()+7000;
    data.catVisit={room:"b",start,rise:start+60000};efirUpdate(data);
  });
  await p.waitForTimeout(2400);
  await windowView.screenshot({path:".tmp-yard-cross.png"});
  await p.waitForFunction(()=>{
    const c=document.querySelector(".studio .vistaLife").getContext("2d");
    const [r,g,b]=c.getImageData(210,40,1,1).data;
    return r===255&&g===207&&b===120;
  });
  await p.waitForTimeout(1140);
  await windowView.screenshot({path:".tmp-yard-door.png"});
  await p.waitForFunction(()=>Date.now()>=data.catVisit.start);
  await p.evaluate(()=>{data.peers[0].room="b";efirUpdate(data)});
  await p.waitForSelector('#kitty[data-visit="nap"]');
  await p.screenshot({path:".tmp-yard-arrival.png"});
  await p.evaluate(()=>{window.data=window.beforeCat;efirUpdate(data)});
  console.log("Cat route OK");
  await p.waitForTimeout(500);

  await p.evaluate(() => window.addEventListener("bipovo-check", () => window.checkedUpdate = true));
  await p.locator('[data-act="settings"]:visible').first().click();
  await p.click('#popup [data-act="appPrefs"]');
  const check = p.locator('#popup [data-act="checkUpdates"]');
  assert((await check.innerText()).includes(JSON.parse(fs.readFileSync("package.json")).version));
  await check.click();
  assert(await p.evaluate(() => window.checkedUpdate));
  await p.keyboard.press("Escape");
  await p.locator("#desks .myDevice").click();
  assert.equal(await p.locator("#popup[open]").count(),0);
  await p.locator(".airMenu").waitFor();
  await p.keyboard.press("Escape");
  await p.locator(".airMenu").waitFor({state:"detached"});
  await p.locator('#desks .mood[data-act="person:0"]').click();
  assert.equal(await p.locator("#popup[open]").count(),1);
  await p.keyboard.press("Escape");
  await p.evaluate(()=>{
    data.ball={room:"a",from:null,rev:"one"};
    data.party={rev:0,data:{}};efirUpdate(data);
  });
  await p.waitForFunction(()=>document.querySelector("#nextHouse").dataset.hint?.includes("Кухня"));
  assert.equal(await p.locator(".football").getAttribute("data-hint"),null);
  assert.equal(await p.locator("#desks .seat b").first().innerText(),"Я");
  const empty=await p.locator(".studio .view").evaluate(el=>el.style.backgroundImage);
  await p.locator(".football").click();
  assert(await p.evaluate(()=>eventsOut.some(e=>e.op==="kick"&&e.value.target==="b")));
  await p.evaluate(()=>{data.peers[1].room="b";efirUpdate(data)});
  await p.waitForFunction(()=>document.querySelector("#nextHouse").dataset.hint?.includes("Аня"));
  await p.waitForFunction(old=>document.querySelector(".studio .view").style.backgroundImage!==old,empty);
  await p.locator("#nextHouse").hover();
  await p.screenshot({path:".tmp-pass.png"});
  assert(await p.evaluate(()=>eventsOut.some(e=>e.op==="kick"&&e.value.rev==="one")));
  await p.evaluate(()=>{data.ball={room:"b",from:"a",rev:"two"};efirUpdate(data)});
  assert.equal(await p.locator(".deskTray .football").count(),0);
  await p.evaluate(()=>{data.ball={room:"a",from:"b",rev:"three"};efirUpdate(data)});
  assert.equal(await p.locator("body > .football").evaluate(el=>getComputedStyle(el).opacity),"1");
  await p.locator(".deskTray .football").waitFor({state:"visible"});
  assert.equal(await p.locator(".football").count(),1);
  for(const id of [100,104,101,1100,700]){
    console.log("placing",id);
    await p.evaluate(()=>furnish());
    await p.locator('[data-act="toy:'+id+'"]').click();
    await p.locator('[data-prop="'+id+'"]').click();
    await p.waitForTimeout(100);
    await p.evaluate(()=>{
      const latest=eventsOut.findLast(e=>e.op==="scene");
      if(latest){data.scene={...latest.value.data,rev:(data.scene?.rev||0)+1};efirUpdate(data);}
    });
  }
  console.log(await p.evaluate(()=>eventsOut.map(e=>e.op+" "+(e.value?.data?.kind||""))));
  assert(await p.evaluate(()=>eventsOut.some(e=>e.op==="party")));
  const game=p.locator('.partyPiece[data-prop="700"]');
  await game.waitFor();
  const dragGame=await game.boundingBox(),chest=await p.locator(".chest").first().boundingBox();
  await p.mouse.move(dragGame.x+dragGame.width/2,dragGame.y+dragGame.height/2);
  await p.mouse.down();
  await p.mouse.move(chest.x+chest.width/2,chest.y+chest.height/2,{steps:14});
  await p.mouse.up();
  await game.waitFor({state:"detached"});
  await p.evaluate(()=>{
    const latest=eventsOut.findLast(e=>e.op==="scene");
    data.scene={...latest.value.data,rev:data.scene.rev+1};efirUpdate(data);
    furnish();
  });
  await p.locator('[data-act="toy:700"]').click();
  await game.waitFor();
  const state = await p.evaluate(()=>beforeCat);
  await p.goto("http://localhost:14642/index.html?widget");
  for (const [size,width,height] of [["normal",158,198],["small",140,160],["tiny",140,70]]) {
    await p.setViewportSize({width,height});
    await p.evaluate(({size,state})=>{
      localStorage.setItem("efir.widgetSize",size);
      window.data=state;
      efirUpdate(state);
    },{size,state});
    const clock=p.locator("#mini .miniClock");
    for (const progress of [0,50,100,null]) {
      await p.evaluate(progress=>efirNotify("tick",{...data.engine,
        away:progress!==null,idle_progress:progress}),progress);
      assert.equal(await clock.evaluate(el=>el.classList.contains("idlePause")),progress!==null);
      assert.equal(await clock.evaluate(el=>el.classList.contains("idleReset")),progress===100);
      assert.equal(await clock.evaluate(el=>el.style.getPropertyValue("--idle-fill")),(progress??0)+"%");
      if(progress===50) {
        await p.screenshot({path:".tmp-idle-"+size+".png"});
        const box=await clock.boundingBox();
        assert(box && box.x>=0 && box.y>=0 && box.x+box.width<=width && box.y+box.height<=height);
      }
    }
  }
  assert.deepEqual(errors,[]);
}finally{await browser.close()}
