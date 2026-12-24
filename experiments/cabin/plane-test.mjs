import {chromium} from "@playwright/test";
import {pathToFileURL} from "node:url";
import assert from "node:assert/strict";
const browser=await chromium.launch({channel:"msedge",args:["--mute-audio"]});
try{
 const p=await browser.newPage({viewport:{width:980,height:740}});
 const errors=[];
 p.on("pageerror",e=>{errors.push(e.message);console.error(e.message)});
 p.setDefaultTimeout(11000);
 await p.goto(pathToFileURL("release/preview/Bipovo-Plane.html").href);
 const rest = p.locator('.placed[data-prop="1103"] > .paperDart');
 await rest.waitFor({state:"attached"});
 assert.deepEqual(await rest.evaluate(el=>[el.parentElement.offsetWidth,el.parentElement.offsetHeight]),[40,32]);
 await p.click('.placed[data-prop="1103"]');
 for(const stage of ["Departure","Visit"]){
   const plane=p.locator(".parcel"+stage+" .paperPlane");
   await plane.waitFor();
   const geometry=await plane.evaluate(el=>{
     const a=el.getAnimations()[0]; a.pause();
     const pt=t=>{
       a.currentTime=t;
       const b=el.getBoundingClientRect();
       return [b.x+b.width/2,b.y+b.height/2];
     };
     const axis=t=>{
       a.currentTime=t;
       const m=el.querySelector("svg").getScreenCTM();
       return Math.atan2(m.b,m.a);
     };
     const dots=[250,850,1500].map(t=>{
       const [x,y]=pt(t-10),[u,v]=pt(t+10);
       return Math.cos(Math.atan2(v-y,u-x)-axis(t));
     });
     a.play();
     return dots;
   });
   console.log(stage,geometry);
   assert(geometry.every(d=>d>.99));
 }
 const hole=p.locator(".crater");
 await hole.waitFor();
 await p.waitForTimeout(650);
 await p.screenshot({path:".tmp-hole.png"});
 const h=await hole.boundingBox(),x=h.x+h.width/2,y=h.y+h.height/2;
 await p.evaluate(()=>{
   window.falls=0;
   const play=window.playCabinEffect;
   window.playCabinEffect=k=>{if(k==="tumble")falls++;play(k)};
   window.soundsPlayed=0;
   const audio=Audio.prototype.play;
   Audio.prototype.play=function(){
     if(this.src.startsWith("data:audio/mpeg"))this.addEventListener("playing",()=>soundsPlayed++,{once:true});
     return audio.call(this);
   };
 });
 await p.click(".chest");
 const src=p.locator('[data-act="toy:106"]');
 await src.hover();await p.mouse.down();
 await p.mouse.move(x+110,y,{steps:10});await p.mouse.up();
 const camera=p.locator('.placed[data-prop="106"]');
 await camera.hover();await p.mouse.down();
 await p.mouse.move(x,y,{steps:10});await p.mouse.up();
 await p.waitForTimeout(450);
 assert.equal(await camera.count(),1);
 assert.equal(await p.evaluate(()=>falls),0);
 assert(!await p.evaluate(()=>layout(me.room).spent?.includes(106)));
 const before=await p.evaluate(()=>soundsPlayed);
 const duck=p.locator('.placed[data-prop="100"]');
 await duck.hover();await p.mouse.down();
 await p.mouse.move(x,y,{steps:10});
 assert.equal(await duck.count(),1);
 await p.mouse.move(x-100,y,{steps:5});await p.mouse.up();
 await p.waitForTimeout(200);
 assert.equal(await duck.count(),1);
 await duck.hover();await p.mouse.down();
 await p.mouse.move(x,y,{steps:10});await p.mouse.up();
 await duck.waitFor({state:"detached"});
 await p.waitForFunction(n=>soundsPlayed>n,before);
 assert.equal(await p.evaluate(()=>falls),1);
 await p.click(".chest");
 await p.waitForSelector("#chestBox .toys button");
 assert.equal(await p.locator('[data-act="toy:100"]').count(),0);
 const toy=p.locator('[data-act="toy:0"]');
 await toy.hover();await p.mouse.down();
 await p.mouse.move(x,y,{steps:12});await p.mouse.up();
 await p.waitForFunction(()=>layout(me.room).spent?.includes(0));
 assert.equal(await p.evaluate(()=>falls),2);
 await p.reload();await p.click("#nextHouse");
 await hole.waitFor();
 assert(await p.evaluate(()=>[0,100].every(id=>layout(me.room).spent?.includes(id))));
 await p.clock.setFixedTime(new Date(Date.now()+86400000));
 await p.evaluate(()=>window.dispatchEvent(new Event("focus")));
 await hole.waitFor({state:"detached"});
 await p.click(".chest");
 await p.waitForSelector('[data-act="toy:100"]');
 assert(!await p.evaluate(()=>layout(me.room).spent?.length));
 for(let i=0;i<3;i++){
   const ids=await p.locator('#chestBox [data-act^="toy:"]').evaluateAll(els=>els.map(el=>el.dataset.act));
   assert(ids.length>5);
   assert.equal(new Set(ids).size,ids.length);
   console.log("unique chest items",ids.length);
   await p.keyboard.press("Escape");
   if(i<2){await p.click("#nextHouse");await p.waitForTimeout(400);await p.click(".chest")}
 }
 assert.deepEqual(errors,[]);
 console.log("crater OK");
}finally{await browser.close()}
