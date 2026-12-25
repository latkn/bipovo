(()=>{
const restDemo=location.hash==="#rest";
window.addEventListener("hashchange",()=>{if(restDemo || location.hash==="#rest")location.reload()});
function showDemoVillage(){
  const slot=Math.floor(performance.now()/5000)%4;
  window.showRestVillage?.({data:{op:"restVillage",value:{title:"Сосновка",cabins:["Общая","Кухня","Игровая"].map((name,i)=>({name,occupied:i===slot}))}}});
}
// Local browser rehearsal only. No media capture, signaling or real peers.
window.addEventListener("hashchange",()=>{if(location.hash==="#radio")location.reload()});
if(location.hash==="#radio"){
  if(new URLSearchParams(location.search).has("guide"))localStorage.setItem("bipovo.firstTrip","yes");
  window.addEventListener("efir-open-atlas",()=>history.replaceState(null,"",location.pathname),true);
  const compact=document.createElement("style");
  compact.textContent="@media(max-width:740px){#cabin #desks{width:100vw!important;justify-content:center}#cabin #desks .seat{width:calc(24vw - 4px)!important;min-width:0}#cabin #desks .seat .machine{width:100%!important}}";
  // The desk DOM lists self first, followed by peers in roster order.
  // Override ID sorting only in this rehearsal, including after a redraw.
  compact.textContent+=`
    #desks .seat:has(.myDevice){order:-2!important}
    #desks .seat:nth-last-child(1 of .seat){order:-4!important}
    #desks .seat:nth-last-child(2 of .seat){order:-3!important}
    #desks .seat:nth-last-child(3 of .seat){order:-1!important}
  `;
  document.head.append(compact);
  const bot="demo-mira";
  let latest,render,reply=false,interval,timeout;
  const clear=()=>{
    clearInterval(interval);
    clearTimeout(timeout);
    reply=false;
  };
  const paint=()=>{
    if(!latest)return;
    const self=latest.peers.find(p=>p.id===latest.id);
    if(!self)return;
    const en=document.documentElement.lang==="en";
    const listeners=[
      [bot,en?"Mira · demo":"Мира · демо","#87e6bf"],
      ["demo-lev",en?"Lev":"Лев","#86cafa"],
      ["demo-aya",en?"Aya":"Ая","#f0a2ce"],
    ].map(([id,name,color])=>({
      id,name,presence:"online",room:self.room,radio:true,look:color+"|👋|retro",availability:"open"
    }));
    render({...latest,voice:true,peers:[...latest.peers,...listeners],speaking:reply?[bot,"demo-lev"]:[]});
  };
  function pulse(id){
    let i=0;
    const levels=[.06,.24,.45,.12,.02,.1,.56,.27,.11,.08,.04,.32,.5,.08];
    interval=setInterval(()=>{
      window.efirNotify("level",{id,value:levels[i%levels.length]});
      if(id===bot)window.efirNotify("level",{id:"demo-lev",value:levels[(i+5)%levels.length]});
      i++;
    },68);
  }
  function answer(){
    reply=true;
    paint();
    pulse(bot);
    timeout=setTimeout(()=>{clear();paint()},6000);
  }
  window.addEventListener("efir-studio",event=>{
    const op=event.detail.op;
    if(op==="ready" && window.efirUpdate!==renderDemo){
      render=window.efirUpdate;
      window.efirUpdate=renderDemo;
    }
    if(!latest || !["press","release"].includes(op))return;
    event.stopImmediatePropagation();
    const answering=reply;
    clear();
    if(op==="press"){
      if(answering)paint();
      pulse("__microphone");
    }else{
      timeout=setTimeout(answer,450);
    }
  },true);
  function renderDemo(data){
    const first=!latest;
    latest=data;
    paint();
    if(first)timeout=setTimeout(()=>{
      if(!document.hidden && document.querySelector("#town")?.hidden)answer();
    },1400);
  }
  window.addEventListener("pagehide",clear);
  document.addEventListener("visibilitychange",()=>{if(document.hidden){clear();if(latest)paint()}});
  const enter=new MutationObserver(()=>{
    const button=document.querySelector('[data-door="solo"],.gameStage .bareKey');
    if(button){enter.disconnect();button.click()}
    else if(document.querySelector("#ptt"))enter.disconnect();
  });
  enter.observe(document.documentElement,{childList:true,subtree:true});
}
window.isTauri=true;
localStorage.setItem("home-muted","yes");
window.__TAURI_EVENT_PLUGIN_INTERNALS__={unregisterListener(){}};
let cfg=JSON.parse(localStorage.demoConfig||"null")||{choose_breaks:true,mode:"quiet",stats:true,every:[600,2700,10800],enabled:[false,false,false],duration:[30,300,1200],start:540,end:1080,idle:30,idle_reset:120,theme:"dark"};
let tick,receive,snapshot,sc,office;
const time=()=>Math.floor(performance.now()/1000);
if(location.hash==="#radio"&&!localStorage.demoConfig){
  cfg.choose_breaks=false;
  cfg.mode="studio";
  cfg.enabled=[false,true,false];
  localStorage.demoConfig=JSON.stringify(cfg);

  localStorage.setItem("bipovo.defaultRhythm","work");
}
const demoSessions=location.hash==="#radio"?Math.max(0,Math.min(99,parseInt(new URLSearchParams(location.search).get("sessions"),10)||0)):0;
let meeting=false,pausedAt=0;
let began=time(),offset=Number(sessionStorage.demoSeconds||0);
const data=()=>({e:{meeting,current:restDemo?1:null,left:300-time()%300,cfg:restDemo?{...cfg,mode:"paused",duration:[30,300,1200]}:cfg,used:[0,cfg.enabled[1]?Math.min(cfg.every[1]-1,(meeting?pausedAt:time())-began):0,0],day:{active:offset+time()+demoSessions*cfg.every[1],done:demoSessions}}});
addEventListener("pagehide",()=>sessionStorage.demoSeconds=String(offset+time()));
setInterval(()=>{if(tick&&!document.hidden)tick({payload:data()})},1000);
const id=()=>crypto.randomUUID().replaceAll("-","");
window.__TAURI_INTERNALS__={metadata:{currentWindow:{label:restDemo?"rest-demo":"main"}},transformCallback:f=>f,invoke:async(op,args={})=>{
 if(restDemo&&op==="rest_ready"){showDemoVillage();setInterval(showDemoVillage,1000);return}
 if(restDemo&&op==="control"&&["resume","hold-rest","escape"].includes(args.op)){history.replaceState(null,"","/");location.reload()}
 if(op==="plugin:event|listen"){if(args.event==="tick")tick=args.handler;return 1}
 if(op==="get_language")return localStorage.getItem("bipovo.language")==="en"?"en":"ru";
 if(op==="set_language")return;
 if(op==="village_hosts")return JSON.parse(localStorage.demoHosts||"[]");
 if(op==="village_host"){
   const hosts=JSON.parse(localStorage.demoHosts||"[]");
   const host=hosts.find(h=>h.server===args.server);
   if(host)host.running=args.running;
   localStorage.demoHosts=JSON.stringify(hosts);
   return;
 }
 if(op==="village_roster"){
   const room=JSON.parse(localStorage["demo."+args.office]||"null");
   return room?{rooms:Object.keys(room.rooms).map(()=>[]),title:room.title}:null;
 }
 if(op==="check_update"){await new Promise(r=>setTimeout(r,450));return null}
 if(op==="credential")return "demo";
 if(op==="office_connect"){
   const auth=args.auth;
   office=auth.office||id();
   let room=JSON.parse(localStorage["demo."+office]||"null")||{title:auth.title||"В гостях",id:id(),name:auth.name||"Бип",rooms:{home:"Общая"},icons:{},where:"home",scene:{rev:1,byRoom:{home:{objects:[]}}}};
   receive=m=>args.events.onmessage(m);
   snapshot=()=>{localStorage["demo."+office]=JSON.stringify(room);receive({type:"snapshot",rooms:room.rooms,icons:room.icons,open:true,peers:[{id:room.id,name:room.name,room:room.where,presence:"online",role:"owner",radio:true}]})};
   sc=v=>{
     if(v.op==="invite")receive({type:"invite",code:id()});
     if(v.op==="add"){const k=id();room.rooms[k]=v.title;room.icons[k]=v.icon;snapshot()}
     if(v.op==="move"){room.where=v.room;snapshot()}
   };
   setTimeout(()=>{
     const server="efir-host://"+office+office;
     if(auth.op==="create")receive({type:"host",server});
     if(auth.op==="create"||args.server?.startsWith("efir-host://")){
       const hosts=JSON.parse(localStorage.demoHosts||"[]").filter(h=>h.server!==server);
       localStorage.demoHosts=JSON.stringify([...hosts,{server,running:true,title:room.title,guests:0}]);
     }
     receive({type:"welcome",id:room.id,title:room.title,office,home:"home",token:"local",initialTable:true});
     snapshot();receive({type:"studio",data:room.scene});
   },90);return;
 }
 if(op==="office_send"&&args.value){setTimeout(()=>sc?.(args.value),20);return}
 if(op==="control"&&args.op==="meeting"&&meeting!==!!args.value){
   if(args.value)pausedAt=time();else began=time();
   meeting=!!args.value;
 }
 if(op==="control"&&args.op==="config"){cfg=args.value;localStorage.demoConfig=JSON.stringify(cfg);began=time()}
 return data();
}};
})();
