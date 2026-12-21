import {chromium} from "@playwright/test";
import {pathToFileURL} from "node:url";
import assert from "node:assert/strict";
const browser=await chromium.launch({channel:"msedge",args:["--mute-audio"]});
try{
const ctx=await browser.newContext({viewport:{width:904,height:680}});
const pages=await Promise.all([ctx.newPage(),ctx.newPage()]);
const errors=[];
await Promise.all(pages.map(async p=>{
  p.on("pageerror",e=>errors.push(e.message));p.setDefaultTimeout(3800);
  await p.goto(pathToFileURL("release/preview/Bipovo.html").href+"?toys#music");
  await p.waitForSelector('[data-prop="109"]');
}));
const [p,q]=pages;
await q.click('[data-prop="109"]');await q.waitForSelector("#reminderForm");
await p.locator('[data-prop="109"]').hover();await p.mouse.down();
await p.mouse.move(900,400,{steps:10});await p.waitForSelector("#carryDoor");await p.mouse.up();
await q.waitForSelector("#reminderForm",{state:"detached"});
assert.equal(await p.locator("#popup[open]").count(),0);
assert.deepEqual(errors,[]);console.log("Two tabs alarm OK");
}finally{await browser.close()}
