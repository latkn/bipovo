import {chromium} from "@playwright/test";
import {pathToFileURL} from "node:url";
import assert from "node:assert/strict";
const browser=await chromium.launch({channel:"msedge",args:["--mute-audio"]});
try{
  const p=await browser.newPage({viewport:{width:1040,height:800}});
  p.setDefaultTimeout(7500);
  const errors=[];
  p.on("pageerror",e=>errors.push(e.message));
  await p.goto(pathToFileURL("release/preview/Bipovo.html").href+"?post&test=1#music");
  const source=p.locator('[data-act="toy:1104"]');
  await source.waitFor();
  const ducks=p.locator('[data-prop="1104"]');
  const box=await p.locator(".playmat").boundingBox();
  for(const [item,x,right] of [[source,.38,true],[ducks,.55,false],[ducks,.65,true]]){
    await item.hover();
    await p.mouse.down();
    await p.mouse.move(box.x+box.width*x,box.y+box.height*.65,{steps:12});
    await p.evaluate(right=>{window.originalRandom=Math.random;Math.random=()=>right ? 0.2 : 0.8},right);
    await p.mouse.up();
    await p.evaluate(()=>{Math.random=window.originalRandom});
    await ducks.waitFor();
    assert.equal(await ducks.getAttribute("data-facing"),right?"right":"left");
    assert.equal(await ducks.locator("svg").first().evaluate(svg=>svg.style.scale.startsWith("-1")),right);
  }
  assert.equal(await p.locator('.machine path[d="M7 88h110v7H7z"]').count(),0);
  await ducks.click();
  const duck=p.locator(".parcelDeparture .waddler svg").first();
  await duck.waitFor();
  assert(await duck.evaluate(svg=>svg.style.scale.startsWith("-1")));
  assert.deepEqual(errors,[]);
  console.log("Duck placement, drag, departure and keyboard OK");
}finally{await browser.close()}
