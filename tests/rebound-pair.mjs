import {chromium} from "@playwright/test";
import assert from "node:assert/strict";
import {spawn} from "node:child_process";
import {createInterface} from "node:readline";
import {once} from "node:events";

// Two independent WebViews using the real in-memory Rust hub.
const browser=await chromium.launch({channel:"msedge",args:["--mute-audio","--disable-background-timer-throttling","--disable-renderer-backgrounding"]});
const hub=spawn("server/target/debug/examples/photo_pair",[],{windowsHide:true,stdio:["pipe","pipe","inherit"]});
const done=once(hub,"exit");
const lines=createInterface({input:hub.stdout})[Symbol.asyncIterator]();
const faults=[],packets=[],commits=[0,0];
try{
  const {room,ids}=JSON.parse((await lines.next()).value);
  const pages=await Promise.all([980,760].map(async (width,i)=>{
    const p=await browser.newPage({viewport:{width,height:700},reducedMotion:"no-preference"});
    p.setDefaultTimeout(7500);
    p.on("pageerror",e=>{faults.push(e.message);console.error(e.message)});
    await p.route("**/*",route=>{
      const url=new URL(route.request().url());
      if(url.origin!=="http://localhost:14642"||!/^\/[a-z0-9.-]+$/.test(url.pathname))return route.abort();
      return route.fulfill({path:(url.pathname.startsWith("/bip-")?"dist":"dist/studio")+url.pathname});
    });
    await p.exposeFunction("sendPacket",({op,value})=>{
      if(op==="scene")commits[i]++;
      else packets.push(value.data.kind);
      hub.stdin.write(JSON.stringify([i,{...value,op:op==="scene"?"studioSave":op}])+"\n");
    });
    await p.goto("http://localhost:14642/index.html");
    await p.addScriptTag({url:"/cabin-pixi.js"});
    await p.evaluate(({room,ids,i})=>{
      window.data={id:ids[i],title:"Test",rooms:{[room]:"A"},icons:{},online:true,voice:true,speaking:[],
        engine:{cfg:{duration:[30,300,1200],every:[600,1500,7200],enabled:[false,true,false],mode:"studio"},day:{done:0,active:0},used:[0,0,0],current:null,left:242},
        peers:ids.map((id,j)=>({id,room,name:"Test "+j,presence:"online",radio:true})),
        ball:{room,rev:"ball1"},supportsBallSpot:true,
        scene:{rev:0,byRoom:{[room]:{ballSpot:{x:60,y:60},objects:[{id:1,x:35,y:60},{id:100,x:20,y:60},{id:107,x:70,y:0}]}}}};
      efirUpdate(data);
      addEventListener("efir-studio",({detail})=>{
        if(["toy","scene"].includes(detail.op))sendPacket(detail);
      });
    },{room,ids,i});
    await p.waitForSelector(".deskTray .football");
    return p;
  }));
  const deliver=async()=>{
    for(;;){
      const line=await lines.next();
      if(line.done)return;
      const [i,m]=JSON.parse(line.value);
      if(m.type==="error"){faults.push(m.msg);console.error(m.msg)}
      if(m.type==="toy"||m.type==="studio"&&m.data.rev>0)await pages[i].evaluate(m=>{
        if(m.type==="toy")efirNotify("toy",m);
        else{data.scene=m.data;efirUpdate(data)}
      },m);
    }
  };
  const drain=deliver();
  const [a,b]=pages;
  const r=await a.locator(".deskTray .football").boundingBox();
  await a.mouse.move(r.x+18,r.y+20);
  await a.mouse.down();
  await a.mouse.move(r.x+166,r.y+20,{steps:5});
  await a.mouse.up();
  const paths=await Promise.all(pages.map(p=>p.locator("body > .football").evaluate(el=>{
    const f=el.getAnimations()[0].effect.getKeyframes();
    const xs=f.map(frame=>parseFloat(el.style.left)+new DOMMatrix(frame.transform).m41);
    return [Math.min(...xs),xs.indexOf(Math.min(...xs)),xs.at(-1)];
  })));
  assert(paths.every(([min,,end])=>Math.abs(min)<.1&&end>150));
  assert.equal(paths[0][1],paths[1][1]);
  await b.waitForFunction(()=>data.scene.rev===0&&parseFloat(getComputedStyle(document.querySelector('.placed[data-prop="1"]')).left)<document.querySelector(".playmat").offsetWidth*.32);
  const states=await Promise.all(pages.map(async p=>{
    await p.waitForFunction(()=>data.scene.rev===1&&!document.querySelector("body > .football")&&!document.querySelector(".deskTray .football").hidden);
    return p.evaluate(()=>{const d=layout(me.room);return {spot:d.ballSpot,items:d.objects.map(({id,x,y})=>[id,x,y])}});
  }));

  assert.deepEqual(states[0],states[1]);
  assert(states[0].items.find(o=>o[0]===1)[1]<35&&states[0].items.find(o=>o[0]===100)[1]<20);
  assert.deepEqual(commits,[1,0]);
  // Kick back with local animation disabled, then repeat with a reduced-motion receiver.
  for(const [sender,viewer,rev] of [[b,a,2],[a,b,3]]){
    await b.emulateMedia({reducedMotion:"reduce"});
    const box=await sender.locator(".deskTray .football").boundingBox();
    await sender.mouse.move(box.x+20,box.y+20);
    await sender.mouse.down();
    await sender.mouse.move(box.x+(rev===2?-130:170),box.y+20,{steps:5});
    await sender.mouse.up();
    await a.waitForSelector("body > .football");
    if(viewer===b)assert.equal(await b.locator("body > .football").count(),0);
    const final=await Promise.all(pages.map(async p=>{
      await p.waitForFunction(rev=>data.scene.rev===rev&&!document.querySelector(".deskTray .football").hidden,rev);
      return p.evaluate(()=>{const d=layout(me.room);return [d.ballSpot,d.objects.map(({id,x,y})=>[id,x,y])]});
    }));
    assert.deepEqual(final[0],final[1]);
  }
  hub.stdin.end();await drain;
  assert.deepEqual(commits,[2,1]);
  assert.deepEqual(faults,[]);
  console.log({paths,packets,commits,spot:states[0].spot,items:states[0].items.slice(0,3)});
} finally {
  if(!hub.stdin.writableEnded)hub.stdin.end();
  await browser.close();
  await done;
}
