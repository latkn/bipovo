import { chromium } from "@playwright/test";
import fs from "node:fs";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "msedge" });
try {
  const context = await browser.newContext({ viewport: { width: 904, height: 680 } });
  const p = await context.newPage();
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
  await context.route("http://localhost:14642/**", async (route) => {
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
    efirUpdate({...data,scenePending:true});
  });
  assert.ok(await p.evaluate(()=>document.body.inert));
  assert.equal(await p.locator(".deskTray:visible").count(),0);
  await p.evaluate(()=>{
    data.scene={rev:4,library:[],byRoom:{a:{sky:3,left:0,right:6,objects:[{id:100,x:27,y:42},{id:104,x:73,y:60}]}}};
    efirUpdate(data);
  });
  await p.route("**/tabby.js",route=>route.fulfill({path:"src/game/pixi/tabby.js"}));
  await p.addScriptTag({url:"/tabby.js"});
  // A purr outlasts the start of the exit. Check the actual canvas, not just CSS.
  await p.evaluate(()=>{
    const now=Date.now();
    data.online=true;
    data.catVisit={room:"a",start:now-4000,rise:now+60000};
    efirUpdate(data);
  });
  const kitty=p.locator("#kitty");
  await p.click('#kitty[data-visit="nap"]');
  const pose=async (visit,kind)=>{
    await p.waitForSelector('#kitty[data-visit="'+visit+'"]');
    const matches=await kitty.evaluate((el,kind)=>{
      const actual=el.querySelector("canvas.tabby").toDataURL();
      return Array.from({length:8},(_,i)=>window.tabbyFrame(kind,i).toDataURL()).includes(actual);
    },kind);
    assert.ok(matches,visit+" should display "+kind);
  };
  await pose("nap","pet");
  await p.evaluate(()=>{data.catVisit.rise=Date.now();efirUpdate(data)});
  await pose("rise","curl");
  await pose("leave","walk");
  await p.waitForSelector('#kitty[data-visit="gone"]',{state:"attached"});
  await p.evaluate(()=>{data.catVisit=null;efirUpdate(data)});
  const positions=()=>p.evaluate(()=>snapshot().rooms[0].objects.map(({id,x,y})=>[id,x,y]));
  const before=await positions();
  assert.deepEqual(before.slice(0,2),[[100,27,42],[104,73,60]]);
  await p.click('[data-prop="100"]');
  assert.deepEqual(await positions(),before);
  for (const n of [1,2,1,2,3,4]) {
    await p.evaluate(n=>{
      data.rooms=Object.fromEntries(Object.entries({a:"A",b:"B",c:"C",d:"D"}).slice(0,n));
      data.clocksSupported=true;
      efirUpdate(data);
      document.getElementById("village").click();
    },n);
    assert.equal(await p.locator("[data-cabin-slot]:visible").count(),Math.min(n,3));
    assert.equal(await p.locator(".door:visible").count(),Math.min(n,3));
    assert.match(await p.locator("#who").textContent(),/Онлайн 2/);
    assert.equal(await p.locator(".door small").first().textContent(),"· 1");
    if(n>1)assert.equal(await p.locator(".door").nth(1).locator("small").count(),0);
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
  for(const count of [2,0]){
    await p.evaluate(count=>{
      data.scene.byRoom.a.stickies={day:Math.floor(Date.now()/86400000),
        notes:Array.from({length:count},()=>({text:"Test",author:"A",color:0,done:false}))};
      data.scene.rev++;
      efirUpdate(data);
    },count);
    await p.waitForTimeout(100);
    assert.equal(await p.locator(".standingBoard g").count(),count);
    await p.click(".boardProp");
    assert.equal(await p.locator("#stickies .sticky").count(),count);
    await p.keyboard.press("Escape");
  }
  await p.locator(".chest").first().click();
  await p.locator("#alarmItem").dragTo(p.locator(".deskTray"));
  const placedAlarm=await p.evaluate(()=>eventsOut.find(e=>e.op==="alarm").value);
  assert.equal(placedAlarm.table.length,2);
  assert.equal(await p.locator("#popup").isVisible(),false);
  assert.equal(await p.evaluate(()=>eventsOut.find(e=>e.op==="alarm").value.draft),true);
  assert.equal(await p.evaluate(()=>eventsOut.find(e=>e.op==="alarm").value.room),"a");
  await p.evaluate(()=>{
    data.engine.rhythm={alarms:{a:{minutes:45,slot:4}},phases:{a:[false,1801]},joined:null,pending:null};
    efirUpdate(data);
  });
  await p.evaluate(table=>{
    data.engine.rhythm.alarms.a.table=table;
    efirUpdate(data);
  },placedAlarm.table);
  await p.locator(".deskTray #shelfAlarm").waitFor();
  const clock=p.locator("#shelfAlarm"), rect=await clock.boundingBox();
  await p.mouse.move(rect.x+rect.width/2,rect.y+rect.height/2);
  await p.mouse.down();await p.mouse.move(rect.x+90,rect.y+10);
  assert.equal(await clock.evaluate(el=>getComputedStyle(el).opacity),"0");
  assert.equal(await p.locator(".alarmGhost span").getAttribute("data-label"),"30:01");
  await p.mouse.move(2,2);await p.mouse.up();
  assert.equal(await clock.evaluate(el=>getComputedStyle(el).opacity),"1");
  for(const table of [placedAlarm.table,null]){
    await p.evaluate(table=>{data.engine.rhythm.alarms.a.table=table;efirUpdate(data)},table);
    await clock.dragTo(p.locator(".chest").first());
    const removed=await p.evaluate(()=>eventsOut.filter(e=>e.op==="alarm").at(-1).value);
    assert.equal(removed.remove,true);
    assert.equal(removed.room,"a");
    await p.evaluate(()=>{data.engine.rhythm.alarms={};efirUpdate(data)});
    await clock.waitFor({state:"hidden"});
    await p.locator(".chest").first().click();
    await p.locator("#alarmItem").waitFor();
    await p.keyboard.press("Escape");
    await p.evaluate(()=>{data.engine.rhythm.alarms.a={minutes:45,slot:4};efirUpdate(data)});
  }
  await p.click("#shelfAlarm");
  await p.click("#alarmChoice");
  assert.equal(await p.evaluate(()=>eventsOut.find(e=>e.op==="clock-select").value),"a");
  await p.evaluate(()=>{data.engine.rhythm.joined="a";efirUpdate(data)});
  assert.equal(await p.locator("#timer strong svg").getAttribute("aria-label"),"30:01");
  await p.evaluate(()=>{data.canCreate=true;efirUpdate(data)});
  for(const action of ["settings","manage","roomEdit:-1"])await p.click('[data-act="'+action+'"]');
  await p.fill("#roomName","Birch");
  await p.click("#create .primary");
  await p.evaluate(()=>{data.rooms.new="Birch";efirUpdate(data)});
  await p.locator(".roomList button").filter({hasText:"Birch"}).waitFor();
  assert.ok(await p.locator('#content > [data-act="archive"]:last-child').count());
  await p.screenshot({path:".tmp-huts-new.png"});
  // A freshly opened break window needs a snapshot even without a new roster event.
  const rest=await context.newPage();
  rest.setDefaultTimeout(7500);
  rest.on("pageerror",error=>errors.push(error.message));
  await rest.goto("http://localhost:14642/index.html?rest");
  await rest.evaluate(()=>window.efirRest({current:1,left:295,cfg:{duration:[0,300],mode:"paused"}}));
  const checkLights=async active=>{
    await rest.waitForFunction(active=>{
      const houses=[...document.querySelectorAll(".restArt [data-cabin-slot]")];
      return houses.length===3 && document.querySelectorAll(".restSign").length===3 &&
        houses.every((house,i)=>{
          const lit=getComputedStyle(house.querySelector(".windowPane")).fill!=="rgb(41, 41, 66)";
          const smoke=getComputedStyle(house.querySelector(".puff")).display!=="none";
          return lit===(i===active) && smoke===lit;
        });
    },active);
  };
  await checkLights(0);
  await p.evaluate(()=>{data.peers[1].room="b";efirUpdate(data)});
  await checkLights(1);
  await p.evaluate(()=>{data.peers=[data.peers[0]];efirUpdate(data)});
  await checkLights(-1);
  await rest.close();
  assert.deepEqual(errors,[]);
} finally { await browser.close(); }
