import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
const browser=await chromium.launch({channel:"msedge",args:["--mute-audio"]});
const errors=[];
const reduced=process.argv.includes("--reduced");
try {
  const pages=await Promise.all(["a","b"].map(async id=>{
    const p=await browser.newPage({reducedMotion:reduced?"reduce":"no-preference",viewport:{width:980,height:700}});
    p.setDefaultTimeout(4000);
    p.on("pageerror",err=>{errors.push(err.message);console.error(err.message)});
    await p.route("**/*",route=>{
      const file=new URL(route.request().url()).pathname.slice(1);
      return /^[a-z0-9.-]+$/i.test(file)?route.fulfill({path:(file.startsWith("bip-")?"public/":"public/studio/")+file}):route.abort();
    });
    await p.goto("http://localhost:14642/index.html");
    await p.evaluate(id=>{
      window.sent=[];
      window.flights=0;
      new MutationObserver(records=>{
        for(const record of records)for(const node of record.addedNodes)
          if(node.classList?.contains("rindFlight")) flights++;
      }).observe(document.body,{childList:true});
      addEventListener("efir-studio",e=>{if(e.detail.op==="party")sent.push(structuredClone(e.detail.value))});
      window.data={id,title:"Test",voice:true,rooms:{a:"Home"},icons:{},speaking:[],
        engine:{cfg:{idle:30,idle_reset:120,every:[600,1500,7200],duration:[30,300,1200],enabled:[false,true,false],mode:"studio"},day:{done:2,active:3200},used:[0,80,0],current:null,left:242},
        peers:["a","b"].map(id=>({id,name:"Sam",room:"a",presence:"online",radio:true})),scene:{rev:1,byRoom:{a:{day:new Date().toUTCString().slice(0,16),objects:[{id:999,x:50,y:68}]}}},party:{rev:0,data:{}}};
      efirUpdate(data);

    },id);
    await p.locator(".fruitPiece").waitFor();
    return p;
  }));
  let rev=0, state;
  for(let i=0;i<4;i++){
    const p=pages[i%2];
    await p.locator(".fruitPiece").click();
    const move=await p.evaluate(()=>sent.shift());
    assert.equal(move?.rev,rev);
    state=move.data;
    rev++;
    await Promise.all(pages.map(page=>page.evaluate(party=>{
      data.party=party;efirUpdate(data);
    },{rev,data:state})));
    if(i===0){
      assert.equal(state.rounds[999].phase,"fruit");
      assert.equal(await p.locator(".fruitPiece").getAttribute("data-turn"),"pass");
      assert.equal(await pages[1].locator(".fruitPiece").getAttribute("data-turn"),"hit");
      await p.locator(".fruitPiece").click();
      assert.equal(await p.evaluate(()=>sent.length),0);
    }
    if(state.crownId)break;
  }
  assert(state.crownId);
  for(const p of pages){
    assert(await p.locator(".fruitPiece").isHidden());
    assert.equal(await p.evaluate(()=>flights),reduced?0:1);
  }
  for(const p of pages){
    for(const speaking of [[state.crownId],[],["a","b"],[]]){
      await p.evaluate(speaking=>{data.speaking=speaking;efirUpdate(data);draw()},speaking);
      assert.deepEqual(await p.evaluate(()=>[...document.querySelectorAll("#desks .seat")].flatMap((seat,i)=>seat.querySelector(".melonHelmet")?[team[i].id]:[])),[state.crownId]);
    }
  }
  await pages[0].waitForTimeout(3700);
  assert.equal(await pages[0].locator("#desks .melonHelmet").count(),1);
  for(const p of pages){
    await p.evaluate(()=>{
      data.speaking=[data.id];efirUpdate(data);draw();
    });
    assert.equal(await p.locator("#desks .melonHelmet").count(),1);
    assert.equal(await p.evaluate(()=>flights),reduced?0:1);
    assert.equal(await p.locator(".rindFlight").count(),0);
    assert.equal(await p.locator("#desks .melonHelmet").evaluate(el=>getComputedStyle(el).opacity),"1");
    await p.clock.setFixedTime(new Date(Date.now()+86400000));
    await p.waitForSelector("#desks .melonHelmet",{state:"detached"});
  }
  assert.deepEqual(errors,[]);
  console.log("Watermelon passed in two browser windows",rev);
}finally{await browser.close()}
