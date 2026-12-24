import {chromium} from "@playwright/test";
import {pathToFileURL} from "node:url";
import assert from "node:assert/strict";
const browser=await chromium.launch({channel:"msedge",args:["--mute-audio"]});
try{
 const p=await browser.newPage({viewport:{width:1040,height:760}});
 p.setDefaultTimeout(7500);
 await p.addInitScript(()=>{
   window.heard=[];
   const sources=new Set();
   const play=Audio.prototype.play;
   Audio.prototype.play=function(){
     if(this.src.startsWith("data:audio/mpeg"))this.addEventListener("playing",()=>{
       sources.add(this.src);
       heard.push([sources.size,this.playbackRate,this.volume]);
     },{once:true});
     return play.call(this);
   }
 });
 await p.goto(pathToFileURL("release/preview/Bipovo-Village-Pixi.html").href+"#map");
 await p.waitForSelector("#town.pixi-town .pixi-map");
 await p.locator(".door").nth(1).click();
 await p.waitForSelector(".studio:not(.pixi-away) .web-layer");
 if(!await p.locator(".eveningLamp").count()){
 await p.click(".chest");
 await p.locator('[data-act="toy:111"]').hover();
 const mat=await p.locator(".playmat").boundingBox();
 await p.mouse.down();
 await p.mouse.move(mat.x+mat.width*.5,mat.y+mat.height*.6,{steps:10});
 await p.mouse.up();
 }
 await p.waitForSelector(".eveningLamp");
 await p.waitForTimeout(500);
 await p.evaluate(()=>{heard.length=0});
 const cues=[".eveningLamp",".eveningLamp",".garlandSwitch",".garlandSwitch","printerFeed","discard","bonsai","read",
   "daily6","daily9","play4","windClock","pine","steam","photo","grow","jump","hide",".chest",".boardProp",".tape","bite"];
 for(const name of cues){
   await p.waitForTimeout(460);
   await p.evaluate(n=>n.startsWith(".")?document.querySelector(n).click():window.playCabinEffect(n),name);
 }
 await p.waitForTimeout(500);
 await p.evaluate(()=>window.playCabinEffect("bite"));
 await p.waitForTimeout(100);
 const played=await p.evaluate(()=>heard);
 console.log(played.length,"playbacks",played.at(-1)?.[0],"distinct clips");
 assert.equal(played.length,cues.length);
 assert.equal(played.at(-1)[0],20);
 assert(played.every(a=>a[2]<.15));
 await p.evaluate(()=>{localStorage.setItem("bipovo.sounds.v1",'{"toys":false}');document.querySelector(".garlandSwitch").click()});
 await p.waitForTimeout(450);
 assert.equal(await p.evaluate(()=>heard.length),cues.length);
 await p.evaluate(()=>{localStorage.removeItem("bipovo.sounds.v1");me.mode="focus";window.playCabinEffect("bite");document.querySelector(".eveningLamp").click()});
 await p.waitForTimeout(450);
 assert.equal(await p.evaluate(()=>heard.length),cues.length);
}finally{await browser.close()}
