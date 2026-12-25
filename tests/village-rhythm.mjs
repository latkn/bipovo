import {chromium} from "@playwright/test";
import assert from "node:assert/strict";
const browser=await chromium.launch({channel:"msedge",args:["--mute-audio"]});
const p=await browser.newPage({viewport:{width:950,height:720}});
p.on("pageerror",e=>console.log("error",e.message.slice(0,120)));
p.setDefaultTimeout(8500);
const faults=[];
p.on("pageerror",error=>faults.push(error.message));
await p.addInitScript({path:"tests/rhythm-demo.js"});
await p.route("**/*",route=>{
 const url=new URL(route.request().url());
 if(url.origin!=="http://127.0.0.1:15838")return route.abort();
 return route.fulfill({path:"dist"+(url.pathname==="/"?"/index.html":url.pathname)});
});
const click=s=>p.click(s),act=s=>click('[data-act="'+s+'"]'),esc=()=>p.keyboard.press("Escape"),shot=s=>p.screenshot({path:".tmp-intro-"+s+".png"});
async function create(title,first){
 await click(first?"[data-door=host]":'[aria-label="Создать деревню"]');
 await p.locator(".questBody input").first().fill("Бип");
 await p.locator(".questBody input").nth(1).fill(title);
 if(first){
   const fields=p.locator(".minutePair input");
   await fields.first().fill("30");
   await fields.last().fill("6");
   await click(".minuteDial:last-child button:last-child");
   assert.equal(await fields.last().inputValue(),"7");
   await p.setViewportSize({width:370,height:590});
   await shot("narrowDial");
   await p.setViewportSize({width:950,height:720});
   assert.equal(await p.locator(".villageRules details[open]").count(),0);
   assert.match(await p.innerText(".radioPromise"),/При входе микрофон выключен/);
   await click(".villageRules summary");await p.waitForSelector(".villageRules details[open]");
   await click(".villageRules summary");await shot("workIntervals");
 }else{await click(".personalChoice button:first-of-type");assert.equal(await p.locator(".minutePair").count(),0);await shot("choice")}
 await click("form .primary");
 await click(first?"#guideSkip":"#guideNext");
 await p.waitForSelector("#timer");
}
async function leave(){await click("#village");await click("#town .bareKey");await p.waitForSelector(".travel")}
try{
 await p.goto("http://127.0.0.1:15838/");
 await click(".startButtons .mainKey");
 await create("Работа",true);
 await p.waitForFunction(()=>JSON.parse(localStorage.demoConfig).every[1]===1800 && JSON.parse(localStorage.demoConfig).duration[1]===420);
 await act("settings");
 await shot("prefs");
 await act("appPrefs");
 await p.waitForSelector("#keyCapture");
 await act("checkUpdates");
 await p.waitForSelector(".update-card:modal");
 await p.getByText("Установлена последняя версия.").waitFor(); await shot("updates");await click(".update-card button");await act("checkUpdates");await click(".update-card button");await esc();
 for(const [op,selector] of [["atmosphere",".weatherSwitch"],["tones","#villageTones"],["myBip","#caseColor"],["sound","#receiveAway"]]){
 await act("settings");await act(op);await p.waitForSelector(selector);await esc();
 }
 await leave();
 for(const sel of [".villageKeys button:first-child",".villageKeys button:last-child","#prologue .bareKey"]){
   await p.hover(sel);
   assert(await p.locator(sel).evaluate(el=>getComputedStyle(el,"::after").backgroundImage!=="none" && getComputedStyle(el).textDecorationLine==="none"));
 }
 await shot("atlasKeys");
 for(const button of await p.locator(".villageKeys button").all())assert((await button.boundingBox()).height<=46);
 await create("Семья",false);
 await p.waitForSelector("body.chatTime");
 assert(await p.locator("#breakNow").isHidden());
 await leave();await p.locator(".travel b").filter({hasText:"Работа"}).click();
 await p.waitForSelector("#breakNow");await p.waitForFunction(()=>JSON.parse(localStorage.demoConfig).every[1]===1800 && JSON.parse(localStorage.demoConfig).duration[1]===420);await click("#timer");await act("policy:today");await esc();
 await p.waitForSelector("body.chatTime");
 await p.evaluate(()=>{for(const k of Object.keys(localStorage))if(k.endsWith(".off"))localStorage[k]="yesterday"});
 await p.reload();await p.waitForSelector("#breakNow");
 await leave();await p.locator(".travel b").filter({hasText:"Семья"}).click();
 await p.waitForSelector("body.chatTime #timer");await click("#timer");await shot("chat");assert.deepEqual(faults,[]);console.log("Village rhythm OK");
} catch(e){await shot("fail");console.log(e.message.slice(0,420));process.exitCode=1}finally{await browser.close()}