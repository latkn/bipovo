import {chromium} from "@playwright/test";
import {pathToFileURL} from "node:url";
import assert from "node:assert/strict";
const browser=await chromium.launch({channel:"msedge",args:["--mute-audio"]});
try{
  const p=await browser.newPage({viewport:{width:1080,height:780}});
  const errors=[];
  p.on("pageerror",e=>errors.push(e.message));
  p.setDefaultTimeout(5000);
  await p.goto(pathToFileURL("release/preview/Bipovo-Desk.html").href);
  const ball=p.locator(".deskTray .football"),guide=p.locator(".kickAim b");
  const pull=async dx=>{
    const b=await ball.boundingBox(),x=b.x+b.width/2,y=b.y+b.height/2;
    await p.mouse.move(x,y);await p.mouse.down();
    await p.mouse.move(x+dx,y+70,{steps:5});
    await guide.waitFor();
    return guide.innerText();
  };
  await ball.waitFor();
  await p.waitForTimeout(600);
  // Push a resting ball with the donut, then shoot from the new spot.
  await ball.evaluate(el=>{
    const room=el.desk;
    room.objects=[{id:104,x:30,y:50}];
    const tray=el.parentElement.getBoundingClientRect();
    const mat=document.querySelector(".playmat").getBoundingClientRect();
    room.ballSpot={x:100*(mat.left-tray.left+mat.width*.5-21.5)/tray.width,
      y:100*(mat.top-tray.top+mat.height*.5-21.5)/tray.height};
    renderDecor();
  });
  const donut=p.locator('.placed[data-prop="104"]');
  await donut.waitFor();
  await p.waitForTimeout(500);
  const d=await donut.boundingBox(), before=await ball.boundingBox();
  await p.mouse.move(d.x+d.width/2,d.y+d.height/2);
  await p.mouse.down();
  await p.mouse.move(before.x+36,before.y+21,{steps:16});
  const pushed=await ball.boundingBox();
  assert(pushed.x>before.x+30,"ball moves during contact");
  await p.waitForTimeout(280);
  await p.mouse.up();
  await p.waitForTimeout(300);
  assert(Math.abs((await ball.boundingBox()).x-pushed.x)<2,"ball stays after release");
  console.log(await pull(-70));
  await p.keyboard.press("Escape");await p.mouse.up();
  assert.equal(await guide.count(),0);
  assert.equal(await ball.count(),1);
  const aim=await pull(-121);
  console.log(aim);
  assert(aim.includes("▶"));
  await p.screenshot({path:".tmp-kick.png",clip:{x:220,y:260,width:760,height:325}});
  await p.mouse.up();
  await p.waitForSelector("body > .football");
  assert.equal(await ball.count(),0);
  const frames=await p.locator("body > .football").evaluate(el=>el.getAnimations()[0].effect.getKeyframes().map(f=>new DOMMatrix(f.transform)).map(m=>[m.e,m.f]));
  assert(frames.length>10 && frames.at(-1)[0]>0 && frames.some(f=>f[1]<-15));
  await p.click("#nextHouse");await ball.waitFor();
  assert((await pull(105)).includes("◀"));
  await p.mouse.up();await p.waitForSelector("body > .football");
  assert.equal(await ball.count(),0);
  await p.waitForSelector("body > .football",{state:"detached"});
  await p.click("#prevHouse");await ball.waitFor();
  assert.deepEqual(errors,[]);
  console.log("kick and return OK");
}finally{await browser.close()}
