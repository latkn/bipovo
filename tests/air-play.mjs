import {chromium} from "@playwright/test";
import assert from "node:assert/strict";
import {pathToFileURL} from "node:url";
const b=await chromium.launch({channel:"msedge",args:["--mute-audio"]});
try{
 const p=await b.newPage({viewport:{width:1080,height:800}});
 const errors=[];
 p.on("pageerror",e=>{errors.push(e.message);console.error(e.message)});
 p.setDefaultTimeout(6000);p.setDefaultNavigationTimeout(30000);
 await p.goto(pathToFileURL("release/preview/Bipovo-reactions.html").href);
 await p.waitForTimeout(500);
 console.log(await p.evaluate(()=>[window.airIcons?.length,document.querySelectorAll(".seat").length,document.querySelectorAll(".waveComputer").length,document.querySelectorAll(".playDock").length]));
 await p.screenshot({path:".tmp-airplay.png"});
 const poses=await p.evaluate(()=>{
   const c=document.createElement("canvas"),ctx=c.getContext("2d");
   c.width=744;c.height=178;
   const f={id:15,audible:true},hits=[];
   for(const [i,t] of [0,158,218].entries()){
     ctx.setTransform(2,0,0,2,i*248,0);
     playImpact(f,t,null,(x,y,w,h,color)=>{ctx.fillStyle=color;ctx.fillRect(x,y,w,h)},ctx,{hit:id=>hits.push(id)});
   }
   return {hits,image:c.toDataURL()};
 });
 assert.deepEqual(poses.hits,[15]);
 (await import("node:fs")).writeFileSync(".tmp-clap-poses.png",Buffer.from(poses.image.split(",")[1],"base64"));
 await p.locator("#desks .waveComputer").first().click();
 assert.equal(await p.locator(".airMenu button").count(),17);
 await p.locator('.airMenu').screenshot({path:'.tmp-gifts.png'});
 await p.click('.airMenu [data-emote="21"]');
 await p.waitForSelector('.flyingHello');
 assert(await p.evaluate(()=>{
   const m=document.querySelector('.waveComputer .machine').getScreenCTM();
   const ctx=document.querySelector('.throwLayer').getContext('2d');
   const pixels=ctx.getImageData(m.e+38*m.a,m.f-33*m.d,48*m.a,95*m.d).data;
   let palm=0;
   for(let i=0;i<pixels.length;i+=4)if(pixels[i]===255&&pixels[i+1]===223&&pixels[i+2]===154)palm++;
   return palm>25;
 }));
 await p.locator("#desks .seat .machine").first().click({button:"right"});
 assert.equal(await p.locator(".airMenu button").count(),15);
 await p.locator('.airMenu').screenshot({path:'.tmp-mine.png'});
 await p.click('.airMenu [data-emote="15"]');
 for(const id of [27,25,31]){
   await p.locator("#desks .waveComputer").first().click();
   await p.click('.airMenu [data-emote="'+id+'"]');
   await p.waitForTimeout(id===31?1500:810);
   await p.screenshot({path:".tmp-impact"+id+".png",clip:{x:330,y:230,width:240,height:250}});
   await p.waitForTimeout(id===27?3200:1800);
 }
 const target=p.locator("#desks .seat").nth(2);
 await target.locator(".machine").click({button:"right"});
 await p.click('.airMenu [data-emote="28"]');
 const face=target.locator('svg.machine g[stroke="#acffda"]').first();
 await face.waitFor({state:"attached"});
 await p.waitForFunction(()=>Math.abs(document.querySelectorAll("#desks .seat")[2].querySelector(".machine").getScreenCTM().b)>.1);
 assert.equal(await face.evaluate(el=>el.style.display),"none");
 await face.waitFor({state:"visible"});
 await p.click('.playToggle');
 await p.screenshot({path:".tmp-airmenu.png"});
 await p.locator('.playDock div button').nth(2).click();
 await p.waitForSelector('.playWipe');
 const capture=async name=>p.screenshot({path:".tmp-chain-"+name+".png",clip:{x:150,y:195,width:260,height:270}});
 await p.waitForTimeout(540);
 await capture("wipe");
 await p.waitForTimeout(800);
 await capture("clean");
 const red=await p.evaluate(()=>{
   const m=document.querySelector('#desks .machine').getScreenCTM();
   const data=document.querySelector('.throwLayer').getContext('2d').getImageData(m.e+31*m.a,m.f+22*m.d,m.a*62,m.d*36).data;
   let total=0;
   for(let i=0;i<data.length;i+=4)if(data[i]>150&&data[i+1]<90&&data[i+2]<85)total++;
   return total;
 });
 assert(red<10);

 for(const [index,selector] of [[5,'.flyingHello'],[3,'.caughtSnow'],[4,'.playShield'],[1,'.playBit'],[0,'.throwLayer']]){
   await p.click('.playToggle');
   await p.locator('.playDock div button').nth(index).click();
   await p.waitForSelector(selector);
   if([1,3,4].includes(index)){
     await p.waitForTimeout(index===4?520:160);
     await capture(index);
   }
   if(index===4)await p.waitForSelector('.blockedProp');
   if(index===5){
     const hand=p.locator('#desks .seat').first().locator('.flyingHello');
     await hand.waitFor();
     assert.equal(await hand.innerText(),"");
     assert.match(await hand.getAttribute("aria-label"),/Лера/);
     assert.equal(await p.locator(".miniSender span").innerText(),"Лера");
   }
   if(index===3){await p.click(selector);assert.equal(await p.locator(selector).count(),0)}
   await p.waitForTimeout(1100);
 }
 await p.waitForTimeout(1500);
 await p.click('.playToggle');await p.locator('.playDock div button').nth(3).click();
 await p.waitForSelector('.caughtSnow');await p.waitForSelector('.caughtSnow',{state:'detached'});
 await p.click('.playToggle');await p.getByText('Снежная буря',{exact:true}).click();
 await p.waitForSelector('.playFrost');
 await p.waitForTimeout(510);await capture('frozen');
 await p.waitForSelector('.playWipe');
 await p.waitForTimeout(740);await capture('thaw');
 assert.equal(await p.locator('.caughtSnow').count(),0);
 await p.waitForSelector('.playFrost',{state:'detached'});
 await p.waitForSelector('.playWipe',{state:'detached'});
 assert.deepEqual(errors,[]);
}finally{await b.close()}
