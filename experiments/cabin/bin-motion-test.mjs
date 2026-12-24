import {chromium} from "@playwright/test";
import {pathToFileURL} from "node:url";
import assert from "node:assert/strict";
const browser=await chromium.launch({channel:"msedge",args:["--mute-audio"]});
try{
 const p=await browser.newPage({viewport:{width:980,height:740}});
 p.setDefaultTimeout(6000);
 await p.goto(pathToFileURL("release/preview/Bipovo-Village-Pixi.html").href+"#map");
 await p.waitForSelector("#town.pixi-town .pixi-map");
 await p.locator(".door").nth(1).click();
 await p.waitForSelector(".web-rendered");
 const bubble=await p.evaluate(()=>{
   const d=layout(me.room);
   d.objects=[202,205,208,211].map((id,i)=>({id,x:20+i*15,y:60}));
   d.slots=[];renderDecor();
   return Number(document.querySelector('[aria-label="Пустить пузыри"]')?.dataset.prop);
 });
 assert(Number.isInteger(bubble),"Missing bubbles");
 for(const id of [1,bubble]){
   await p.evaluate(id=>{
     layout(me.room).objects=[{id:113,x:50,y:60},{id,x:68,y:60}];
     renderDecor();
   },id);
   const item=p.locator('.placed[data-prop="'+id+'"]');
   await p.waitForSelector('.web-rendered[data-prop="'+id+'"]');
   if(!await p.locator('.placed[data-prop="113"]').count()){
     assert(!await p.evaluate(()=>layout(me.room).objects.some(o=>o.id===113)));
     const mat=await p.locator(".playmat").boundingBox();
     await item.hover();
     await p.mouse.down();
     await p.mouse.move(mat.x+mat.width*.36,mat.y+mat.height*.6,{steps:22});
     await p.waitForTimeout(140);
     await p.mouse.up();
     const rect=await item.boundingBox();
     assert(rect.x+rect.width/2<mat.x+mat.width*.46);
     continue;
   }
   const bin=p.locator('.placed[data-prop="113"]');
   const b=await bin.boundingBox(),x=b.x+b.width/2,y=b.y+b.height/2;
   await item.hover();
   await p.mouse.down();
   let error=0;
   for(const direction of [1,-1]){
     for(let i=84;i>=-84;i-=6){
       const target=x+i*direction;
       await p.mouse.move(target,y);
       const rect=await item.boundingBox();
       error=Math.max(error,Math.abs(rect.x+rect.width/2-target));
     }
   }
   await p.waitForTimeout(140);
   await p.mouse.up();
   console.log(id,"max offset",error);
   assert(error<2);
   await item.waitFor();
   assert(Math.abs((await bin.boundingBox()).x-b.x)<1);
 }
}finally{await browser.close()}
