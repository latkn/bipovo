// Transport for the embedded office. Temporary pictures are never part of a scene.
let receiving=false,partyRevision=-1,partyOffice=null;
let photoHut=null, photoSession=0;
// Only start the reels after the shared party revision accepts this turn.
let reelRequest;
const reelArrivals=new Map();
window.reelAge=(id,turn)=>{
  const seen=reelArrivals.get(String(id));
  if(turn && seen?.at===turn.at && seen.player===turn.player)
    return performance.now()-seen.start;
};
window.reserveReelTurn=(id,turn,start)=>{
  if(model?.solo)return false;
  if(reelRequest||partyRevision<0)return true;
  const data=structuredClone(games());
  (data.reelTurns??={})[id]=turn;
  const request={id,turn,start,room:keys[me.room]};
  reelRequest=request;
  setTimeout(()=>{if(reelRequest===request)reelRequest=null},5000);
  bridge("party",{rev:partyRevision,data});
  return true;
};
function sendTableEvent(m){
  if(receiving||!model||model.solo||widgetOnly||m.kind==="toyPosition")return;
  if(m.kind==="photo"){
    const c=document.createElement("canvas");
    c.width=360;c.height=300;
    c.getContext("2d").putImageData(m.photo.pixels,0,0);
    m.photo={...m.photo,roomId:keys[m.photo.room],pixels:c.toDataURL("image/jpeg",.74)};
  }
  if((m.kind==="carry"||m.kind==="parcel")&&keys[m.to])m.destination=keys[m.to];
  bridge("toy",{data:m});
}
// Transient table motion. Only the normal drop commits a scene revision.
const motions = new Map();
window.hasTableMotion=()=>[...motions.keys()].some(el=>el.isConnected);
let lastMotion = -Infinity, holdMotion, trailingMotion;
function endMotion() {
  clearTimeout(trailingMotion);
  clearInterval(holdMotion);
  lastMotion = -Infinity;
}
for (const event of ["pointerup","pointercancel","lostpointercapture","blur"])
  window.addEventListener(event,endMotion,event!=="blur");
document.addEventListener("pointermove", e => {
  const g = dragging;
  if (!g?.moved || g.p !== e.pointerId || g.room !== me.room) return;
  previewMotion(g.tape ? 6 : g.item?.id, e);
});
function previewMotion(id, e) {
  if (model?.solo || widgetOnly || id == null) return;
  const now = performance.now();
  clearTimeout(trailingMotion);
  if (now - lastMotion < 65) {
    trailingMotion=setTimeout(()=>previewMotion(id,e),66-(now-lastMotion));
    return;
  }
  const box = document.querySelector(".playmat")?.getBoundingClientRect();
  // Match the visible item, including grab offset, collisions and edge limits.
  const rect=dragging?.el?.getBoundingClientRect();
  const point=rect?.width ? {x:rect.left+rect.width/2,y:rect.top+rect.height/2} : {x:e.clientX,y:e.clientY};
  const packet = BipovoCabin.motion(id, keys[me.room], lastVersion, point, box);
  if (!packet) return;
  // Reuse the sender's contact solution even when the recipient has a different viewport.
  const contact=dragging?.contact;
  if(contact){
    const pushed=[];
    for(const v of contact.items){
      if(v===contact.held)continue;
      const x=contact.outside?v.startX:v.x/contact.width;
      const y=contact.outside?v.startY:v.y/contact.height;
      if(Math.abs(x-v.startX)>.0005||Math.abs(y-v.startY)>.0005)v.displaced=true;
      if(v.displaced)pushed.push([v.id,Math.round(x*1000),Math.round(y*1000)]);
      if(pushed.length>=128)break;
    }
    if(pushed.length)packet.pushed=pushed;
  }
  lastMotion = now;
  emit("drag", packet);
  clearInterval(holdMotion);
  const target = e.target.closest(".placed,.tape,.instantPrint"), pointer = e.pointerId;
  holdMotion = setInterval(()=>{
    if (!target?.isConnected || !target.hasPointerCapture(pointer) ||
        packet.hut !== keys[me.room] || packet.rev !== lastVersion) return endMotion();
    emit("drag",packet);
  },450);
}
function stopMotion(el) {
  const state = motions.get(el);
  if (!state) return;
  clearTimeout(state.timer);
  cancelAnimationFrame(state.frame);
  el.style.translate=state.translate;
  motions.delete(el);
  el.dispatchEvent(new Event("table-motion", { bubbles: true }));
}
function showMotion(m) {
  if (!BipovoCabin.accepts(m, keys, me.room, lastVersion)) return;
  const mat = document.querySelector(".playmat");
  if (!mat) return;
  const area=mat.getBoundingClientRect();
  if(!area.width||!area.height)return;
  movePreview(mat,area,m);
  if(!Array.isArray(m.pushed))return;
  const seen=new Set([m.id]);
  for(const entry of m.pushed.slice(0,128)){
    if(!Array.isArray(entry)||entry.length!==3)continue;
    const [id,x,y]=entry;
    if(seen.has(id)||!(id==="football"||Number.isInteger(id)&&id>=0&&id<=1483&&id!==6))continue;
    if(![x,y].every(n=>Number.isInteger(n)&&n>=0&&n<=1000))continue;
    seen.add(id);
    movePreview(mat,area,{id,x:x/10,y:y/10});
  }
}
function movePreview(mat,area,m){
  const el = m.id==="football" ? document.querySelector(".deskTray .football:not([hidden]):not(.aiming)")
    : typeof m.id === "string"
    ? [...mat.querySelectorAll(".instantPrint")].find(node=>node.dataset.printId===m.id)
    : m.id===6 ? document.querySelector(".deskTray .tape")
    : Number.isInteger(m.id) ? mat.querySelector('.placed[data-prop="'+m.id+'"]') : null;
  if (!el || el===dragging?.el || el.matches(":active")) return;

  const scale = area.width / mat.offsetWidth;
  let state=motions.get(el);
  const now=performance.now();
  if(!state){
    const r=el.getBoundingClientRect();
    const depth=parseFloat(el.style.top)||0;
    state={rev:lastVersion,hut:keys[me.room],translate:el.style.translate, x:r.left+r.width/2, y:r.top+r.height/2,
      points:[{at:now,dx:0,dy:0,depth}],frame:0};
    motions.set(el,state);
  }
  clearTimeout(state.timer);
  state.timer=setTimeout(()=>stopMotion(el),1100);
  // One short interpolation buffer absorbs bursty delivery. Keep the last
  // segment running when another packet arrives instead of restarting it.
  const points=state.points;
  const point={at:now+90,dx:(area.left+area.width*m.x/100-state.x)/scale,
    dy:(area.top+area.height*m.y/100-state.y)/scale,depth:m.y};
  const last=points.at(-1);
  if(last.dx===point.dx&&last.dy===point.dy&&last.depth===point.depth)return;
  if(points.length>1&&point.at-points.at(-1).at<12)points.pop();
  if(points.length===1)points[0].at=now;
  points.push(point);
  if(state.frame)return;
  function step(){
    state.frame=0;
    if(!el.isConnected||document.hidden||document.documentElement.classList.contains("scene-paused")){
      stopMotion(el);return;
    }
    const time=matchMedia("(prefers-reduced-motion: reduce)").matches?Infinity:performance.now();
    while(points.length>1&&points[1].at<=time)points.shift();
    const [a,b]=points;
    const t=b?Math.max(0,(time-a.at)/(b.at-a.at)):0;
    const lerp=k=>b?a[k]+(b[k]-a[k])*t:a[k];
    el.style.translate=lerp("dx")+"px "+lerp("dy")+"px";
    el.dispatchEvent(new CustomEvent("table-motion",{bubbles:true,detail:{depth:lerp("depth")}}));
    if(b)state.frame=requestAnimationFrame(step);
  }
  state.frame=requestAnimationFrame(step);
}
document.addEventListener("pointerdown",e=>stopMotion(e.target.closest(".placed,.tape,.instantPrint")),true);
// The carry message precedes the authoritative scene. Do not move or save
// the item on the receiving client. Wait for its actual landing position.
const landings=new Map();
function queueLanding(m){
  if(me.room!==m.to||document.hidden||!gameMotion()||!$("town").hidden)return;
  const entry={hut:keys[m.to],power:m.power,saucer:m.saucer===true};
  landings.set(m.id,entry);
  setTimeout(()=>{if(landings.get(m.id)===entry)landings.delete(m.id)},3000);
}
function showLandings(){
  for(const [id,entry] of landings){
    if(keys[me.room]!==entry.hut||document.hidden||!$("town").hidden){
      landings.delete(id);
      continue;
    }
    const node=document.querySelector('.playmat .placed[data-prop="'+id+'"]');
    if(!node)continue;
    landings.delete(id);
    if(!gameMotion())continue;
    if(entry.saucer){
      const box=node.getBoundingClientRect();
      node.animate([
        {translate:(-box.right)+"px -110px"},
        {translate:"0 -65px",offset:.65},
        {translate:"0 0"}
      ],{duration:900,easing:"ease-out"});
    }else flyItem(id,entry.power,true);
  }
}
// The kicker alone resolves collisions and saves the final layout. Other
// clients animate the same launch and transient pushes without editing the desk.
window.publishRebound=(active,event)=>{
  if(!model || model.solo || widgetOnly || rooms.length!==1)return;
  if(event.shot){
    active.token=crypto.randomUUID();
    active.rev=lastVersion;
  }
  if(active.rev===lastVersion)emit("rebound",{rev:active.rev,token:active.token,...event});
};
function receiveRebound(m,sender){
  if(rooms.length!==1 || m.room!==me.room || m.rev!==lastVersion || ball?.room!==me.room ||
    !sender || sender===model.id || typeof m.token!=="string" || m.token.length>64 ||
    document.hidden || !$("town").hidden || !gameMotion())return;
  if(!flight){
    if(!Array.isArray(m.shot)||m.shot.length!==2||!m.shot[0]||
      !m.shot.every(v=>Number.isInteger(v)&&Math.abs(v)<=100)||
      !Array.isArray(m.limits)||m.limits.length!==5||
      !m.limits.every(v=>Number.isFinite(v)&&Math.abs(v)<=32768))return;
    const [left,right,top,min,max]=m.limits;
    if(left>=0||right<=0||top>=0||min<left||max>right||min>max)return;
    const el=document.querySelector(".deskTray .football:not([hidden]):not(.aiming)");
    if(!el||el.matches(":active"))return;
    animateBall(false,m.shot,true,{sender,token:m.token,rev:m.rev,limits:m.limits});
    return;
  }
  if(flight.sender!==sender||flight.token!==m.token||!Array.isArray(m.pushed))return;
  const mat=document.querySelector(".deskTray .playmat");
  if(!mat)return;
  const desk=layout(me.room);
  for(const entry of m.pushed.slice(0,128)){
    if(!Array.isArray(entry)||entry.length!==3)continue;
    const [id,x,y]=entry;
    if(!Number.isInteger(id)||![x,y].every(n=>Number.isInteger(n)&&n>=0&&n<=100000))continue;
    const i=desk.objects.findIndex(o=>o.id===id&&!o.pinnedPrint&&o.wireX==null);
    const node=mat.querySelector('.placed[data-object="'+i+'"]:not(.onRack)');
    if(!node||node===dragging?.el)continue;
    const style=getComputedStyle(node);
    const start={left:style.left,top:style.top};
    flight.effects.get(node)?.cancel();
    const animation=node.animate([start,{left:x/1000+"%",top:y/1000+"%"}],
      {duration:160,easing:"cubic-bezier(.15,.7,.25,1)",fill:"forwards"});
    flight.effects.set(node,animation);
    node.dispatchEvent(new Event("table-motion",{bubbles:true}));
  }
}
async function tableReceive(evt){
  if(!model||widgetOnly||!evt?.data)return;
  const room=keys.indexOf(evt.room);
  if(room<0)return;
  const m={...evt.data,room,from:room};
  if(m.day!==dayKey()||m.scope!==scope())return;
  if(m.kind==="rebound")return receiveRebound(m,evt.from);
  if(m.kind==="drag")return showMotion(m);
  if(m.kind==="carry"||m.kind==="parcel"){
    if(m.destination!=null)m.to=keys.indexOf(m.destination);
    if(!Number.isInteger(m.to)||!rooms[m.to])return;
  }
  const validPoint=p=>p&&[p.x,p.y].every(x=>Number.isFinite(x)&&x>=0&&x<=100);
  if(m.kind==="photo"){
    const p=m.photo, session=photoSession;
    if(!validPoint(p)||typeof p.id!=="string"||p.id.length>64||(p.roomId!=null?p.roomId!==evt.room:p.room!==room)||stamps.size>=60||stamps.has(p.id)||typeof p.pixels!=="string"||!p.pixels.startsWith("data:image/jpeg;base64,"))return;
    const img=new Image();img.src=p.pixels;
    try{await img.decode()}catch{return}
    if(img.width!==360||img.height!==300||m.day!==dayKey())return;
    if(session!==photoSession||keys[room]!==evt.room||m.day!==dayKey())return;
    p.room=room;
    const c=document.createElement("canvas");c.width=360;c.height=300;
    const ctx=c.getContext("2d");ctx.drawImage(img,0,0);
    p.pixels=ctx.getImageData(0,0,360,300);
  } else if(m.kind==="parcel"){
    if(!Number.isInteger(m.to)||!rooms[m.to])return;
    m.author=team.find(p=>p.id===evt.from)?.name||"Гость";
  } else if(m.kind==="carry"){
    if(m.hop)return receiveFrog(m,true);
    if(!Number.isSafeInteger(m.id)||m.id<0||m.id>1483)return;
    if(m.saucer){
      receiveSaucer(m,true);
      if(isDaily(m.id)&&dailyType(m.id)===7)queueLanding(m);
    }else if(Number.isFinite(m.power)&&m.power!==0&&Math.abs(m.power)<=1){
      if(me.room===room)flyItem(m.id,m.power,false);
      queueLanding(m);
    }
    if(m.id===6&&me.room===room)stopTrack();
    if(m.id===109&&Number.isInteger(m.to)&&rooms[m.to]){
      const a=alarms.get(roomKey(room));alarms.delete(roomKey(room));if(a)alarms.set(roomKey(m.to),a);
    }
    return;
  } else if(m.kind==="alarm"){
    if(m.a&&(!Number.isFinite(m.a.at)||typeof m.a.text!=="string"||m.a.text.length>200))return;
  } else if(m.kind==="movePhoto"){if(!validPoint(m))return}
  else if(!["duck","royal","knock","trash","trick","flight","daily","bite"].includes(m.kind))return;
  if(["daily","trick","flight"].includes(m.kind)&&!Number.isInteger(m.id))return;
  if(m.kind==="daily"&&(!Number.isInteger(m.result)||m.id<200||m.id>=584))return;
  if((m.kind==="movePhoto"||m.kind==="trash")&&stamps.get(m.id)?.room!==room)return;
  if(m.kind==="daily")m.player=evt.from;
  receiving=true;
  try{roomBus.onmessage({data:m})}finally{receiving=false}
}
window.tableEvent=tableReceive;
window.kickVillageBall=(rev,target,shot)=>{
  if(keys[target] && target!==me.room) bridge("kick",{rev,target:keys[target],shot});
};
// The studio uses list positions. Keep prints attached to the original hut ID.
window.remapPrints=(before,after)=>{
  for(const [id,p] of stamps){
    const next=after.indexOf(before[p.room]);
    if(next<0)stamps.delete(id);
    else p.room=next;
  }
  if($("popup")?.open&&$("printDialog"))close();
};
window.tableSync=data=>{
  const reset=partyOffice!==data.id;
  if(flight?.rev!=null&&(reset||flight.rev!==lastVersion))stopBall();
  for(const [el,state] of motions){
    if(reset||!el.isConnected||state.rev!==lastVersion||state.hut!==keys[me.room])stopMotion(el);
  }
  if(partyOffice!==data.id){
    landings.clear();
    reelRequest=null;reelArrivals.clear();partyOffice=data.id;partyRevision=-1;partyCache=null;ball=null;
    photoSession++;stamps.clear();alarms.clear();
  }
  const hut=keys[me.room];
  if(landings.size)requestAnimationFrame(showLandings);
  if(reset||photoHut!==hut){
    if(photoHut!==null&&$("popup")?.open&&$("printDialog"))close();
    photoHut=hut;
    drawPhotos();
  }
  const b=data.ball;
  syncFootball(b?{room:keys.indexOf(b.room),from:b.from==null?null:keys.indexOf(b.from),rev:b.rev,shot:b.shot}:data.solo&&keys.length===1?{room:0,from:null,rev:0}:null);
  const state=data.party;
  if(state&&(state.rev!==partyRevision)){
    partyRevision=state.rev;
    const val=state.data;
    if(!/[<>]/.test(JSON.stringify(val))&&val?.day===dayKey()&&val.rounds&&typeof val.rounds==="object"&&Object.entries(val.rounds).every(([id,g])=>isParty(+id)&&g&&(g.phase==="spent"||Number.isInteger(g.type)&&gameList[g.type]))){
      try{partyCache=structuredClone(val);lastPanel="";paintParty()}catch{partyCache=null;shown=null}
    }else partyCache=null;
    const turns=partyCache?.reelTurns??{};
    for(const id of reelArrivals.keys())if(!turns[id])reelArrivals.delete(id);
    for(const [id,turn] of Object.entries(turns)){
      if(!Number.isFinite(turn?.at))continue;
      const seen=reelArrivals.get(id);
      if(seen?.at!==turn.at||seen.player!==turn.player)
        reelArrivals.set(id,{at:turn.at,player:turn.player,start:performance.now()});
    }
    if(reelRequest){
      const {id,turn,start,room}=reelRequest;
      reelRequest=null;
      const accepted=partyCache?.reelTurns?.[id];
      if(room===keys[me.room]&&accepted?.at===turn.at&&accepted.player===turn.player)start();
    }
  }
};
