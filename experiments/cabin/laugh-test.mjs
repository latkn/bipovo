import {chromium} from "@playwright/test";
import {pathToFileURL} from "node:url";
import assert from "node:assert/strict";
const browser=await chromium.launch({channel:"msedge",args:["--mute-audio"]});
try{
 const p=await browser.newPage({viewport:{width:1080,height:780}});
 p.setDefaultTimeout(7500);
 const errors=[];
 p.on("pageerror",e=>errors.push(e.message));
 await p.goto(pathToFileURL("release/preview/Bipovo-Desk.html").href);
 await p.waitForTimeout(800);
 await p.evaluate(()=>{
   const land=window.playLanding;
   window.wave=new Set();
   window.duplicates=0;
   window.playLanding=(f,from,effects)=>{
     land(f,from,effects);
     if(f.id!==1)return;
     if(f.chorus)wave.add(f.to);
     if(effects.filter(e=>e.id===1&&e.to===f.to).length>1)duplicates++;
     for(const pc of document.querySelectorAll("#desks svg.machine")){
       if(pc.getAnimations().filter(a=>a.id==="cabin-laugh").length>1)duplicates++;
     }
   };
 });
 await p.click(".playToggle");
 await p.locator(".playDock div button").first().click();
 await p.waitForFunction(()=>wave.size>=3);
 await p.waitForTimeout(190);
 await p.screenshot({path:".tmp-laugh.png",clip:{x:260,y:210,width:565,height:240}});
 assert.equal(await p.evaluate(()=>duplicates),0);
 await p.waitForSelector(".throwLayer",{state:"detached"});
 assert.deepEqual(errors,[]);
}finally{await browser.close()}
