// Transport for the embedded office. Temporary pictures are never part of a scene.
let receiving=false,partyRevision=-1,partyOffice=null;
let photoHut=null, photoSession=0;
function sendTableEvent(m){
  if(receiving||!model||model.solo||widgetOnly||m.kind==="toyPosition")return;
  if(m.kind==="photo"){
    const c=document.createElement("canvas");
    c.width=360;c.height=300;
    c.getContext("2d").putImageData(m.photo.pixels,0,0);
    m.photo={...m.photo,roomId:keys[m.photo.room],pixels:c.toDataURL("image/jpeg",.74)};
  }
  bridge("toy",{data:m});
}
// Transient table motion. Only the normal drop commits a scene revision.
const motions = new Map();
window.hasTableMotion=()=>[...motions.keys()].some(el=>el.isConnected);
let lastMotion = -Infinity, holdMotion;
function endMotion() {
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
  if (now - lastMotion < 65) return;
  const box = document.querySelector(".playmat")?.getBoundingClientRect();
  const packet = BipovoCabin.motion(id, keys[me.room], lastVersion, {x:e.clientX, y:e.clientY}, box);
  if (!packet) return;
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
  if(state.animation)state.animation.cancel();
  else el.style.translate=state.translate;
  motions.delete(el);
  el.dispatchEvent(new Event("table-motion", { bubbles: true }));
}
function showMotion(m) {
  if (!BipovoCabin.accepts(m, keys, me.room, lastVersion)) return;
  const mat = document.querySelector(".playmat");
  if (!mat) return;
  const el = typeof m.id === "string"
    ? [...mat.querySelectorAll(".instantPrint")].find(node=>node.dataset.printId===m.id)
    : m.id===6 ? document.querySelector(".deskTray .tape")
    : Number.isInteger(m.id) ? mat.querySelector('.placed[data-prop="'+m.id+'"]') : null;
  if (!el || el===dragging?.el || el.matches(":active")) return;
  const area = mat.getBoundingClientRect();
  if (!area.width || !area.height) return;
  const scale = area.width / mat.offsetWidth;
  const prev = getComputedStyle(el).translate;
  stopMotion(el);
  const r = el.getBoundingClientRect();
  const dx = (area.left + area.width*m.x/100 - r.left - r.width/2)/scale;
  const dy = (area.top + area.height*m.y/100 - r.top - r.height/2)/scale;
  if(el.classList.contains("web-rendered")){
    const translate=el.style.translate;
    el.style.translate=dx+"px "+dy+"px";
    motions.set(el,{translate,timer:setTimeout(()=>stopMotion(el),1100)});
    el.dispatchEvent(new CustomEvent("table-motion",{bubbles:true,detail:{depth:m.y}}));
    return;
  }
  const animation = el.animate([{translate:prev},{translate:dx+"px "+dy+"px"}],
    {duration:85,fill:"forwards"});
  motions.set(el,{animation,timer:setTimeout(()=>stopMotion(el),1100)});
  el.dispatchEvent(new Event("table-motion", { bubbles: true }));
}
document.addEventListener("pointerdown",e=>stopMotion(e.target.closest(".placed,.tape,.instantPrint")),true);
async function tableReceive(evt){
  if(!model||widgetOnly||!evt?.data)return;
  const room=keys.indexOf(evt.room);
  if(room<0)return;
  const m={...evt.data,room,from:room};
  if(m.day!==dayKey()||m.scope!==scope())return;
  if(m.kind==="drag")return showMotion(m);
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
  receiving=true;
  try{roomBus.onmessage({data:m})}finally{receiving=false}
}
window.tableEvent=tableReceive;
window.kickVillageBall=(rev,target)=>{
  if(keys[target] && target!==me.room) bridge("kick",{rev,target:keys[target]});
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
  if(partyOffice!==data.id){
    partyOffice=data.id;partyRevision=-1;partyCache=null;ball=null;
    photoSession++;stamps.clear();alarms.clear();
  }
  const hut=keys[me.room];
  if(reset||photoHut!==hut){
    if(photoHut!==null&&$("popup")?.open&&$("printDialog"))close();
    photoHut=hut;
    drawPhotos();
  }
  const b=data.ball;
  syncFootball(b?{room:keys.indexOf(b.room),from:b.from==null?null:keys.indexOf(b.from),rev:b.rev}:null);
  const state=data.party;
  if(state&&(state.rev!==partyRevision)){
    partyRevision=state.rev;
    const val=state.data;
    if(!/[<>]/.test(JSON.stringify(val))&&val?.day===dayKey()&&val.rounds&&typeof val.rounds==="object"&&Object.entries(val.rounds).every(([id,g])=>isParty(+id)&&g&&(g.phase==="spent"||Number.isInteger(g.type)&&gameList[g.type]))){
      try{partyCache=structuredClone(val);lastPanel="";paintParty()}catch{partyCache=null;shown=null}
    }else partyCache=null;
  }
};
