import {chromium} from "@playwright/test";
import {pathToFileURL} from "node:url";
import assert from "node:assert/strict";
const browser=await chromium.launch({channel:"msedge",args:["--mute-audio"]});
try{
 const p=await browser.newPage({viewport:{width:980,height:740}});
 const errors=[];
 p.on("pageerror",e=>{errors.push(e.message);console.error(e.message)});
 p.setDefaultTimeout(7500);
 await p.goto(pathToFileURL("release/preview/Bipovo-Village-Pixi.html").href+"#map");
 async function enter(){
   await p.locator(".door").nth(1).click();
   await p.waitForSelector(".studio:not(.pixi-away) .web-layer");
 }
 await enter();
 await p.evaluate(()=>{const d=layout(me.room);d.objects=[{id:602,x:50,y:68}];d.slots=[];renderDecor()});
 const machine=p.locator('.placed[data-prop="602"]');
 const chain=p.locator("#desks .jackpotChain");
 const roll=async n=>machine.evaluate((el,n)=>{
   const random=Math.random;
   try{Math.random=()=>n/125;el.click()}finally{Math.random=random}
 },n);
 await machine.waitFor();
 await p.waitForTimeout(300);
 await roll(6);
 await p.waitForSelector(".spinning");
 assert.equal(await machine.locator(".reel").count(),3);
 assert.equal(await machine.locator("svg").first().evaluate(s=>getComputedStyle(s).opacity),"1");
 await p.waitForSelector(".spinning",{state:"detached"});
 assert.equal(await machine.getAttribute("data-result"),"2 2 1");
 assert.equal(await chain.count(),0);
 await roll(124);
 await p.waitForTimeout(300);
 assert.equal(await machine.getAttribute("data-result"),"2 2 1");
 assert.equal(await p.locator(".spinning").count(),0);
 await p.evaluate(()=>{const now=Date.now;Date.now=()=>now()+31000});
 await roll(124);
 await p.waitForSelector('.spinning[data-result="7 7 7"]');
 await p.waitForTimeout(310);
 await p.screenshot({path:".tmp-reels.png"});
 await chain.first().waitFor();
 await p.waitForTimeout(570);
 await p.screenshot({path:".tmp-chain.png"});
 assert.equal(await chain.count(),1);

 await machine.waitFor({state:"detached"});
 await p.reload();await enter();
 await chain.first().waitFor();
 await p.emulateMedia({reducedMotion:"reduce"});
 assert.equal(await machine.count(),0);
 assert.equal(await p.locator(".spinning").count(),0);
 assert.equal(await chain.count(),1);
 await p.clock.setFixedTime(new Date(Date.now()+86400000));
 await p.evaluate(()=>window.dispatchEvent(new Event("focus")));
 await chain.first().waitFor({state:"detached"});
 await p.emulateMedia({reducedMotion:"no-preference"});
 await p.goto(pathToFileURL("release/preview/Bipovo-Jackpot.html").href);
 await machine.waitFor({timeout:15000});
 await machine.click();
 await p.waitForSelector('.spinning[data-result="7 7 7"]');
 await chain.first().waitFor();
 await p.waitForTimeout(600);
 await p.screenshot({path:".tmp-jackpot.png"});

 assert.deepEqual(errors,[]);
 console.log("reels and jackpot OK");
}finally{await browser.close()}
