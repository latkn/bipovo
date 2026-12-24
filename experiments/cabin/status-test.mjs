import { chromium } from "@playwright/test";
import {pathToFileURL} from "node:url";
import assert from "node:assert/strict";
const browser=await chromium.launch({channel:"msedge",args:["--mute-audio"]});
try{
 const p=await browser.newPage({viewport:{width:1040,height:760}});
 p.setDefaultTimeout(7500);
 await p.goto(pathToFileURL("release/preview/Bipovo-Village-Pixi.html").href+"#map");
 await p.waitForSelector("#town.pixi-town .pixi-map");
 await p.locator(".door").nth(1).click();
 await p.waitForSelector(".studio:not(.pixi-away) .web-layer");
 const moods=p.locator("#desks .seat .mood:visible");
 await moods.first().waitFor();
 const count=await moods.count();
 assert(count>=2);
 for(let i=0;i<count;i++){
   const mood=moods.nth(i);
   await mood.hover();
   const opaque=await mood.evaluate(async el=>{
     const end=performance.now()+260;
     do {
       const paper=getComputedStyle(el,"::before");
       if(!paper.backgroundColor.startsWith("rgb(")||paper.opacity!=="1"||
          getComputedStyle(el.querySelector("span")).fontSize==="0px")return false;
       for(let n=el;n;n=n.parentElement)if(getComputedStyle(n).opacity!=="1")return false;
       await new Promise(requestAnimationFrame);
     }while(performance.now()<end);
     return true;
   });
   assert(opaque,"Transparent or collapsed status "+i);
 }
 console.log(count,"opaque statuses");
 await p.screenshot({path:".tmp-status.png"});
}finally{await browser.close()}
