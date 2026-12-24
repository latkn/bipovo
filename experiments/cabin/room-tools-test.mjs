import {chromium} from "@playwright/test";
import {pathToFileURL} from "node:url";
import assert from "node:assert/strict";
const browser=await chromium.launch({channel:"msedge",args:["--mute-audio"]});
try{
  const p=await browser.newPage({viewport:{width:980,height:740}});
  p.setDefaultTimeout(7500);
  const errors=[];
  p.on("pageerror",e=>errors.push(e.message));
  await p.goto(pathToFileURL("release/preview/Bipovo-Village-Pixi.html").href+"#map");
  await p.waitForSelector("#town.pixi-town .pixi-map");
  await p.locator(".door").nth(1).click();
  await p.waitForSelector(".web-rendered");
  const count=await p.evaluate(()=>rooms.length);
  for(let i=0;i<count;i++){
    await p.evaluate(()=>{layout(me.room).spent=[112,106,109,104]});
    await p.click(".chest");
    await p.waitForSelector("#chestBox .toys button");
    const ids=await p.locator('#chestBox [data-act^="toy:"]').evaluateAll(els=>els.map(el=>Number(el.dataset.act.slice(4))));
    assert.deepEqual(ids.slice(0,2),[112,106]);
    assert(!ids.includes(104));
    for(const id of [112,106,109,110,6]){
      const placed=await p.locator(id===6?".deskTray .tape":'.placed[data-prop="'+id+'"]').count();
      assert.equal(placed+ids.filter(n=>n===id).length,1,"tool "+id+" in room "+i);
    }
    await p.keyboard.press("Escape");
    if(i===0){
      await p.click(".chest");
      await p.click('[data-act="toy:112"]');
      await p.waitForSelector('.placed[data-prop="112"]');
    }
    const before=await p.evaluate(()=>me.room);
    await p.click("#nextHouse");
    await p.waitForFunction(old=>me.room!==old,before);
    await p.waitForTimeout(380);
  }
  await p.waitForSelector('.placed[data-prop="112"]');
  assert.deepEqual(errors,[]);
  console.log(count,"rooms, one copy per tool, independent placement and legacy recovery OK");
}finally{await browser.close()}
