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
   Object.assign(me,{mode:"open",mute:false,away:false});
   window.personalHits=[];window.personalSounds=[];
   const land=window.playLanding;
   window.playLanding=(f,from,all)=>{
     personalHits.push([f.id,f.personal,all.filter(e=>e.personal&&e.to===me).length]);
     return land(f,from,all);
   };
   for(const cls of [OscillatorNode,AudioBufferSourceNode]){
     const original=cls.prototype.start;
     cls.prototype.start=function(...args){
       personalSounds.push(this.buffer?.duration||0);
       return original.apply(this,args);
     };
   }
 });
 const pc=p.locator("#desks .seat.yourself svg.machine").first();
 const box=await pc.boundingBox();
 const ids=[34,16,17,18,19,20,10,6,2,4,0,33,1,15,3];
 for(const id of ids){
   await pc.click({button:"right"});
   const b=p.locator('.ownPlay [data-emote="'+id+'"]');
   await b.hover();
   assert.equal(await p.locator(".ownPlay small").count(),0);
   assert(await b.getAttribute("aria-label"));
   if(id===16)await p.locator(".ownPlay").screenshot({path:".tmp-self-menu.png"});
   await p.evaluate(()=>personalSounds.length=0);
   await b.click();
   await p.waitForTimeout(780);
   assert.deepEqual(await p.evaluate(()=>personalHits.at(-1)),[id,true,1]);
   const sounds=await p.evaluate(()=>personalSounds);
   assert(sounds.length,"sound "+id);
   if(id===16)assert(sounds.some(n=>n>.6&&n<.7));
   await p.screenshot({path:".tmp-self-"+id+".png",clip:{x:box.x-37,y:box.y-70,width:box.width+90,height:box.height+85}});
 }
 assert.deepEqual(errors,[]);
 console.log("15 personal reactions OK");
}finally{await browser.close()}
