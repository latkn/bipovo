import {chromium} from "@playwright/test";
import {pathToFileURL} from "node:url";
import assert from "node:assert/strict";
const b=await chromium.launch({channel:"msedge",args:["--mute-audio"]});
try{
for(const size of ["normal","small","tiny"]){
const p=await b.newPage({viewport:{width:1080,height:840}});
p.setDefaultTimeout(2800);
p.on("pageerror",e=>console.log(e.message));
await p.addInitScript(()=>localStorage.setItem("efir.restMode","quiet"));
await p.goto(pathToFileURL("release/preview/Bipovo.html").href+"?widget="+size+"&paused#music");
await p.waitForTimeout(600);
for(const id of ["timer","mini"])await p.locator("#"+id).screenshot({path:"release/preview/"+id+size+".png"});
await p.locator(size==="small"?"#timer":".miniClock").click();
await p.waitForFunction(()=>document.querySelector("#timer").ariaLabel.endsWith("12:33"));
console.log(size,await p.evaluate(()=>[document.body.dataset.rest,document.querySelector("#timer").ariaLabel]));
assert.equal(await p.getAttribute("body","data-rest"),"quiet");
await p.click("#timer");
await p.click('[data-act="policy:paused"]');
await p.keyboard.press("Escape");
const frozen=await p.evaluate(()=>frozenAt-due);
await p.waitForTimeout(1100);
assert.equal(await p.evaluate(()=>frozenAt-due),frozen);
await p.click("#timer");
assert.equal(await p.getAttribute("body","data-rest"),"quiet");
assert.ok(Math.abs(await p.evaluate(()=>Date.now()-due)-frozen)<900);
await p.close();
}
}finally{await b.close()}
