import {chromium} from "@playwright/test";
import {pathToFileURL} from "node:url";
import assert from "node:assert/strict";
const browser=await chromium.launch({channel:"msedge",args:["--mute-audio"]});
try{
 const p=await browser.newPage({viewport:{width:1080,height:780}});
 p.setDefaultTimeout(5000);
 const errors=[];
 p.on("pageerror",e=>{errors.push(e.message);console.error(e.message)});
 await p.goto(pathToFileURL("release/preview/Bipovo-Desk.html").href);
 const toy=id=>p.locator('.placed[data-prop="'+id+'"]');
 await toy(602).waitFor();
 await p.waitForTimeout(1000);
 await p.screenshot({path:".tmp-desk-new.png"});
 const lights=p.locator(".garlandSwitch");
 await lights.click();
 await p.waitForSelector("#lights.unlit",{state:"attached"});
 await p.waitForTimeout(200);
 await p.screenshot({path:".tmp-desk-off.png"});
 await lights.click();
 await p.waitForSelector("#lights:not(.unlit)",{state:"attached"});
 // Force a slow replacement frame after a drop. The neighbouring prop
 // must never expose its unscaled DOM art over the Pixi frame.
 await p.evaluate(()=>{
   const decode=HTMLImageElement.prototype.decode;
   window.releaseCheck={frames:0,flashes:0,decodes:0};
   HTMLImageElement.prototype.decode=async function(){
     await decode.call(this);
     window.releaseCheck.decodes++;
     await new Promise(resolve=>setTimeout(resolve,200));
   };
   window.endCheck=()=>{HTMLImageElement.prototype.decode=decode};
 });
 const start=await toy(3).boundingBox();
 await p.mouse.move(start.x+start.width/2,start.y+start.height/2);
 await p.mouse.down();
 await p.mouse.move(start.x+start.width/2+34,start.y+start.height/2,{steps:8});
 await p.evaluate(()=>{
   const sample=()=>{
     const el=document.querySelector('.placed[data-prop="5"]');
     if(!el||getComputedStyle(el.firstElementChild).opacity!=="0")releaseCheck.flashes++;
     releaseCheck.frames++;
     if(!releaseCheck.done)requestAnimationFrame(sample);
   };
   requestAnimationFrame(sample);
 });
 await p.mouse.up();
 await p.waitForTimeout(550);
 const check=await p.evaluate(()=>{releaseCheck.done=true;endCheck();return releaseCheck});
 console.log("Drop frames",check);
 assert(check.frames>1 && check.decodes>0 && check.flashes===0);
 const ball=p.locator(".football");
 const b=await ball.boundingBox();
 await p.keyboard.down("Shift");
 await p.mouse.move(b.x+19,b.y+18);await p.mouse.down();
 await p.mouse.move(b.x-176,b.y+15,{steps:10});await p.mouse.up();await p.keyboard.up("Shift");
 assert((await ball.boundingBox()).x<b.x-110);
 for(const id of [3,5,4,104])await toy(id).click();
 assert.equal(await p.locator(".toyFx").count(),2);
 const ids=await p.evaluate(()=>[7,9].map(t=>layout(me.room).objects.find(o=>o.id>=200&&o.id<584&&window.deskType(o.id)===t).id));
 await p.evaluate(()=>{
   window.cues=[];
   document.addEventListener("table-effect",e=>cues.push(e.detail));
 });
 await toy(108).click();
 await toy(ids[1]).click();
 assert.deepEqual(await p.evaluate(()=>cues),["blossom","drum"]);
 assert.equal(await toy(ids[1]).evaluate(el=>el.classList.contains("playingToy")),false);
 assert.equal(await toy(1103).locator("svg.paperDart").count(),1);
 assert.equal(await p.locator(".dailyResult,.royalCall").count(),0);
 await toy(ids[0]).click();await p.waitForSelector(".saucerFlight");
 assert.equal(await p.locator(".saucerFlight svg").evaluate(svg=>[...svg.querySelectorAll("rect")].filter(r=>r.getAnimations().length).length),11);
 assert.equal(await p.locator(".saucerFlight > div").count(),0);
 await toy(ids[0]).waitFor({state:"detached"});
 await toy(101).click();await p.waitForSelector(".walker");
 await toy(602).click();await p.waitForSelector(".reelLever");
 await toy(602).waitFor({state:"detached"});
 await p.waitForSelector(".jackpotChain");
 assert.equal(await p.locator(".toyFx").count(),2);
 await p.evaluate(()=>{
   rooms.length=1;
   me.room=0;
   const desk=layout(0);
   desk.objects=[{id:101,x:40,y:72}];
   desk.slots=[];
   renderDecor();
 });
 await toy(101).click();
 await p.waitForSelector(".walker");
 await p.waitForSelector(".walker",{state:"detached"});
 await toy(101).waitFor();
 await p.click(".chest");
 assert.equal(await p.locator('[data-act="toy:600"]').count(),0);
 assert(await p.locator("#chestBox .toys").evaluate(el=>{el.replaceChildren();return el.offsetHeight>=52}));
 assert.deepEqual(errors,[]);
 console.log("Desk interactions OK");
}finally{await browser.close()}
