import {preview} from "vite";
import {chromium} from "@playwright/test";
import assert from "node:assert/strict";
import fs from "node:fs";
const server=await preview({preview:{port:15263,host:"127.0.0.1",strictPort:true}});
const b=await chromium.launch({channel:"msedge",args:["--mute-audio"]});
try{
  const p=await b.newPage({viewport:{width:904,height:680}});
  const errors=[];
  // Tauri authorizes inline styles per document. A scene's nonce cannot be reused in the shell.
  const policy=JSON.parse(fs.readFileSync("src-tauri/tauri.conf.json","utf8")).app.security.csp;
  await p.route("http://127.0.0.1:15263/",async route=>{
    const response=await route.fetch();
    const csp=policy.replace("style-src 'self' 'unsafe-inline'", "style-src 'self' 'nonce-Ymlwb3Zv'");
    await route.fulfill({response,headers:{...response.headers(),"Content-Security-Policy":csp},
      body:(await response.text()).replace("<style>",'<style nonce="Ymlwb3Zv">')});
  });
  p.on("console",msg=>{if(msg.type()==="error" && msg.text().includes("style-src"))errors.push(msg.text())});
  p.setDefaultTimeout(5000);
  p.on("pageerror", e=>errors.push(e.message));
  await p.addInitScript(()=>{
    if(parent!==window)return;
    const Original=window.AudioContext;
    window.tunes=[];
    window.AudioContext=class extends Original {
      constructor(...args){super(...args);window.tunes.push(this)}
    };
    const profiles=["efir-host://","efir://"].map((server,i)=>({server:server+"a".repeat(64),office:"b".repeat(32),id:"c".repeat(32),name:"Миша",title:["Рабочий бор","Семья"][i]}));
    if(!localStorage.profiles)localStorage.setItem("profiles",JSON.stringify(profiles));
    window.__TAURI_EVENT_PLUGIN_INTERNALS__={unregisterListener(){}};
    let running=false;
    window.isTauri=true;
    window.__TAURI_INTERNALS__={metadata:{currentWindow:{label:"main"}},transformCallback:()=>1,invoke:async(op,args)=>{
      if(op==="village_hosts")return [{...profiles[0],running,online:running,active:false,guests:0}];
      if(op==="village_host"){running=args.running;return}
      if(op==="village_edit" && args.action==="rename"){profiles[0].title=args.title;return}
      if(op==="village_roster" && args.server===profiles[0].server)return {rooms:[["Лера"]],title:profiles[0].title};
      if(op==="get_language")return localStorage.getItem("testLang")||"ru";
      if(op==="set_language"){localStorage.setItem("testLang",args.language);return;}
      if(op==="village_roster")return {rooms:[["Мама"],[],["Папа"]],title:"Семья"};
      return {e:{current:null,cfg:{mode:"studio",every:[60,900,60],enabled:[false,true,false],duration:[60,60,60],start:540,end:1080,idle:30,idle_reset:120},used:[0,0,0],day:{}}};
    }};
  });
  await p.goto("http://127.0.0.1:15263");
  await p.getByText("Мама · Папа").waitFor();
  for (const width of [904, 480, 1280]) {
    await p.setViewportSize({width,height:680});
    const cards = await p.locator(".travel").evaluateAll(rows => rows.map(row => {
      const art = row.querySelector(".hamlet").getBoundingClientRect();
      const title = row.querySelector("b").getBoundingClientRect();
      return {height:row.offsetHeight, width:art.width, overlaps:art.right>title.left};
    }));
    assert.equal(cards.length,2);
    for (const card of cards) {
      assert(card.height<140 && !card.overlaps,JSON.stringify({width,card}));
      assert(width<=500 ? card.width===0 : card.width>=90 && card.width<=165);
    }
  }
  await p.setViewportSize({width:340,height:460});
  const language = await p.locator(".change-language").boundingBox();
  const logo = await p.locator("#prologue h1 img").boundingBox();
  assert(logo.y >= language.y + language.height);
  await p.setViewportSize({width:904,height:680});
  await p.locator("#menuTune svg").waitFor();
  await p.getByRole("button",{name:"English",exact:true}).click();
  await p.locator('html[lang="en"] #prologue').waitFor();
  await p.getByText("Мама · Папа").waitFor();
  await p.screenshot({path:".tmp-en-atlas.png"});
  await p.getByText("Use on my own",{exact:true}).click();
  const english=p;
  await english.locator("#village").waitFor();
  const villageButton=await p.locator("#village").boundingBox();
  assert(villageButton.x>0 && villageButton.height<60,JSON.stringify(villageButton));
  assert.equal(await p.locator("iframe").count(),0);
  assert.equal(await p.locator("html").getAttribute("lang"),"en");
  await p.screenshot({path:".tmp-en-cabin.png"});
  async function editOnlyHut(panel) {
    await panel.locator(".signboard").waitFor({state:"hidden"});
    for(const action of ["settings","manage","roomEdit:0"]) {
      await panel.locator('[data-act="'+action+'"]').first().click();
    }
  }
  await editOnlyHut(english);
  await english.locator('.houseGallery button[aria-label="Marketing"]').waitFor();
  await p.keyboard.press("Escape");
  for (const [target, visible] of [[".myDevice",false],[".mood",true],[".myDevice",false]]) {
    await english.locator(".seat "+target).first().hover();
    const size = await english.locator(".seat .mood > span").first().evaluate(el=>parseFloat(getComputedStyle(el).fontSize));
    assert.equal(size>0,visible,"status caption on "+target);
  }
  await english.locator(".seat .mood").first().click();
  await english.locator("#message").waitFor();
  await p.screenshot({path:".tmp-en-status.png"});
  await p.keyboard.press("Escape");
  await p.evaluate(()=>window.dispatchEvent(new CustomEvent("efir-studio",{detail:{op:"desktop"}})));
  await p.locator(".systemPrefs select").selectOption("ru");
  await p.click(".systemPrefs .primary");
  await p.locator('html[lang="ru"] #village').waitFor();
  await p.evaluate(()=>localStorage.removeItem("rejoin"));
  await p.reload();
  await p.locator('html[lang="ru"] #prologue').waitFor();
  await p.getByText("Мама · Папа").waitFor();
  await p.locator("#menuTune").click();
  assert.equal(await p.evaluate(()=>localStorage.getItem("bipovo.tune")),"off");
  await p.locator("#menuTune").click();
  await p.waitForFunction(()=>window.tunes.at(-1)?.state==="running");
  assert(await p.locator("img.hamlet").evaluateAll(images=>images.length===2&&images.every(img=>img.naturalWidth>0)&&images[0].src!==images[1].src));
  const firstGrip=await p.locator(".handle").first().boundingBox(), secondGrip=await p.locator(".handle").last().boundingBox();
  await p.mouse.move(firstGrip.x+8,firstGrip.y+12);
  await p.mouse.down();
  await p.mouse.move(secondGrip.x+8,secondGrip.y+12,{steps:5});
  await p.mouse.up();
  await p.waitForFunction(()=>JSON.parse(localStorage.profiles)[0].title==="Семья");
  await p.reload();
  await p.locator(".travel b").first().filter({hasText:"Семья"}).waitFor();
  await p.locator(".handle").first().press("ArrowDown");
  await p.locator(".travel b").first().filter({hasText:"Рабочий бор"}).waitFor();
  await p.getByText("Мама · Папа").waitFor();
  await p.screenshot({path:".tmp-090atlas.png"});
  const pair=await p.evaluate(()=>localStorage.profiles);
  await p.evaluate(()=>{
    const pair=JSON.parse(localStorage.profiles);
    localStorage.profiles=JSON.stringify([...pair,...Array.from({length:18},(_,i)=>({...pair[1],id:String(i).padStart(32,"0"),title:"Гости "+i}))]);
  });
  await p.reload();
  await p.locator(".island").nth(19).waitFor({state:"attached"});
  await p.locator(".villageRows").hover();
  await p.mouse.wheel(0,800);
  await p.waitForFunction(()=>document.querySelector(".villageRows").scrollTop>0);
  assert(await p.evaluate(()=>prologue.scrollHeight<=prologue.clientHeight+1));
  await p.evaluate(pair=>localStorage.profiles=pair,pair);
  await p.reload();
  await p.getByText("Мама · Папа").waitFor();
  for(const [width,height] of [[640,460],[904,680]]){
    await p.setViewportSize({width,height});
    assert.ok(await p.evaluate(()=>prologue.scrollHeight<=prologue.clientHeight+1));
  }
  await p.locator(".vEdit").first().click();
  await p.getByText("Запустить без входа").click();
  await p.getByText("Онлайн · 1 — Лера",{exact:true}).waitFor();
  await p.locator(".vEdit").first().click();
  assert.equal(await p.locator(".atlasEdit input").inputValue(),"Рабочий бор");
  const heading=p.locator(".atlasEdit h2");
  assert(await heading.evaluate(el=>el.offsetHeight<=Math.ceil(parseFloat(getComputedStyle(el).lineHeight))));
  await p.fill(".atlasEdit input","Марквиз");
  await p.getByRole("button",{name:"Переименовать",exact:true}).click();
  await p.locator(".travel b").filter({hasText:"Марквиз"}).waitFor();
  await p.getByText("Онлайн · 1 — Лера",{exact:true}).waitFor();
  await p.locator(".vEdit").first().click();
  assert.equal(await heading.innerText(),"Марквиз");
  assert.equal(await p.locator(".atlasEdit input").inputValue(),"Марквиз");
  await p.locator(".atlasEdit").screenshot({path:".tmp-village-rename.png",animations:"disabled"});
  await p.getByText("Остановить сервер",{exact:true}).click();
  await p.getByText("Сервер остановлен").waitFor();
  await p.locator(".vEdit").first().click();
  await p.getByRole("button",{name:"Переименовать",exact:true}).waitFor();
  await p.fill(".atlasEdit input","Работа");
  await p.click(".atlasEdit .mainKey");
  await p.locator(".travel b").filter({hasText:"Работа"}).waitFor();
  await p.locator(".vEdit").first().click();
  await p.click(".atlasEdit .danger");
  await p.click(".atlasEdit .mainKey");
  await p.waitForFunction(()=>document.querySelectorAll(".travel").length===1);
  await p.getByText("Побыть одному").click();
  const frame=p;
  await frame.locator("#village").waitFor();
  await p.evaluate(()=>window.dispatchEvent(new CustomEvent("efir-studio",{detail:{op:"desktop"}})));
  await p.locator(".systemPrefs").waitFor();
  await p.click(".systemPrefs .primary");
  await p.locator(".systemPrefs").waitFor({state:"detached"});
  assert.equal(await p.locator("#menuTune").count(),0);
  await editOnlyHut(frame);
  const signs = frame.locator(".houseGallery button");
  assert.equal(await signs.count(),36);
  assert(await signs.evaluateAll(nodes => nodes.every(node => !node.textContent.trim() && !node.title && node.querySelector("svg") && node.hasAttribute("aria-label"))));
  await frame.locator('.houseGallery button[aria-label="Маркетинг"]').click();
  assert.equal(await frame.locator("#roomIcon").inputValue(),"📣");
  await frame.locator("#create .primary").click();
  await p.keyboard.press("Escape");
  await editOnlyHut(frame);
  assert.equal(await frame.locator("#roomIcon").inputValue(),"📣");
  assert.equal(await frame.locator("#create :is(.signTabs, .signArt, [data-pixel])").count(),0);
  await p.keyboard.press("Escape");
  const views=new Set();
  for(const n of [1,2,3,0,4]){
    await frame.locator(".skyEdit").click();
    await frame.locator("#skyList").selectOption(String(n));
    const bg=await frame.locator("#skySample").evaluate(el=>el.style.backgroundImage);
    assert(bg.includes("data:image/png"));
    views.add(bg);
    await frame.locator("#applySky").click();
    assert.equal(await frame.locator(".studio .view").evaluate(el=>el.style.backgroundImage),bg);
    await p.screenshot({path:".tmp-vista-"+n+".png"});
  }
  assert.equal(views.size,5);
  await frame.locator(".skyEdit").click();
  await frame.locator("#resetSky").click();
  // Check the audio itself, not just the music toggle.
  async function expectQuiet(){
    await p.locator("#menuTune").waitFor({state:"detached"});
    await p.waitForFunction(()=>window.mapContext.state==="closed");
    await p.evaluate(()=>document.dispatchEvent(new Event("visibilitychange")));
    assert(await p.evaluate(()=>window.mapContext===window.tunes.at(-1)));
  }
  async function openTown(){
    await frame.locator("#village").click();
    await p.locator("#menuTune").waitFor();
    await p.waitForFunction(()=>window.tunes.at(-1)?.state==="running");
    await p.evaluate(()=>window.mapContext=window.tunes.at(-1));
  }
  for(const action of ["enter","escape","door","hidden","reload"]){
    await openTown();
    if(action==="enter")await frame.locator("#enterTown").click();
    if(action==="escape")await frame.locator("#enterTown").press("Escape");
    if(action==="door")await frame.locator(".door:visible").first().click();
    if(action==="hidden")await frame.locator("#town").evaluate(el=>el.hidden=true);
    if(action==="hidden")await frame.locator("body > main").evaluate(el=>el.inert=false);
    if(action==="reload"){await p.reload();await p.locator("#village").waitFor();assert.equal(await p.locator("#menuTune").count(),0);continue}
    await frame.locator("#town").waitFor({state:"hidden"});
    await expectQuiet();
    console.log("Closed menu audio after",action);
  }
  await frame.locator("#village").click();
  await frame.locator('[data-roof] .houseGlyph path[fill="#ef5964"]').first().waitFor();
  await p.locator("#menuTune").waitFor();
  await p.evaluate(()=>window.mapContext=window.tunes.at(-1));
  await frame.getByText("Мои деревни",{exact:true}).first().click();
  await p.getByText("Мама · Папа").waitFor();
  await p.waitForFunction(()=>window.tunes.filter(t=>t.state==="running").length===1);
  assert.deepEqual(errors,[]);
  console.log("Desktop atlas and settings OK");
}finally{await b.close();server.httpServer.close()}
