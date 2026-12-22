import {preview} from "vite";
import {chromium} from "@playwright/test";
import assert from "node:assert/strict";
const server=await preview({preview:{port:15276,host:"127.0.0.1",strictPort:true}});
const b=await chromium.launch({channel:"msedge",args:["--mute-audio"]});
try{
  for(const mode of ["ru","en","fallback","missing-script"]){
    const p=await b.newPage();
    const errors=[];
    p.on("pageerror",error=>errors.push(error.message));
    await p.addInitScript(mode=>{
      if(parent!==window)return;
      window.ready=[];
      window.isTauri=true;
      window.__TAURI_EVENT_PLUGIN_INTERNALS__={unregisterListener(){}};
      window.__TAURI_INTERNALS__={metadata:{currentWindow:{label:"rest-0"}},transformCallback:()=>1,invoke:async(op,args)=>{
        if(op==="get_language")return mode==="en"?"en":"ru";
        if(op==="control"&&args.op==="get")return {e:{cfg:{duration:[30,300,1200],every:[600,1500,7200],enabled:[false,true,false],mode:"studio",tips:true},used:[0,1500,0],current:1,left:242,day:{}}};
        if(op==="rest_ready"){
          const doc=document.querySelector("#popup[open] #restTime")?document:null;
          const el=doc?doc.querySelector("#popup[open] #restTime svg"):document.querySelector(".rest strong");
          window.ready.push({fallback:!doc,visible:!!el?.getBoundingClientRect().width&&getComputedStyle(el).visibility==="visible",cabin:!!doc?.querySelector("#cabin")?.getClientRects().length});
        }
        return 1;
      }};
    },mode);
    await p.route(/studio\/.*index\.html\?rest$/,async route=>{
      await new Promise(resolve=>setTimeout(resolve,300));
      if(mode==="fallback")return route.fulfill({contentType:"text/html",body:"<body></body>"});
      await route.continue();
    });
    if(mode==="missing-script")await p.route("**/studio/air.js",route=>route.abort());
    await p.goto("http://127.0.0.1:15276/");
    await p.waitForFunction(()=>window.ready.length>0,null,{timeout:7500});
    assert.deepEqual(await p.evaluate(()=>window.ready),[{fallback:mode==="fallback"||mode==="missing-script",visible:true,cabin:false}]);
    assert.deepEqual(errors,[]);
    console.log("Rest startup OK",mode);
    await p.close();
  }
}finally{await b.close();await server.close()}
