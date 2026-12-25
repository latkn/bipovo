import {chromium} from "@playwright/test";
import assert from "node:assert/strict";
const browser=await chromium.launch({channel:"msedge",args:["--mute-audio"]});
try {
  const page=await browser.newPage({viewport:{width:980,height:700},reducedMotion:"no-preference"});
  const errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  page.setDefaultTimeout(7500);
  await page.route("**/*",route=>{
    const url=new URL(route.request().url());
    if(url.hostname!=="127.0.0.1")return route.abort();
    return route.fulfill({path:"dist"+(url.pathname==="/"?"/index.html":url.pathname)});
  });
  await page.addInitScript({path:"tests/rhythm-demo.js"});
  await page.addInitScript(()=>localStorage.setItem("rejoin","solo"));
  await page.goto("http://127.0.0.1:15842/");
  const ball=page.locator(".deskTray .football");
  await ball.waitFor();
  await page.evaluate(()=>{
    const desk=layout(me.room);
    desk.ballSpot={x:60,y:60};
    desk.objects=[{id:1,x:35,y:60},{id:100,x:20,y:60},{id:107,x:70,y:0}];
    renderDecor();
  });
  const box=await ball.boundingBox();
  await page.mouse.move(box.x+18,box.y+20);
  await page.mouse.down();
  await page.mouse.move(box.x+166,box.y+20,{steps:5});
  await page.mouse.up();
  const xs=await page.locator("body > .football").evaluate(el=>{
    const left=parseFloat(el.style.left);
    return el.getAnimations()[0].effect.getKeyframes().map(f=>left+new DOMMatrix(f.transform).m41);
  });
  assert(Math.abs(Math.min(...xs))<.1);
  assert(xs.at(-1)>200);
  await ball.waitFor();
  await page.waitForFunction(()=>JSON.parse(localStorage.getItem("bipovo.solo"))?.scene?.byRoom?.home?.ballSpot);
  const state=()=>page.evaluate(()=>{const d=layout(me.room);return [d.ballSpot.x,...[1,100,107].map(id=>d.objects.find(o=>o.id===id).x)]});
  const after=await state();
  assert(after[0]!==60 && after[1]<35 && after[2]<20 && Math.abs(after[3]-70)<1e-6);
  await page.reload();
  await ball.waitFor();
  assert.deepEqual(await state(),after);
  assert.deepEqual(errors,[]);
  console.log("Wall rebound, two impacts, untouched item and reload OK");
} finally {await browser.close()}
