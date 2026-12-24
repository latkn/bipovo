import { chromium } from "@playwright/test";
import fs from "node:fs";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel:"msedge",args:["--mute-audio","--use-fake-device-for-media-stream","--use-fake-ui-for-media-stream"] });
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
      toyEditing:true,airSupported:true, speaking:[],
      scene: null,
    };
    efirUpdate({...data,scenePending:true});
  });
  assert.equal(await p.evaluate(()=>document.body.inert),true);
  await p.evaluate(()=>{data.scene={rev:3,toyCreators:["2"],toyOwners:["Саша П."],library:[{title:"Кот",url:document.createElement("canvas").toDataURL()}],byRoom:{a:{sky:3,left:0,right:6,objects:[{id:8,x:18,y:55},{id:106,x:45,y:50}]}}};efirUpdate(data)});
  await p.waitForSelector('[data-prop="8"]');
  assert.equal(await p.evaluate(()=>eventsOut.some(e=>e.op==="scene")),false);
  // A second view receives only transient messages until the pointer is released.
  const q = await p.context().newPage();
  q.on("pageerror", e=>errors.push(e.message));
  await q.goto("http://localhost:14642/index.html");
  await q.evaluate(d=>{window.eventsOut=[];window.addEventListener("efir-studio",e=>eventsOut.push(e.detail));efirUpdate({...d,id:"2"})},await p.evaluate(()=>data));
  const visibleOrder=page=>page.evaluate(()=>[...document.querySelectorAll("#desks .seat")].sort((a,b)=>a.getBoundingClientRect().left-b.getBoundingClientRect().left).map(el=>el.classList.contains("yourself")?me.name:el.querySelector("b").textContent));
  assert.deepEqual(await visibleOrder(q),await visibleOrder(p));
  const cat=q.locator("[data-prop=\"8\"]");
  await cat.hover();
  assert.equal(await cat.locator(".toyPlaque").isVisible(),true);
  assert.equal(await cat.locator(".toyPlaque small").textContent(),"Саша П.");
  await p.locator('[data-prop="8"]').click({button:"right"});
  assert.equal(await p.locator("#toyName").count(),0);
  await cat.click({button:"right"});
  await q.fill("#toyName","Читос");
  await q.click("#keepToy");
  const edit=await q.evaluate(()=>eventsOut.find(e=>e.op==="scene").value);
  assert.equal(edit.toyChange.value.title,"Читос");
  const selector='[data-prop="106"]';
  const start = await p.locator(selector).boundingBox();
  const remote = q.locator(selector);
  const old = await remote.boundingBox();
  await p.mouse.move(start.x+start.width/2,start.y+start.height/2);
  await p.mouse.down();
  await p.mouse.move(start.x+start.width/2+110,start.y+start.height/2);
  const msg = await p.evaluate(()=>eventsOut.find(e=>e.value?.data?.kind==="drag")?.value.data);
  assert.equal(msg?.id,106);
  const deliver = room=>q.evaluate(({msg,room})=>tableEvent({room,data:msg}),{msg,room});
  await deliver('b');
  assert.equal((await remote.boundingBox()).x,old.x);
  await deliver('a');
  await q.waitForTimeout(140);
  assert((await remote.boundingBox()).x > old.x+50);
  assert.equal(await p.evaluate(()=>eventsOut.some(e=>e.op==="scene")),false);
  await p.waitForFunction(()=>eventsOut.filter(e=>e.value?.data?.kind==="drag").length>=2);
  await p.mouse.up();
  const saved = await p.evaluate(()=>eventsOut.find(e=>e.op==="scene")?.value.data);
  assert(saved);
  await q.evaluate(d=>efirUpdate(d),await p.evaluate(scene=>({...data,scene:{...scene,rev:4}}),saved));
  await deliver('a');
  assert.equal(await remote.evaluate(el=>el.getAnimations().some(a=>a.effect.getKeyframes().some(k=>k.translate))),false);
  await q.evaluate(d=>efirUpdate({...d,id:"2",scene:{...d.scene,rev:5}}),await p.evaluate(()=>data));
  await cat.click({button:"right"});await q.click("#removePet");await q.click("#confirmPet");
  assert.equal(await q.evaluate(()=>eventsOut.filter(e=>e.op==="scene").at(-1).value.toyChange.value),null);
  await q.close();
  await p.click('[data-prop="106"]');await p.click('#openLens');await p.click('#snap');await p.click('#publishShot');
  await p.waitForSelector('.instantPrint');
  const spot = () => p.locator('.instantPrint').evaluate(el=>[el.style.left,el.style.top]);
  const original = await spot();
  async function visit(room, order, transmitting=false) {
    await p.evaluate(({room,order,transmitting})=>{
      tx=transmitting;
      data.rooms=Object.fromEntries([...order].map(k=>[k,data.rooms[k]]));
      data.peers[0].room=room;
      efirUpdate(data);
    },{room,order,transmitting});
    assert.equal(await p.locator('[data-prop="8"]').count(),room==='a'?1:0,room+' custom');
    assert.equal(await p.locator('.instantPrint').count(),room==='a'?1:0,room+' '+order);
    if(room==='a')assert.deepEqual(await spot(),original);
  }
  await visit('b','abcd',true);
  await visit('a','abcd');
  await visit('b','bacd');
  await visit('a','bacd');
  await visit('c','bacd',true);
  await visit('a','abcd');
  await visit('b','bcd');
  // Both profiles can see placed items, but only the owner can take a stored one.
  await p.evaluate(()=>{
    const toy=data.scene.library[0];
    const room=objects=>({sky:3,left:0,right:6,objects});
    const cat={id:10,x:42,y:50};
    data.scene={rev:data.scene.rev+1,library:[toy,{...toy,title:"mine"},{...toy,title:"placed"}],
      toyCreators:["2","1","1"],toyOwners:["Sam","Sam","Sam"],
      byRoom:{b:room([]),c:room([cat]),d:room([{...cat}])}};
    efirUpdate(data);
  });
  await p.click(".chest");
  await p.waitForSelector("#chestBox");
  assert.equal(await p.locator('[data-act="toy:8"]').count(),0);
  assert.equal(await p.locator('[data-act="toy:9"]').count(),1);
  assert.equal(await p.locator('[data-act="toy:10"]').count(),0);
  await p.keyboard.press("Escape");
  for(const key of ["c","d"]){
    await p.evaluate(key=>{data.peers[0].room=key;efirUpdate(data)},key);
    assert.equal(await p.locator('[data-prop="10"]').count(),key==="c"?1:0);
  }
  assert.deepEqual(errors,[]);
}finally{await browser.close()}
