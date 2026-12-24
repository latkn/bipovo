import {chromium} from "@playwright/test";
import {pathToFileURL} from "node:url";
import assert from "node:assert/strict";
const browser=await chromium.launch({channel:"msedge",args:["--mute-audio"]});
try{
 const ctx=await browser.newContext({viewport:{width:980,height:740}});
 const errors=[];
 const url=pathToFileURL("release/preview/Bipovo-Frog.html").href;
 const frog='.placed[data-prop="605"]';
 async function open(){
   const p=await ctx.newPage();
   p.setDefaultTimeout(9000);
   p.on("pageerror",e=>{errors.push(e.message);console.error(e.message)});
   await p.addInitScript(()=>{
     window.croaks=0;
     const play=HTMLMediaElement.prototype.play;
     HTMLMediaElement.prototype.play=function(){
       if(this.src.startsWith("data:audio/mpeg"))this.addEventListener("playing",()=>window.croaks++,{once:true});
       return play.call(this);
     };
   });
   await p.goto(url);
   await p.waitForSelector(".studio:not(.pixi-away) .web-layer");
   return p;
 }
 const a=await open(), b=await open();
 await b.click("#nextHouse");
 await b.waitForFunction(()=>me.room===2);
 await a.waitForSelector(frog);
 await a.screenshot({path:".tmp-frog.png"});
 await a.click(frog);
 await a.waitForSelector(".frogHop");
 await b.waitForSelector(".frogHop");
 await b.waitForSelector(frog);
 assert.equal(await a.locator(frog).count(),0);
 for(const p of [a,b]){
   console.log(await p.evaluate(()=>[me.room,croaks,document.hidden,me.mode,me.mute]));
   assert.equal(await p.evaluate(()=>croaks),1);
   assert.equal(await p.evaluate(()=>rooms.flatMap((_,i)=>layout(i).objects||[]).filter(o=>o.id===605).length),1);
 }
 await b.reload();
 await b.click("#nextHouse");
 await b.waitForSelector(frog);
 await b.emulateMedia({reducedMotion:"reduce"});
 await b.evaluate(()=>localStorage.setItem("bipovo.sounds.v1",JSON.stringify({toys:false})));
 await b.click(frog);
 assert.equal(await b.locator(".frogHop").count(),0);
 await a.waitForSelector(frog);
 assert.equal(await b.locator(frog).count(),0);
 assert.equal(await b.evaluate(()=>croaks),0);
 assert.deepEqual(errors,[]);
 console.log("frog round trip OK");
}finally{await browser.close()}
