import {chromium} from "@playwright/test";
import {pathToFileURL} from "node:url";
import assert from "node:assert/strict";
const browser=await chromium.launch({channel:"msedge",args:["--mute-audio"]});
try{
const p=await browser.newPage({viewport:{width:1060,height:840}});
const errors=[];p.on("pageerror",e=>errors.push(e.message));
p.setDefaultTimeout(4500);
await p.goto(pathToFileURL("release/preview/Bipovo.html").href+"?ball#music");
await p.waitForTimeout(500);
await p.locator("#desks .myDevice").click();
assert.equal(await p.locator("#popup[open]").count(),0);
await p.locator("#desks .mood[data-act='person:0']").click();
assert.equal(await p.locator("#popup[open]").count(),1);
await p.keyboard.press("Escape");
const start=await p.evaluate(()=>me.room);
for(let n=0;n<2;n++){
  const room=await p.evaluate(()=>me.room);
  await p.locator(".deskTray .football").click();
  assert.equal(await p.locator("body > .football").evaluate(el=>getComputedStyle(el).opacity),"1");
  await p.waitForTimeout(1200);
  assert.equal(await p.evaluate(()=>me.room),room);
  assert.equal(await p.locator(".football").count(),0);
  await p.click(n?"#prevHouse":"#nextHouse");
  await p.locator(".deskTray .football").waitFor();
}
assert.equal(await p.evaluate(()=>me.room),start);
assert.deepEqual(errors,[]);
console.log("Ball returned, edit on status only");
}finally{await browser.close()}
