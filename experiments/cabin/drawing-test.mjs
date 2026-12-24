import {chromium} from "@playwright/test";
import {pathToFileURL} from "node:url";
import assert from "node:assert/strict";
const browser=await chromium.launch({channel:"msedge",args:["--mute-audio"]});
try {
 const ctx=await browser.newContext({viewport:{width:980,height:740}});
 ctx.setDefaultTimeout(6000);
 const p=await ctx.newPage(), b=await ctx.newPage();
 for(const page of [p,b]){
   await page.goto(pathToFileURL("release/preview/Bipovo-Notes.html").href);
   await page.waitForSelector("#takePaper");
 }
 await p.bringToFront();
 await p.click("#takePaper");
 await p.click("#pinPencil");
 const pad=p.locator(".pinSketch canvas");
 const bitmap=c=>c.evaluate(el=>el.toDataURL());
 const {x,y,width:w,height:h}=await pad.boundingBox();
 assert.deepEqual(await pad.evaluate(c=>[c.width,c.height]),[128,64]);
 assert(w>330);
 const move=(u,v)=>p.mouse.move(x+w*u,y+h*v,{steps:6});
 await move(.2,.7);await p.mouse.down();
 await move(.5,.2);await move(.8,.7);await p.mouse.up();
 await p.click('[data-ink="2"]');
 await move(.35,.8);await p.mouse.down();await move(.65,.8);await p.mouse.up();
 const original=await bitmap(pad);
 await p.click('[data-ink="0"]');
 await move(.5,.2);await p.mouse.down();await p.mouse.up();
 assert.notEqual(await bitmap(pad),original);
 await p.click(".inkTools button:last-child");
 assert.equal(await bitmap(pad),original);
 await p.screenshot({path:".tmp-sketch.png"});
 await p.click("#submitPin");
 assert.equal(await bitmap(b.locator(".noteInk").last()),original);
 await p.locator(".sticky").last().locator("[data-edit]").click();
 await p.fill("#pinForm textarea","Домик");
 await p.click("#submitPin");
 await b.getByText("Домик",{exact:true}).waitFor();
 await b.reload();
 assert.equal(await bitmap(b.locator(".noteInk").last()),original);
 console.log("Drawing, erase, undo, two tabs, edit, reload OK");
} finally { await browser.close() }
