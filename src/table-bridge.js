// Transport for the embedded office. Temporary pictures are never part of a scene.
let receiving=false,partyRevision=-1,partyOffice=null;
function sendTableEvent(m){
  if(receiving||!model||model.solo||widgetOnly||m.kind==="toyPosition")return;
  if(m.kind==="photo"){
    const c=document.createElement("canvas");
    c.width=360;c.height=300;
    c.getContext("2d").putImageData(m.photo.pixels,0,0);
    m.photo={...m.photo,pixels:c.toDataURL("image/jpeg",.74)};
  }
  bridge("toy",{data:m});
}
async function tableReceive(evt){
  if(!model||widgetOnly||!evt?.data)return;
  const room=keys.indexOf(evt.room);
  if(room<0)return;
  const m={...evt.data,room,from:room};
  if(m.day!==dayKey()||m.scope!==scope())return;
  const validPoint=p=>p&&[p.x,p.y].every(x=>Number.isFinite(x)&&x>=0&&x<=100);
  if(m.kind==="photo"){
    const p=m.photo;
    if(!validPoint(p)||typeof p.id!=="string"||p.id.length>64||p.room!==room||stamps.size>=60||stamps.has(p.id)||typeof p.pixels!=="string"||!p.pixels.startsWith("data:image/jpeg;base64,"))return;
    const img=new Image();img.src=p.pixels;
    try{await img.decode()}catch{return}
    if(img.width!==360||img.height!==300||m.day!==dayKey())return;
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
  receiving=true;
  try{roomBus.onmessage({data:m})}finally{receiving=false}
}
window.tableEvent=tableReceive;
window.kickVillageBall=rev=>{
  if(!team.some(p=>p.room!==me.room&&!p.offline)){notice("Пока все здесь. Пни, когда кто-нибудь уйдёт в другую избу");return}
  bridge("kick",{rev});
};
window.tableSync=data=>{
  if(partyOffice!==data.id){
    partyOffice=data.id;partyRevision=-1;partyCache=null;ball=null;
    stamps.clear();alarms.clear();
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
