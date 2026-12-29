import {chromium} from "@playwright/test";
import {checkSoloPrint, checkStudioRefresh} from "./studio-refresh.mjs";
import assert from "node:assert/strict";
const browser=await chromium.launch({channel:"msedge",args:["--mute-audio"]});
try{
for(const route of ["host","guest","solo"]){
 const p=await browser.newPage({viewport:{width:904,height:680}});
 p.setDefaultTimeout(7500);
 const errs=[];
 p.on("pageerror",e=>{errs.push(e.message);console.log(e.message)});
 await p.route("**/*",r=>{
   const url=new URL(r.request().url());
   if(url.hostname!=="127.0.0.1")return r.abort();
   return r.fulfill({path:"dist"+(url.pathname==="/"?"/index.html":url.pathname)});
 });
 await p.addInitScript(route=>{
   window.isTauri=true;
   localStorage.setItem("home-muted","yes");
   window.__TAURI_EVENT_PLUGIN_INTERNALS__={unregisterListener(){}};
   const host=route==="host";
   window.ops=[];
   window.cfg=JSON.parse(localStorage.testConfig||"null")||{choose_breaks:true,mode:"quiet",stats:true,every:[600,2700,10800],enabled:[false,false,false],duration:[30,300,1200],start:540,end:1080,idle:30,idle_reset:120};
   window.__TAURI_INTERNALS__={metadata:{currentWindow:{label:"main"}},transformCallback:()=>1,invoke:async(op,args)=>{
     if(op==="check_update")return window.previewUpdate??null;
     if(op==="get_language")return route==="guest"?"en":"ru";
     if(op==="village_hosts")return [];
     if(op==="credential")return "test";
     if(op==="office_connect"){
       const receive=window.receive=m=>args.events.onmessage(m);
       const id="c".repeat(32);
       setTimeout(()=>{
         if(host)receive({type:"host",server:"efir-host://"+"a".repeat(64)});
         receive({id,type:"welcome",title:"Test",office:"b".repeat(32),home:"a",token:"test",initialTable:true});
         receive({type:"snapshot",open:false,rooms:host?{a:"Home"}:{a:"Home",b:"Studio"},peers:[{id,name:"Mira",room:"a",presence:"online",role:host?"owner":"member",radio:true}]});
         receive({type:"studio",data:{rev:1,byRoom:{a:{objects:[]},b:{objects:[]}}}});
       },40);
       return;
     }
     if(op==="office_send"&&args.value){
       ops.push(args.value.op);
       if(args.value.op==="add")setTimeout(()=>receive({type:"snapshot",open:false,rooms:{a:"Home",b:args.value.title},peers:[{id:"c".repeat(32),name:"Mira",room:"a",presence:"online",role:"owner",radio:true}]}),100);
       if(args.value.op==="invite")setTimeout(()=>receive({type:"invite",code:"d".repeat(32)}),250);
     }
     if(op==="control"&&args.op==="config"){window.cfg=args.value;localStorage.testConfig=JSON.stringify(cfg)}
     return {e:{current:null,cfg,used:[0,0,0],day:{active:135,done:0}}};
   }};
 },route);
 await p.goto("http://127.0.0.1:15263");
 await p.waitForSelector(".helloFriend");
 const shot=async label=>p.screenshot({path:".tmp-intro-"+label+".png"});
 if(route==="host")await shot("start");
 await p.click(".helloFriend");
 await p.click(route==="guest"?".startButtons .mainKey":".startButtons .aquaKey");
 assert.equal(await p.evaluate(()=>cfg.enabled[1]),route==="guest");
 await p.waitForSelector(".firstRoad");
 if(route==="host"){
   await shot("paths");
   const cat=p.locator(".firstRoad road-cat");
   const box=await cat.boundingBox();
   await p.mouse.move(box.x+box.width*1.35,box.y+box.height*.65);
   await p.waitForFunction(()=>document.querySelector(".firstRoad road-cat canvas")?.style.transform==="scaleX(1)",null,{timeout:3000});
   await p.evaluate(()=>{
     window.catSounds=[];
     for(const kind of [AudioBufferSourceNode,OscillatorNode]){
       const start=kind.prototype.start;
       kind.prototype.start=function(...args){
         window.catSounds.push(this.buffer?.duration || this.context.state);
         return start.apply(this,args);
       };
     }
   });
   await p.click("#menuTune");
   await p.waitForTimeout(160);
   await p.evaluate(()=>{window.catSounds.length=0});
   await p.locator(".firstDoor").last().hover();
   await p.waitForTimeout(180);
   const spot=await cat.boundingBox();
   await p.mouse.click(spot.x+spot.width/2,spot.y+spot.height/2);
   await p.waitForSelector("road-cat[data-pet]");
   const petX=(await cat.boundingBox()).x;
   await p.waitForTimeout(430);
   await shot("purr");
   assert.equal((await cat.boundingBox()).x,petX);
   const sounds=await p.evaluate(()=>window.catSounds);
   assert(sounds.some(n=>n>1.5 && n<1.6),JSON.stringify(sounds));
   assert(sounds.includes("running"),JSON.stringify(sounds));
   await p.waitForSelector("road-cat[data-pet]",{state:"detached"});
   await p.waitForTimeout(270);
   assert.notEqual((await cat.boundingBox()).x,petX);
   assert.match(await p.locator(".firstDoor").first().evaluate(el=>getComputedStyle(el).cursor),/bip-hand/);
 }
 if(route==="solo"){
   await p.setViewportSize({width:370,height:590});
   await shot("small");
   await p.click("[data-door=solo]");
 }else{
   await p.click(hostButton(route));
   await p.locator(".questBody input").first().fill("Mira");
   await p.locator(".questBody input").nth(1).fill(route==="host"?"Test":"Download → https://latkn.github.io/bipovo/\nJoin by invite\nefir://"+"a".repeat(64)+"/#"+"b".repeat(32)+"/"+"d".repeat(32));
   await p.click("form .primary");
 }
 await p.waitForSelector("#bipGuide[open]");
 if(route==="host"){
   await p.waitForFunction(()=>document.querySelector("#guideLink")?.value.includes("bipovo://join/"));
   await shot("invite");
   assert.match(await p.inputValue("#guideLink"),/^Приглашаю тебя в Бипово![\s\S]*установи Бипово[\s\S]*«Меня пригласили»[\s\S]*bipovo:\/\/join\/#/);
   assert.match(await p.inputValue("#guideLink"),/https:\/\/latkn.github.io\/bipovo\//);
   await p.click("#guideNext");
 }else assert.equal(await p.locator("#guideLink").count(),0);
 assert.equal(await p.locator("#guideCompany").count(),0);
 if(route==="solo")await shot("solo");
 assert.equal(await p.evaluate(()=>me.color),"#87e6bf");
 assert(await p.locator("#guideNext").isHidden());
 await p.click("#practiceChest");
 await p.waitForSelector("#chestTray:not([hidden])");
 assert(await p.locator("#guideNext").isHidden());
 await p.click("#duckHandle");
 assert(await p.locator("#guideNext").isHidden());
 if(route==="solo")await shot("tray");
 if(route==="guest")await p.locator("#duckHandle").press("Enter");
 else await p.dragAndDrop("#duckHandle","#duckSpot");
 await p.waitForSelector("#duckSpot .practiceDuck");
 await p.click("#guideNext");
 assert.match(await p.innerText(".guideWords"),route==="guest"?/Hi everyone! How’s your day\?/:/Всем привет! Как день\?/);
 await p.locator("#guideTalkKey").click();
 assert.equal(await p.locator("#bipGuide .bar").count(),0);
 await p.locator("#guideTalkKey").hover();
 await p.mouse.down();
 assert(await p.locator("#guideTalkKey.practice").count());
 await p.waitForSelector("#bipGuide .bar",{state:"attached"});
 assert.equal(await p.locator("#bipGuide .bar").count(),7);
 if(route==="host")await shot("radio");
 await p.mouse.up();
 assert.equal(await p.evaluate(()=>ops.includes("rtp")),false);
 await p.click("#guideNext");
 const beforeMood=await p.evaluate(()=>[me.emoji,me.text,me.mode]);
 const mood="🎨";
 assert.equal(await p.locator('[data-mood="☕"]').count(),1);
 await p.click('[data-mood="'+mood+'"]');
 assert.deepEqual(await p.evaluate(()=>[me.emoji,me.text,me.mode]),beforeMood);
 await p.locator("#bipGuide .mood .pixel").waitFor();
 await shot("status-"+route);
 await p.locator("#bipGuide .mood").hover();
 assert(await p.locator("#bipGuide .mood").evaluate(el=>{
   const live=document.querySelector("#desks .mood");
   return live && getComputedStyle(el,"::before").backgroundColor===getComputedStyle(live,"::before").backgroundColor && parseFloat(getComputedStyle(el.firstChild).fontSize)>0;
 }));
 await shot("bubble-"+route);
 if(route==="host"){
   await p.click("#guideApplyMood");
   assert.deepEqual(await p.evaluate(()=>[me.emoji,me.pack,me.mode]),[mood,"retro",beforeMood[2]]);
 }
 await p.click("#guideNext");
 if(route==="host"){
   assert.match(await p.innerText("#guideStreet"),/Новая изба/);
   await shot("street");
 }
 await p.click("#guideNext");
 await p.waitForSelector("#town:not([hidden])");
 if(route!=="guest"){
   await p.evaluate(()=>{window.knocks=[];const sound=window.cabinKnock;window.cabinKnock=i=>{knocks.push(i);sound(i)}});
   assert.match(await p.locator(".door:visible").first().evaluate(el=>getComputedStyle(el).cursor),/bip-hand/);
   await p.click("#buildCabin",{timeout:3500});
   assert.match(await p.locator("#roomName").evaluate(el=>getComputedStyle(el).cursor),/bip-text/);
   await p.fill("#roomName","Кухня",{timeout:3000});
   await p.click("#create .primary");
   await p.waitForSelector("#builtCabin:not([hidden])",{timeout:4000});
   assert.match(await p.innerText("#enterTown"),/Кухня/);
   await p.waitForSelector('#town[data-building="logs"]',{timeout:2000});
   const roof=p.waitForSelector('#town[data-building="roof"]',{timeout:4500});
   await p.waitForTimeout(680);
   await shot("logs-"+route);
   await roof;
   await p.waitForSelector('#town:not([data-building])');
   assert.equal(await p.evaluate(()=>knocks.at(-1)),7);
   await shot("built-"+route);
 }else assert(await p.locator("#buildCabin").isHidden());
 if(route==="solo"){
   await p.click("#enterTown");
   await p.waitForFunction(()=>{
     const saved=JSON.parse(localStorage.getItem("bipovo.solo"));
     return saved?.rooms[saved.room]==="Кухня";
   },null,{timeout:4500});
 }else await p.keyboard.press("Escape");
 await p.waitForSelector("#timer");
 await p.hover("#timer");
 if(route==="guest")assert.equal(await p.locator("#bipTimeHint").count(),0);
 else {
   assert.match(await p.innerText("#bipTimeHint"),/вернуть перерывы/);
   assert.equal(await p.locator("#timer .restingClock").count(),1);
 }
 await shot("hint-"+route);
 console.log(route,await p.locator("#timer").getAttribute("aria-label"));
 if(route==="host"){
   await p.click("#timer");
   await p.click('[data-act="policy:normal"]');
   await p.waitForFunction(()=>cfg.enabled[1]===true);
   await p.click('[data-act="policy:quiet"]');
   await p.waitForFunction(()=>!cfg.enabled.some(Boolean));
   await p.keyboard.press("Escape");
   await p.evaluate(()=>run("settings"));
   await p.click('[data-act="appPrefs"]');
   await p.click('[data-act="checkUpdates"]');
   await p.waitForSelector(".update-card:modal");
   assert(await p.locator("#popup[open]").count());
   await p.click(".update-card button");
   await p.keyboard.press("Escape");
   await p.evaluate(()=>run("settings"));
   assert.match(await p.innerText('[data-act="aboutBip"]'),/О Бипово(?![а-яё])|About Bipovo/);
   await p.click('[data-act="aboutBip"]');
   assert.match(await p.locator("#heading").evaluate(el=>el.querySelector("svg")?.getAttribute("aria-label") || el.textContent),/^(О Бипово|About Bipovo)$/);
   await p.evaluate(()=>window.previewUpdate={preview:true,version:"0.9.99"});
   await p.click('[data-act="checkUpdates"]');
   await p.waitForSelector(".update-card:modal");
   assert.match(await p.innerText(".update-card"),/0\.9\.99/);
   assert.equal(await p.locator(".update-card button").count(),1);
   await p.click(".update-card button");
   await p.click('[data-act="guide"]');
   await p.waitForSelector("#bipGuide[open]");
   await p.click("#guideSkip");
   await checkStudioRefresh(p);
 }
 if(route==="solo")await checkSoloPrint(p);
 assert.deepEqual(errs,[]);
 await p.close();
}
}finally{await browser.close()}
function hostButton(route){return "[data-door="+route+"]"}
