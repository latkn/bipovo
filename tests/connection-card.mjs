import { chromium } from "@playwright/test";
import assert from "node:assert/strict";

const browser=await chromium.launch({channel:"msedge",args:["--mute-audio"]});
try {
  const page=await browser.newPage({viewport:{width:904,height:680}});
  const errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  await page.route("**/*",route=>{
    const url=new URL(route.request().url());
    if(url.hostname!=="127.0.0.1")return route.abort();
    return route.fulfill({path:"dist"+(url.pathname==="/"?"/index.html":url.pathname)});
  });
  page.setDefaultTimeout(20000);
  await page.addInitScript(()=>{
    const profile={server:"efir://"+"a".repeat(64),office:"b".repeat(32),id:"c".repeat(32),name:"Миша",title:"Бор"};
    localStorage.setItem("profiles",JSON.stringify([profile]));
    window.attempts=0;
    window.__TAURI_EVENT_PLUGIN_INTERNALS__={unregisterListener(){}};
    window.isTauri=true;
    window.__TAURI_INTERNALS__={metadata:{currentWindow:{label:"main"}},transformCallback:()=>1,invoke:async(op,args)=>{
      if(op==="office_connect"){
        const receive=m=>args.events.onmessage(m);
        window.simulateReply=receive;
        window.disconnect=()=>receive({type:"closed"});
        if(++window.attempts<3)setTimeout(window.disconnect,100);
        else setTimeout(()=>{
          receive({...profile,type:"welcome",home:"a",token:"test",initialTable:true});
          receive({type:"snapshot",rooms:{a:"Izba"},peers:[{...profile,room:"a",presence:"online",radio:false}]});
          receive({type:"studio",data:{rev:1,byRoom:{a:{objects:[]}}}});
        },100);
        return;
      }
      if(op==="credential")return "test";
      if(op==="village_hosts")return [];
      if(op==="village_roster")return {rooms:[],title:profile.title};
      if(op==="get_language")return "ru";
      return {e:{current:null,cfg:{mode:"studio",every:[60,900,60],enabled:[false,true,false],duration:[60,60,60],start:540,end:1080,idle:30,idle_reset:120},used:[0,0,0],day:{}}};
    }};
  });
  await page.goto("http://127.0.0.1:15263");
  const enter=page.locator(".travel").first(),retry=page.locator(".signalCard .mainKey");
  await enter.click();
  await retry.click();
  await retry.waitFor();
  assert.equal(await page.evaluate(()=>attempts),2);
  await page.setViewportSize({width:340,height:460});
  assert(await page.locator("#prologue").evaluate(el=>el.scrollWidth===el.clientWidth));
  await page.locator(".signalBack").click();
  await page.setViewportSize({width:904,height:680});
  await enter.click();
  await page.waitForSelector(".web-layer");
  await page.evaluate(()=>{
    document.querySelector(".eveningLamp").click();
    for(let i=0;i<2;i++)simulateReply({type:"error",op:"studioSave",code:"sceneBall",msg:"PRIVATE_PAYLOAD"});
  });
  await page.waitForSelector('.eveningLamp[aria-pressed="true"]');
  const log=await page.evaluate(()=>localStorage.getItem("bipovo.faults.v1"));
  assert.equal(JSON.parse(log).find(row=>row.code==="sceneBall").count,2);
  assert(!log.includes("PRIVATE_PAYLOAD"));
  assert.equal(await page.getByText("PRIVATE_PAYLOAD").count(),0);
  assert.equal(await page.locator("dialog[open]").count(),0);
  await page.evaluate(()=>disconnect());
  await retry.waitFor();
  await retry.click({trial:true});
  await page.waitForFunction(()=>attempts===4);
  await page.waitForSelector(".signalCard",{state:"detached"});
  await page.waitForSelector(".web-layer");
  assert.deepEqual(errors,[]);
  console.log("Offline, retry, atlas, interrupted session and auto-reconnect OK");
} finally {
  await browser.close();
}
