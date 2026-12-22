import { chromium } from "@playwright/test";
import {pathToFileURL} from "node:url";
import assert from "node:assert/strict";
const browser=await chromium.launch({channel:"msedge",args:["--mute-audio"]});
try{
 const p=await browser.newPage({viewport:{width:1080,height:800}});
 p.setDefaultTimeout(4500);
 p.on("pageerror",e=>console.log(e.message));
 await p.goto(pathToFileURL("release/preview/Bipovo-items.html").href);
 await p.waitForTimeout(800);
 console.log(await p.locator(".placed").evaluateAll(els=>els.map(el=>el.dataset.prop)));
 const pet=id=>p.locator('[data-prop="'+id+'"]');
 await pet(8).hover();
 await p.waitForTimeout(300);
 await p.screenshot({path:"release/preview/Bipovo-Chitos.png",clip:{x:120,y:255,width:820,height:345}});
 await pet(8).click({button:"right"});
 assert.equal(await p.locator("#toyName").count(),0);
 await pet(9).click({button:"right"});
 await p.fill("#toyName","Соня");
 await p.click("#keepToy");
 await p.click(".petRow");
 assert.equal(await p.inputValue("#toyName"),"Соня");
 await p.click("#removePet");await p.click("#confirmPet");
 assert.equal(await pet(9).count(),0);
 assert.equal(await pet(8).count(),1);
 await p.keyboard.press("Escape");
 await p.locator(".chest").first().click();await p.click(".addGift");await p.click("#newPet");await p.waitForSelector("#toyName");
}finally{await browser.close()}