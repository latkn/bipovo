import { chromium } from "@playwright/test";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
const browser = await chromium.launch({channel:"msedge",args:["--mute-audio"]});
try {
  const p=await browser.newPage({viewport:{width:980,height:740}});
  const errors=[];
  p.on("pageerror",e=>errors.push(e.message));
  await p.goto(pathToFileURL("release/preview/Bipovo-Village-Pixi.html").href+"#map");
  await p.waitForSelector("#town.pixi-town .pixi-map");
  await p.locator(".door").nth(1).click();
  await p.waitForSelector(".studio:not(.pixi-away) .web-layer");
  for(const [width,row] of [[980,0],[680,2]]){
    await p.setViewportSize({width,height:740});
    await p.evaluate(row=>{
      const d=layout(me.room);
      d.objects=[100,108,111].map(id=>({id,x:60,y:65}));
      d.slots=[];
      d.slots[row*2]=100;
      d.slots[row*2+1]=108;
      renderDecor();
    },row);
    await p.waitForSelector(".eveningLamp");
    await p.waitForTimeout(300);
    await p.evaluate(row=>{
      const track=document.querySelector(".tableTrack");
      track.scrollLeft=row?track.scrollWidth:0;
    },row);
    await p.waitForTimeout(300);
    const center=async id=>{
      const b=await p.locator('.placed[data-prop="'+id+'"]').boundingBox();
      return b.x+b.width/2;
    };
    const x=await center(100),y=await center(108);
    const shelf=p.locator(".rackGuides i").nth(8+row);
    assert.equal(await shelf.isVisible(),false);
    const b=await shelf.boundingBox();
    const drag=async()=>{
      await p.locator(".eveningLamp").hover();
      await p.mouse.down();
      await p.mouse.move(b.x+b.width/2,b.y+b.height/2,{steps:10});
      await p.waitForTimeout(250);
    };
    await drag();
    assert.equal(await shelf.isVisible(),false);
    assert(await center(100)<x-1&&await center(108)>y+1,"both neighbours yield");
    await p.mouse.move(width/2,450);
    await p.waitForTimeout(250);
    assert(Math.abs(await center(100)-x)<1&&Math.abs(await center(108)-y)<1);
    await p.mouse.move(b.x+b.width/2,b.y+b.height/2);
    await p.mouse.up();
    await p.waitForTimeout(300);
    const ids=()=>p.evaluate(row=>[2*row,8+row,2*row+1].map(i=>layout(me.room).slots[i]),row);
    assert.deepEqual(await ids(),[100,111,108]);
    await p.evaluate(row=>{
      const r=document.querySelectorAll(".rackGuides i")[row*2].getBoundingClientRect();
      const e={clientX:r.left+3,clientY:r.top+r.height/2};
      if(racks.hover(e,104)!=null)throw Error("full shelf");
      const i=racks.hover(e,111);
      racks.put(111,i,racks.plan());racks.clear();renderDecor();
    },row);
    assert.deepEqual(await ids(),[111,100,108]);
    console.log("shelf OK",width,row);
  }
  assert.deepEqual(errors,[]);
} finally {await browser.close()}
