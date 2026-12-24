import {PhotoLink} from "../src/photoLink.ts";
import {readFileSync} from "node:fs";
import { build } from "esbuild";
import { chromium } from "@playwright/test";

import assert from "node:assert/strict";
import {spawn} from "node:child_process";
import {createInterface} from "node:readline";
import {once} from "node:events";
const browser = await chromium.launch({
  channel: "msedge",
  args: [
    "--mute-audio",
    "--use-fake-device-for-media-stream",
    "--use-fake-ui-for-media-stream",
  ],
});

const hub=spawn("server/target/debug/examples/photo_pair",["--football","--air"],{windowsHide:true,stdio:["pipe","pipe","inherit"]});
const done=once(hub,"exit");
const lines=createInterface({input:hub.stdout})[Symbol.asyncIterator]();
try {
  const {rooms:[source,dest]}=JSON.parse((await lines.next()).value);
  const links=[0,1].map(peer=>{
    const link=new PhotoLink(raw=>hub.stdin.write(JSON.stringify([peer,JSON.parse(raw)])+"\n"));
    link.receive({type:"welcome",photoChunks:true});
    return link;
  });
  let revision=0;
  async function relay(events,peer=0){
    const out=[];
    for(const {op,value} of events){
      const packet=structuredClone(value);
      if(op==="scene"){
        packet.rev=revision;
        const {a,b}=packet.data.byRoom;
        packet.data.byRoom={[source]:a,[dest]:b};
      }else if(packet.data.destination==="b")packet.data.destination=dest;
      links[peer].send({...packet,op:op==="scene"?"studioSave":op});
      const timeout=setTimeout(()=>hub.stdin.end(),5000);
      try{
        for(;;){
          const line=await lines.next();
          assert(!line.done,"No response from Rust");
          const [i,frame]=JSON.parse(line.value);
          const msg=links[i].receive(frame);
          if(!msg)continue;
          assert.notEqual(msg.type,"error",msg.msg);
          if(i===peer||msg.type!==(op==="scene"?"studio":"toy"))continue;
          if(op==="scene"){
            if(msg.data.rev<=revision)continue;
            assert.equal(msg.data.rev,++revision);
            msg.data.byRoom={a:msg.data.byRoom[source],b:msg.data.byRoom[dest]};
          }else{
            assert.equal(msg.room,source);
            if(msg.data.destination===dest)msg.data.destination="b";
          }
          out.push({op,value:{data:msg.data}});
          break;
        }
      }finally{clearTimeout(timeout)}
    }
    return out;
  }
  const entry = await build({
    stdin: {
      contents:
        'import {initializeLanguage} from "./src/locale";import {loadStudio} from "./src/studio";window.start=async mode=>{await initializeLanguage();await loadStudio(mode)}',
      resolveDir: process.cwd(),
    },
    bundle: true,
    write: false,
  });
  const errors=[];
  const make=async (id,room)=>{
    const p=await browser.newPage({viewport:{width:980,height:740}});
    p.setDefaultTimeout(7500);const lang="ru",mode="office";
    p.on("pageerror",e=>{errors.push(e.message);console.log(e.message)});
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
      // Test-only access to the actual catalog and item constructor.
      if(u.pathname==="/studio/panel3.js")return route.fulfill({contentType:"text/javascript",
        body:readFileSync("public/studio/panel3.js","utf8").replace("Object.assign(window,{snapshot,", "Object.assign(window,{isDaily,collectibles,placed,snapshot,")});
      return route.fulfill({ path: ("public") + u.pathname });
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

    await p.evaluate(({id,room})=>{
      window.eventsOut=[];
      addEventListener("efir-studio",e=>eventsOut.push(e.detail));
      window.data={engine:{cfg:{idle:30,idle_reset:120,every:[600,1500,7200],duration:[30,300,1200],enabled:[false,false,false],mode:"studio"},day:{done:0,active:0},used:[0,0,0],current:null,left:242},
        rooms:{a:"A",b:"B"},icons:{},peers:[{id:"1",name:"A",room:"a",presence:"online",radio:true},{id:"2",name:"B",room:"b",presence:"online",radio:true}],
        id,voice:true,admin:true,title:"QA",airSupported:true,solo:false,speaking:[],scene:{rev:1,byRoom:{a:{objects:[{id:1101,x:15,y:60},{id:1100,x:32,y:60},{id:605,x:46,y:60},{id:101,x:61,y:60},{id:112,x:85,y:60}]},b:{objects:[]}}}};
      data.peers[+id-1].room=room;
      efirUpdate(data);
    },{id,room});
    return p;
  };
  const [a,b,c]=await Promise.all([make("1","a"),make("2","a"),make("2","b")]);
  for(const p of [a,b,c])await p.waitForSelector(".web-layer");
  let rev=1;
  async function act(selector,sender=a){
    await sender.evaluate(()=>eventsOut.length=0);
    await sender.locator(selector).click();
    const events=await sender.evaluate(()=>eventsOut.filter(e=>["toy","scene"].includes(e.op)));
    console.log(selector,events.map(e=>e.value.data.kind??e.op));
    assert.equal(events.filter(e=>e.op==="scene").length,1);
    const delivered=await relay(events,sender===b?1:0);
    rev++;
    await Promise.all([a,b,c].map((p,i)=>p.evaluate(({events,rev,i})=>{
      for(const e of events)if(e.op==="scene"){
        data.scene={...e.value.data,rev};
        efirUpdate(data);
      }else if(i)efirNotify("toy",{room:"a",from:"1",...e.value});
    },{events:delivered,rev,i})));
  }
  await act(".eveningLamp");
  await b.waitForSelector('.eveningLamp[aria-pressed="false"]');
  await c.waitForSelector('.eveningLamp[aria-pressed="true"]');
  assert.equal((await a.locator('.placed[data-prop="112"]').boundingBox()).width,72);
  hub.stdin.write(JSON.stringify([1,{op:"move",room:source}])+"\n");
  await b.emulateMedia({reducedMotion:"reduce"});
  await act(".eveningLamp",b);
  await a.waitForSelector('.eveningLamp[aria-pressed="true"]');
  hub.stdin.write(JSON.stringify([1,{op:"move",room:dest}])+"\n");
  await b.emulateMedia({reducedMotion:"no-preference"});
  for(const p of [a,b])await p.evaluate(()=>{
    data.ball={room:"a",rev:0};
    efirUpdate(data);
    eventsOut.length=0;
  });
  const football=a.locator(".deskTray .football");
  const box=await football.boundingBox();
  const mat=await a.locator(".playmat").boundingBox();
  await a.keyboard.down("Shift");
  await a.mouse.move(box.x+box.width/2,box.y+box.height/2);
  await a.mouse.down();
  await a.mouse.move(mat.x+mat.width*.7,mat.y+mat.height*.6,{steps:10});
  await a.mouse.up();
  await a.keyboard.up("Shift");
  const moved=await a.evaluate(()=>eventsOut.filter(e=>e.op==="scene"));
  assert.equal(moved.length,1);
  const ballSpot=moved[0].value.data.byRoom.a.ballSpot;
  assert(Number.isFinite(ballSpot.x)&&Number.isFinite(ballSpot.y));
  const [accepted]=await relay(moved);
  rev++;
  for(const p of [a,b,c])await p.evaluate(({scene,rev})=>{
    data.scene={...scene,rev};
    efirUpdate(data);
  },{scene:accepted.value.data,rev});
  const spot=page=>page.locator(".deskTray .football").evaluate(el=>[el.style.left,el.style.top]);
  assert.deepEqual(await spot(a),await spot(b));
  assert.equal(await c.locator(".deskTray .football").count(),0);
  console.log("Ball saved and shared",await spot(b));
  await b.evaluate(()=>me.mode="focus");
  await c.evaluate(()=>data.peers[1].presence="away");
  for(const [id,selector,arrival] of [[1101,".parcelDeparture .waddler",".parcelVisit .waddler"],[101,".parcelDeparture .walker",".parcelVisit .walker"],[1100,".parcelDeparture .paperDart",".parcelVisit .paperDart"],[605,".frogHop",".frogHop"]]){
    await act('.placed[data-prop="'+id+'"]');
    await b.waitForSelector(selector,{timeout:2100});
    await c.waitForSelector(arrival,{timeout:5500});
    await c.waitForSelector(arrival,{state:"detached",timeout:8500});
    if(id===101||id===605)await c.waitForSelector('.placed[data-prop="'+id+'"]');
    assert.equal(await b.locator('.placed[data-prop="'+id+'"]').count(),0);
    console.log(id,"ok");
  }
  hub.stdin.write(JSON.stringify([1,{op:"move",room:source}])+"\n");
  rev++;
  for(const p of [a,b])await p.evaluate(({rev,ballSpot})=>{
    data.scene={rev,byRoom:{a:{ballSpot,objects:[{id:1,x:25,y:60},{id:100,x:45,y:60},{id:107,x:58,y:60}]},b:{objects:[]}}};
    efirUpdate(data);
    eventsOut.length=0;
  },{rev,ballSpot});
  const center=async(p,id)=>p.locator('.placed[data-prop="'+id+'"]').evaluate(el=>{
    const r=el.getBoundingClientRect();
    return {x:r.x+r.width/2,y:r.y+r.height/2};
  });
  const start=await center(a,1),before=await center(b,100);
  await a.mouse.move(start.x,start.y);
  await a.mouse.down();
  await a.mouse.move(before.x+105,start.y,{steps:24});
  await a.waitForTimeout(125);
  const packets=await a.evaluate(()=>eventsOut.filter(e=>e.op==="toy"&&e.value.data.kind==="drag"));
  assert(packets.at(-1)?.value.data.pushed?.length,JSON.stringify(packets.at(-1)));
  const delivered=await relay(packets);
  for(const e of delivered)await b.evaluate(value=>efirNotify("toy",{room:"a",from:"1",...value}),e.value);
  await b.waitForTimeout(155);
  const local=await center(a,100),remote=await center(b,100);
  console.log({before,local,remote});
  assert(remote.x>before.x+25 && Math.abs(local.x-remote.x)<2);
  await a.mouse.up();
  const drops=await a.evaluate(()=>eventsOut.filter(e=>e.op==="scene"));
  assert.equal(drops.length,1);
  console.log("Ball pushed",ballSpot,drops[0].value.data.byRoom.a.ballSpot);
  assert(drops[0].value.data.byRoom.a.ballSpot.x>ballSpot.x);
  const [drop]=await relay(drops);
  await b.evaluate(({scene,rev})=>{
    data.scene={...scene,rev};
    efirUpdate(data);
  },{scene:drop.value.data,rev:++rev});
  assert.equal(await b.evaluate(()=>window.hasTableMotion()),false);
  assert.deepEqual(await spot(a),await spot(b));
  for(const id of [1,100,107]){
    const position=(p)=>p.locator('.placed[data-prop="'+id+'"]').evaluate(el=>[el.style.left,el.style.top]);
    assert.deepEqual(await position(b),await position(a));
  }
  console.log("Drop committed once, all positions match");
  const invalid=structuredClone(drop.value.data);
  invalid.byRoom.a.ballSpot={x:200,y:40};
  hub.stdin.write(JSON.stringify([0,{op:"studioSave",rev:revision,data:{...invalid,byRoom:{[source]:invalid.byRoom.a,[dest]:invalid.byRoom.b}}}])+"\n");
  const deadline=setTimeout(()=>hub.stdin.end(),5000);
  try{
    for(;;){
      const [peer,msg]=JSON.parse((await lines.next()).value);
      if(peer!==0||msg.type!=="error")continue;
      assert.equal(msg.op,"studioSave");
      assert.equal(msg.code,"sceneBall");
      break;
    }
  }finally{clearTimeout(deadline)}
  const catalog=await a.evaluate(()=>{
    const state=snapshot(),room=state.rooms[0];
    const ids=Array.from({length:1484},(_,i)=>i).filter(i=>i<6||i===199||isDaily(i)||!!collectibles[i-100]);
    room.objects=ids.map(id=>placed(id,50,45));
    const image=document.createElement("canvas");
    image.width=image.height=16;
    state.library=[{title:"pet",url:image.toDataURL(),trick:"jump"},
      {title:"print",url:image.toDataURL(),printView:image.toDataURL("image/webp")}];
    room.objects.push(placed(8),{...placed(9),wireX:44,smallPrint:false,pinnedPrint:false});
    room.magicDay="local";
    room.slots=[6,111,111,9];
    room.ballSpot={x:22,y:45};
    const byId=id=>room.objects.find(o=>o.id===id);
    byId(111).magic=false;
    byId(111).rackX=33;
    byId(101).arrives=true;
    byId(100).bites=3;
    byId(200).roll=124;
    byId(201).result=10;
    byId(202).spent=true;
    return BipovoCabin.pack("QA",keys,state,()=>undefined);
  });
  assert(!("magicDay" in catalog.byRoom.a));
  assert.deepEqual(catalog.byRoom.a.slots,[6,111,null,null]);
  const [checked]=await relay([{op:"scene",value:{data:catalog}}]);
  assert.deepEqual(checked.value.data.byRoom.a.objects,catalog.byRoom.a.objects);
  console.log("Accepted item IDs",catalog.byRoom.a.objects.length);
  assert.deepEqual(errors,[]);
}finally{hub.stdin.end();await browser.close();await done}