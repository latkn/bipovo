import { chromium } from "@playwright/test";
import {pathToFileURL} from "node:url";
import fs from "node:fs";
import assert from "node:assert/strict";
const browser=await chromium.launch({channel:"msedge",args:["--mute-audio"]});
try{
 const p=await browser.newPage({viewport:{width:980,height:740}});
 const errors=[];
 p.on("pageerror",e=>errors.push(e.message));
 const html=fs.readFileSync("release/preview/Bipovo-reactions.html","utf8");
 const pause=html.lastIndexOf("<script>",html.indexOf('main.id = "cabin"'));
 assert(pause>0);
 let hold=true;
 await p.route("http://localhost:14642/**",async route=>{
   if(route.request().url().endsWith("/pause.js")){
     await new Promise(resolve=>setTimeout(resolve,480));
     return route.fulfill({contentType:"text/javascript",body:";"});
   }
   return route.fulfill({contentType:"text/html; charset=utf-8",body:hold?html.slice(0,pause)+'<script src="/pause.js"></script>'+html.slice(pause):html});
 });
 await p.addInitScript(()=>{
   window.stats={unfinished:0,ready:0,slow:[]};
   new PerformanceObserver(list=>{for(const t of list.getEntries())stats.slow.push([Math.round(t.startTime),Math.round(t.duration)])}).observe({type:"longtask"});
   requestAnimationFrame(function tick(t){
     const m=document.querySelector("main");
     if(m&&m.checkVisibility({opacityProperty:true,visibilityProperty:true})){
       if(m.id!=="cabin") stats.unfinished++;
       else if(!stats.ready)stats.ready=Math.round(t);
     }
     requestAnimationFrame(tick);
   });
 });
 await p.goto("http://localhost:14642/");
 await p.waitForFunction(()=>stats.ready);
 const partial=await p.evaluate(()=>stats);
 console.log("Slow startup",partial);
 hold=false;
 await p.reload();
 await p.waitForFunction(()=>stats.ready);
 await p.waitForTimeout(3600);
 console.log("Reload",await p.evaluate(()=>stats));
 assert.equal(partial.unfinished,0);
 assert.equal(await p.evaluate(()=>stats.unfinished),0);
 await p.goto(pathToFileURL("release/preview/Bipovo-reactions.html").href);
 await p.reload();
 await p.waitForFunction(()=>stats.ready);
 await p.locator("#desks .machine").first().click({button:"right"});
 await p.waitForSelector(".airMenu");
 await p.keyboard.press("Escape");
 await p.click(".playToggle");
 await p.getByText("Снежная буря",{exact:true}).click();
 await p.waitForSelector(".playFrost");
 await p.waitForSelector(".playWipe",{state:"visible"});
 await p.waitForSelector(".playWipe",{state:"detached"});
 const actual=await p.evaluate(()=>stats);
 console.log("File reload and snow",actual);
 assert.equal(actual.unfinished,0);
 assert.deepEqual(errors,[]);
}finally{await browser.close()}
