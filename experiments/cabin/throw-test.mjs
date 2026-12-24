import {chromium} from "@playwright/test";
import {pathToFileURL} from "node:url";
import assert from "node:assert/strict";
const browser=await chromium.launch({channel:"msedge",args:["--mute-audio"]});
try{
 const ctx=await browser.newContext({viewport:{width:980,height:740}});
 const errors=[];
 async function open(){
   const p=await ctx.newPage();
   p.setDefaultTimeout(10000);
   p.on("pageerror",e=>{errors.push(e.message);console.error(e.message)});
   await p.goto(pathToFileURL("release/preview/Bipovo-Throw.html").href);
   await p.waitForSelector(".crater");
   await p.waitForSelector(".studio .web-layer");
   return p;
 }
 const a=await open(), b=await open();
 await b.click("#nextHouse");
 await b.waitForFunction(()=>me.room===2);
 const duck='.placed[data-prop="100"]';
 const point=async el=>{
   const r=await el.boundingBox();
   return [r.x+r.width/2,r.y+r.height/2];
 };
 async function drag(p,el,x,y,fast=false){
   const [startX,startY]=await point(p.locator(el));
   if(fast){
     // Fixed event times keep the gesture independent of GPU/CI latency.
     const cdp=await p.context().newCDPSession(p);
     const t=Date.now()/1000-.4;
     const send=(type,x,y,dt)=>cdp.send("Input.dispatchMouseEvent",{
       type,x,y,timestamp:t+dt,button:"left",buttons:type==="mouseReleased"?0:1,clickCount:1
     });
     await send("mousePressed",startX,startY,0);
     for(let i=1;i<=4;i++)await send("mouseMoved",startX+(x-startX)*i/4,startY+(y-startY)*i/4,.2+i*.018);
     await send("mouseReleased",x,y,.28);
     await cdp.detach();
   }else{
     await p.mouse.move(startX,startY);
     await p.mouse.down();
     await p.mouse.move(x,y,{steps:8});
     await p.waitForTimeout(150);
     await p.mouse.up();
   }
   await p.waitForTimeout(220);
 }
 const mat=await a.locator(".playmat").boundingBox();
 console.log(mat);
 const y=mat.y+10;
 await drag(a,duck,55,y);
 const left=await point(a.locator(duck));
 console.log("left",left);
 assert(left[0]<70);
 await drag(a,duck,930,y);
 const right=await point(a.locator(duck));
 console.log("right",right);
 assert(right[0]>910);
 await a.screenshot({path:".tmp-throw.png"});
 await drag(a,duck,250,y);
 await drag(a,duck,515,y,true);
 await b.waitForSelector(duck);
 assert.equal(await a.locator(duck).count(),0);
 await b.waitForTimeout(500);
 const [bx,by]=await point(b.locator(duck));
 console.log("landed",bx,by);
 await drag(b,duck,bx-195,by,true);
 await a.waitForSelector(duck);
 assert.equal(await b.locator(duck).count(),0);
 await a.waitForTimeout(500);
 const hole=await point(a.locator(".crater"));
 for(const el of [".tape",".boardProp"]){
   const initial=await point(a.locator(el));
   await drag(a,el,...hole);
   await a.waitForTimeout(420);
   assert.deepEqual(await point(a.locator(el)),initial);
 }
 await drag(a,duck,...hole);
 assert.equal(await a.locator(duck).count(),0);
 assert(await a.evaluate(()=>layout(me.room).spent.includes(100)));
 await a.click('.placed[data-prop="112"]');
 await a.evaluate(async()=>{
   const canvas=document.createElement("canvas");
   canvas.getContext("2d").fillRect(0,0,180,120);
   const file=new File([await new Promise(r=>canvas.toBlob(r))],"paper.png",{type:"image/png"});
   const dt=new DataTransfer();
   dt.items.add(file);
   const input=document.querySelector(".photoLab input");
   input.files=dt.files;
   input.dispatchEvent(new Event("change",{bubbles:true}));
 });
 await a.click(".photoLab .primary");
 await a.waitForSelector(".placed.printPhoto:not(.freshPrint)");
 await drag(a,".placed.printPhoto",...hole);
 await a.waitForSelector(".placed.printPhoto",{state:"detached"});
 assert.equal(await a.evaluate(()=>JSON.parse(localStorage["bipovo.throw.demo.v1"]).library.length),0);
 assert.deepEqual(errors,[]);
 console.log("throw and protected items OK");
}finally{await browser.close()}
