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
  console.log(n,errors,await p.evaluate(()=>[me.room,document.querySelectorAll(".football").length]));await p.locator(".deskTray .football").click();
  await p.waitForTimeout(1950);
  assert.equal(await p.locator(".football").count(),1);
  assert.equal(await p.evaluate(()=>me.room),n?start:(start+1)%3);
}
assert.deepEqual(errors,[]);
console.log("Ball returned, edit on status only");
}finally{await browser.close()}
