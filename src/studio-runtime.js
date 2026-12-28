const widgetOnly = location.search === "?widget" || document.documentElement.dataset.studio==="widget",
  restOnly = location.search === "?rest" || document.documentElement.dataset.studio==="rest";
async function sendBadge(sheet, profile) {
  const n =
    sheet.order[
      [...badgeMap.keys()].indexOf(me.emoji.replaceAll("\uFE0F", ""))
    ];
  if (n == null) return;
  const img = new Image();
  img.src = sheet.url;
  await img.decode();
  if (lastProfile !== profile || model?.id !== profile.id) return;
  const c = document.createElement("canvas");
  c.width = c.height = 36;
  const w = img.width / sheet.cols,
    h = img.height / sheet.rows;
  c.getContext("2d").drawImage(
    img,
    (n % sheet.cols) * w,
    Math.floor(n / sheet.cols) * h,
    w,
    h,
    0,
    0,
    36,
    36,
  );
  bridge("badge", c.toDataURL());
}
function packStore() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open("efir-packs", 1);
    req.onupgradeneeded = () =>
      req.result.createObjectStore("packs", { keyPath: "id" });
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
async function loadPacks() {
  try {
    const db = await packStore();
    const rows = await new Promise((resolve, reject) => {
      const r = db.transaction("packs").objectStore("packs").getAll();
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => reject(r.error);
    });
    for (const { id, title, sheet, file } of rows) {
      sheet.url = URL.createObjectURL(file);
      imports.set(id, sheet);
      packNames.set(id, title);
    }
    db.close();
  } catch {
    notice("Не удалось открыть личные наборы");
  }
}
async function storePack(id, title, sheet, file) {
  try {
    const db = await packStore(),
      tx = db.transaction("packs", "readwrite");
    tx.objectStore("packs").put({ id, title, sheet, file });
    tx.onabort = () => notice("Не удалось сохранить набор");
    tx.oncomplete = () => transport.postMessage({ op: "packs" });
    db.close();
  } catch {
    notice("Не удалось сохранить набор");
  }
}
const transport = new BroadcastChannel("efir.widget.v5");
let alertAudio, previousOverrun;
let model,
  keys = [],
  lastVersion = -1,
  signature = "",
  lastProfile,
  waitingScene = false,
  prevTick = "",
  previousSpoken = "",
  fromShortcut = false;
function bridge(op, value) {
  if (widgetOnly) {
    transport.postMessage({ op, value });
    return;
  }
  parent.dispatchEvent(
    new CustomEvent("efir-studio", { detail: { op, value } }),
  );
}
function sendProfile({keepMuted=false}={}) {
  if (!model || widgetOnly) return;
  const profile = {
    mode: me.mode,
    text: me.text,
    emoji: me.emoji,
    pack: me.pack,
    color: me.color,
    receiveAway: !!me.receiveAway,
  };
  const raw = JSON.stringify(profile);
  const sameUser = !!lastProfile && lastProfile.id === model.id;
  if (sameUser && lastProfile.raw === raw) return;
  const unmute = !keepMuted && sameUser && !stopped(me);
  localStorage.setItem("efir.profile." + model.id, raw);
  lastProfile = { id: model.id, raw };
  bridge("profile", { ...profile, unmute });
  const sheet = imports.get(me.pack);
  if (sheet) sendBadge(sheet, lastProfile);
}
// Notes travel with the revisioned scene but stay out of exported furniture.
const boardDay = () => Math.floor(Date.now() / 86400000);
function currentPins(key) {
  const pins = model?.scene?.byRoom?.[key]?.stickies;
  return pins?.day === boardDay() ? pins : undefined;
}
window.sharedBoard = {
  key(i) {
    return keys[i];
  },
  read(i) {
    return structuredClone(currentPins(keys[i])?.notes || []);
  },
  write(i, notes) {
    if (!window.efirReady || widgetOnly || !keys[i]) return false;
    return sendScene(window.snapshot(), {
      key: keys[i],
      pins: { day: boardDay(), notes },
    });
  },
};
let prevBoardDay = boardDay();
if (!widgetOnly && !restOnly)
  setInterval(() => {
    if (prevBoardDay !== boardDay()) {
      prevBoardDay = boardDay();
      window.dispatchEvent(new Event("bipovo-board"));
      if (keys.some((k) => model?.scene?.byRoom?.[k]?.stickies))
        sendScene(window.snapshot());
    }
  }, 60000);
// Rust returns JSON object keys in sorted order. No need to tear down a
// live animation on acknowledgement of the exact layout we just sent.
function sameLayout(a,b) {
  if(a===b)return true;
  if(!a||!b||typeof a!=="object"||typeof b!=="object"||Array.isArray(a)!==Array.isArray(b))return false;
  // Empty shelf positions become explicit nulls after JSON transport.
  if(Array.isArray(a)){
    if(a.length!==b.length)return false;
    for(let i=0;i<a.length;i++)if(!sameLayout(a[i]??null,b[i]??null))return false;
    return true;
  }
  const keys=Object.keys(a).filter(k=>a[k]!==undefined);
  return keys.length===Object.keys(b).filter(k=>b[k]!==undefined).length &&
    keys.every(k=>Object.hasOwn(b,k)&&sameLayout(a[k],b[k]));
}
let pendingLayout, pendingLamp;
// Coalesce switches while a scene is in flight. Reapply just this field to
// the acknowledged scene so unrelated changes from colleagues survive.
window.queueLamp=on=>{
  if(!waitingScene)return false;
  pendingLamp={hut:keys[me.room],id:model.id,on};
  return true;
};
function sendScene(data, change, alreadyApplied=false) {
  if (widgetOnly || !window.efirReady || lastVersion<0) return;
  if (waitingScene) {
    window.bipFault?.("sceneBusy");
    return;
  }
  const scene = BipovoCabin.pack(model.title, keys, data, key =>
    change?.key === key ? change.pins : currentPins(key), model.supportsBallSpot !== false);
  if (new TextEncoder().encode(JSON.stringify(scene)).length > 840000) {
    window.efirNotify("sceneFailure","sceneSize");
    return;
  }
  // The host verifies lastVersion before resolving saved photo references.
  // Only a remote host resolves printRef. A solo save must be self-contained.
  if(!model.solo && Array.isArray(scene.library))scene.library=scene.library.map((item,index)=>{
    const saved=model.scene?.library?.[index];
    return item.printView && saved?.printView===item.printView &&
      saved.url===item.url && saved.title===item.title && saved.trick===item.trick
      ? {printRef:index} : item;
  });
  pendingLayout = alreadyApplied ? structuredClone([scene.byRoom,data.library]) : null;
  waitingScene = true;
  bridge("scene", change?.toyChange ? {rev:lastVersion,toyChange:change.toyChange} : { rev: lastVersion, data: scene });
  return true;
}
function profiles(p) {
  let [color, emoji, pack, away] = String(p.look || "").split("|");
  const newcomer = !p.look && !p.mood && !p.badge;
  if (newcomer) emoji = "👋";
  const mode = Object.hasOwn(modes, p.availability) ? p.availability : "open";
  if (!badgeMap.has((emoji || "").replaceAll("\uFE0F", ""))) emoji = "💬";
  return {
    id: p.id,
    dj: !!p.dj,
    room: keys.indexOf(p.room),
    name: p.name,
    mode,
    away: p.presence !== "online",
    breakDeadline: p.breakDeadline,
    onBreak: p.presence === "break",
    receiveAway: away === "1" && p.radio,
    color: /^#[0-9a-f]{6}$/i.test(color) ? color : "#a1d6ce",
    badgeImage: /^data:image\/png;base64,[A-Za-z0-9+/=]{1,9500}$/.test(
      p.badge || "",
    )
      ? p.badge
      : null,
    emoji,
    pack: ["cute", "retro", "pop"].includes(pack) ? pack : "retro",
    text: newcomer ? "Я тут новенький" : p.mood || "",
    mute: !p.radio,
    speaking: model.speaking.includes(p.id),
  };
}
window.toyOwner = index => {
  const name=model?.scene?.toyOwners?.[index];
  return typeof name==="string"?name.trim().slice(0,48):"";
};
function paintNudge(nudge) {
  const old = $("quietNudge");
  if (!nudge) return old?.remove();
  if (old?.dataset.nudgeId === nudge.id) return;
  old?.remove();
  const en = document.documentElement.lang === "en";
  const button = document.createElement("button");
  button.id = "quietNudge";
  button.dataset.nudgeId = nudge.id;
  const name = document.createElement("strong");
  name.textContent = nudge.name;
  button.append(name, en ? "is calling" : "зовёт");
  button.setAttribute("aria-label", nudge.name + (en ? " is calling · Dismiss" : " зовёт · Скрыть"));
  button.onclick = () => bridge("dismissNudge",nudge.id);
  document.body.append(button);
}
let lastVillageView;
function publishVillageView(data) {
  const occupied=new Set(data.peers.filter(p=>p.id!==data.id && !p.offline).map(p=>p.room));
  const value={title:data.title,cabins:Object.keys(data.rooms).map(id=>({
    name:data.rooms[id],icon:data.icons[id],occupied:occupied.has(id)
  }))};
  const signature=JSON.stringify(value);
  if(signature!==lastVillageView)transport.postMessage({op:"restVillage",value});
  lastVillageView=signature;
}
function updatePanel(data) {
  // The roster can arrive before studioGet. Never expose the sample table.
  if (!widgetOnly && !restOnly) {
    publishVillageView(data);
    if(data.scenePending){
      document.body.style.visibility="hidden";
      document.body.inert=true;
      document.documentElement.dataset.loadingTable="Загружаем избу…";
      lastVersion=-1;
      return;
    }
    delete document.documentElement.dataset.loadingTable;
    document.body.inert=false;
  }
  const transition = BipovoCabin.transition(keys, me.room, data);
  if (!transition) return;
  model = data;
  window.vistaProfile=data.id;
  document.body.classList.toggle("solo", !!data.solo);
  const {own, ids, changed, switchedHut} = transition;
  const first = !window.efirReady;
  // Keep the last good layout attached to its hut if a new scene fails validation.
  const priorLayouts = changed && !first && !widgetOnly && !restOnly
    ? new Map(keys.map((key,i)=>[key,layout(i)])) : null;
  const finishVisit = !first && !widgetOnly && !changed
    ? window.efirVisit?.(data, own, ids)
    : null;
  const refreshList = !widgetOnly && $("popup")?.open && $("content").querySelector(".roomList") &&
    (changed || ids.some((id,i)=>rooms[i]!==data.rooms[id] || symbols[i] !== (data.icons[id]||"")));
  const added = refreshList && ids.find(id=>!keys.includes(id));
  if(changed&&!widgetOnly)window.remapPrints?.(keys,ids);
  keys = ids;
  rooms.splice(0, rooms.length, ...keys.map((k) => data.rooms[k]));
  symbols.splice(0, symbols.length, ...keys.map((k) => data.icons[k] || ""));
  if(!widgetOnly && !restOnly) window.refreshCabinMap?.(changed);
  if(refreshList){
    manage();
    if(added){
      const row=$("content").querySelector('[data-act="roomEdit:'+ids.indexOf(added)+'"]');
      row?.scrollIntoView({block:"nearest"});
      row?.classList.add("freshHut");
    }
  }
  if (first) {
    try {
      const p = JSON.parse(localStorage.getItem("efir.profile." + model.id));
      if (p) Object.assign(me, p);
      if (me.mode !== "dnd") me.mode = "open";
    } catch {}
    light="dark";tone="pine";retroUI=true;theme();
    volume = Math.max(1, Math.min(200,Number(localStorage.getItem("studio.volume")) || 75));
    roomKey = data.key || defaultKey;
    bridge("volume", volume);bridge("output",localStorage.getItem("bipovo.output")||"");
  }
  Object.assign(me, {
    id: own.id,
    name: own.name,
    room: keys.indexOf(own.room),
    away: own.presence !== "online",
    onBreak: own.presence === "break",
    mute: !data.voice && !stopped(me),
  });
  if (widgetOnly) Object.assign(me, data.self);
  team.splice(
    1,
    team.length - 1,
    ...data.peers.filter((p) => p.id !== own.id).map(profiles),
  );
  window.dj = data.peers.find((p) => p.room === own.room && p.dj);
  const rev = data.scene?.rev || 0;
  const sceneChanged = changed || rev !== lastVersion;
  window.setVillageTitle(data.title);
  if (sceneChanged) {
    waitingScene = false;
    const state = BipovoCabin.unpack(data, keys);
    try {
      const echoed = !changed && !first && pendingLayout && rev===lastVersion+1 &&
        sameLayout(pendingLayout,[data.scene?.byRoom,data.scene?.library]);
      pendingLayout=null;
      // The editor mutates objects in place. Retain the last accepted snapshot for recovery.
      if(!echoed)restore(validateOffice(structuredClone(state)));
      lastVersion=rev;
      const queued=pendingLamp;
      pendingLamp=null;
      if(queued && queued.id===data.id && queued.hut===keys[me.room]){
        const lamp=layout(me.room).objects.find(o=>o.id===111);
        const saved=data.scene?.byRoom?.[queued.hut]?.objects?.find(o=>o.id===111);
        if(lamp && (saved?.magic!==false)!==queued.on){
          lamp.magic=queued.on;
          renderDecor();
          sendScene(snapshot(),undefined,true);
        }
      }
      window.dispatchEvent(new Event("bipovo-board"));
    } catch {
      lastVersion=-1;
      window.bipFault?.("sceneLoad");
      if(priorLayouts)window.remapFurniture(keys.map(key=>priorLayouts.get(key)));
    }
  }
  window.efirReady = true;
  if (first) sendProfile();
  if (!widgetOnly) window.tableSync?.(data);
  const stamp = JSON.stringify([
    data.speaking,
    data.peers.map((p) => p.dj),
    team,
    data.voice,
    data.rooms,
    data.icons,
    window.dj?.id,
    data.transmitting,
    rev,
  ]);
  if (switchedHut || sceneChanged || signature !== stamp) {
    signature = stamp;
    if (!tx || switchedHut || sceneChanged) draw();
    else people();
    musicSync();
    if(!widgetOnly)window.refreshBoardThumb?.();
  }
  if (!widgetOnly)
    transport.postMessage({
      op: "paint",
      value: { ...data, scene: null, invite: "", self: { ...me } },
    });
  if (widgetOnly) {
    paintNudge(data.nudge);
    $("mini").hidden = false;
    sizeMode = localStorage.getItem("efir.widgetSize") || "normal";
    const talk = data.peers.find((p) => data.speaking.includes(p.id));
    miniEvent = talk
      ? { kind: "voice", name: talk.name, id: talk.id }
      : miniEvent?.kind === "wave"
        ? miniEvent
        : null;
    if (!gesture) {
      tx = !!data.transmitting;
      renderMini();
    }
  }
  if (data.transmitting && !tx && !widgetOnly) {
    fromShortcut = true;
    tx = true;
    channel = "room";
    $("ptt").classList.add("active");
    $("ptt").textContent = "Говорю · " + rooms[me.room];
    people();
  }
  if (!data.transmitting && previousSpoken && !widgetOnly && tx) {
    tx = false;
    fromShortcut = false;
    $("ptt").classList.remove("active");
    draw();
  }
  if(!widgetOnly&&!restOnly)window.refreshAir?.();
  finishVisit?.();
  previousSpoken = data.transmitting;
  if (data.invite && $("inviteLink")) $("inviteLink").value = data.invite;
  tickPanel(data.engine);
  document.body.style.visibility = "visible";
  if(first && !widgetOnly && !restOnly) cabinGuide();
  $("bipGuide")?.updateInvite?.();
}
// The desktop engine starts a fullscreen rest, unlike the preview alarm.
window.renderRadioBell=()=>{
  const active=me.mode==="dnd";
  const label=active?word("Включить рацию","Turn radio on"):word("Не беспокоить","Do not disturb");
  const bell='<svg viewBox="0 0 16 16" width="18" height="18" aria-hidden="true" fill="currentColor" shape-rendering="crispEdges"><path d="M7 1h2v2h2v1h1v2h1v4h1v2H2v-2h1V6h1V4h1V3h2zM6 13h4v2H6z"/>'+
    (active?'<path stroke="#49283d" stroke-width="4" d="M2 2l12 12"/><path stroke="#ffac94" stroke-width="2" d="M2 2l12 12"/>':"")+'</svg>';
  $("tuning").insertAdjacentHTML("beforeend",btn("dnd",bell,"radioBell",'aria-label="'+label+'" title="'+label+'" aria-pressed="'+active+'"'));
};
function rhythmArt(kind){
  const paths={
    work:['M2 3h16v12h-6v2h3v2H5v-2h3v-2H2z','M4 5h12v8H4z','M6 7h2v2H6zm6 0h2v2h-2zm-4 3h4v1H8z'],
    chat:['M1 3h14v9H8l-4 4v-4H1z','M10 10h9v7h-2v3l-4-3h-3z','M4 7h2v2H4zm3 0h2v2H7zm3 0h2v2h-2z'],
    meet:['M2 4h16v14H2z','M2 4h16v4H2zM5 2h2v4H5zm8 0h2v4h-2z','M5 10h3v2H5zm4 0h3v2H9zm4 0h2v2h-2zm-8 4h3v2H5z'],
    moon:['M8 1h3v2H9v6h2v2h2v2h5v-2h1v4h-2v2h-3v2H7v-2H4v-2H2v-3H1V7h2V4h2V2h3z','M15 1h1v2h2v1h-2v2h-1V4h-2V3h2zM11 7h2v2h-2z',''],
    tea:['M2 8h13v1h4v6h-5v2H4v-2H2zm12 3v2h3v-2zM1 18h16v1H1z','M5 2h2v4H5zm5-1h2v5h-2z','M4 10h2v4H4z']
  };
  return '<svg aria-hidden="true" viewBox="0 0 20 20" shape-rendering="crispEdges">'+paths[kind].map((d,i)=>d?'<path fill-rule="evenodd" fill="'+["var(--glow)",kind==="work"?"#293048":"#fff0bd",kind==="work"?"#94ffd7":"#453251"][i]+'" d="'+d+'"/>':"").join("")+'</svg>';
}
const restMinutes=()=>Math.max(1,Math.round(model.engine.cfg.duration[1]/60));
modePicker=()=>{
  const meeting=model.engine.meeting,work=restMode!=="quiet",tomorrow=model.villageMode==="today";
  const tile=(key,kind,name,hint,selected)=>btn(key,rhythmArt(kind)+'<span><b>'+name+'</b><small>'+hint+'</small></span>',"rhythmTile "+kind,selected==null?"":'aria-pressed="'+selected+'"');
  const resume=tile(meeting?"meeting":"resumeNow","work",meeting?word("Завершить встречу","End meeting"):word("Продолжить","Resume"),word("Вернуться к таймеру","Resume timer"));
  const modes=tile("policy:normal","work",word("Работаю","Working"),word("С перерывами","With breaks"),work&&!tomorrow)+
    tile("policy:quiet","chat",word("Общаюсь","Chatting"),word("Без перерывов","No breaks"),!work&&!tomorrow);
  const min=word(" мин"," min");
  const cycle=btn("rhythm",rhythmArt("work")+'<span>'+word("Работа","Work")+'<b>'+sessionMinutes+min+'</b></span><i>→</i>'+rhythmArt("tea")+'<span>'+word("Отдых","Rest")+'<b>'+restMinutes()+min+'</b></span>'+icon("gear"),"rhythmCycle");
  const extras=tile("meeting","meet",word("На встрече","In a meeting"),model.engine.rhythm?.joined
    ?word("Пауза до возврата","Pause until clicked")
    :word("После — новый цикл","Fresh start after"))+
    tile("policy:today","moon",word("До завтра","Until tomorrow"),word("Без перерывов","Skip breaks"));
  return '<section class="rhythmBoard"><div class="rhythmPlace">'+esc(model.title)+' · '+word("Мой ритм","My rhythm")+'</div>'+
    (meeting||restMode==="paused"?resume:modes+(work&&!tomorrow?cycle+extras:
    '<small>'+ (tomorrow?word("Утром перерывы вернутся.","Breaks resume tomorrow."):word("Считаем время без блокировки экрана.","Track time without locking the screen."))+'</small>'))+'</section>';
};
// Draw directly on the glass. Repaint after roster changes as well as engine ticks.
window.paintBreakScreens = (engine = model?.engine) => {
  const local = team.filter(p => p.room === me.room);
  const now = Date.now();
  document.querySelectorAll("#desks .seat").forEach((seat, index) => {
    const p = local[index];
    const svg = seat.querySelector("svg.machine");
    if (!svg || !p) return;
    const n = p === me ? engine?.breakIn : Math.ceil((p.breakDeadline - now) / 1000);
    const old = svg.querySelector(".breakCountdown");
    if (p.away || p.offline || !(n >= 1 && n <= 10)) { old?.remove(); return; }
    if (old?.dataset.seconds === String(n)) return;
    old?.remove();
    const digits = ["111101101101111","010110010010111","111001111100111","111001111001111","101101111001001",
      "111100111001111","111100111101111","111001001001001","111101111101111","111101111001111"];
    let path = "";
    [...String(n)].forEach((digit,i) => {
      [...digits[digit]].forEach((bit,j) => {
        if (bit === "1") path += "M"+((n===10?59:67)+16*i+4*(j%3))+" "+(29+4*Math.floor(j/3))+"h4v4h-4z";
      });
    });
    svg.insertAdjacentHTML("beforeend", '<g class="breakCountdown" pointer-events="none" stroke="none" data-seconds="'+n+'">'+
      '<rect x="31" y="25" width="62" height="30" fill="#381827"/>'+
      '<path fill="#ffca96" d="M37 36h12v10H37zM49 38h5v6h-5v-2h3v-2h-3zM36 48h16v2H36zM40 30h2v4h-2zM45 28h2v6h-2z"/>'+
      '<path fill="#ff6565" d="'+path+'"/><rect x="37" y="52" height="2" width="'+5*n+'" fill="#ff6565"/></g>');
  });
};
function sessionTrail(count){
  const lit=count?1+(count-1)%4:0;
  const star='<path fill="#f59043" d="M5 0h3v3h2v1h3v3h-2v2h-1v4H7v-2H6v2H3V9H2V7H0V4h3V3h2z"/><path fill="#ffdf61" d="M6 1h1v3h3v1h2v1h-2v2H9v3H8v-1H5v1H4V8H3V6H1V5h2V4h3z"/><path fill="#fffbc5" d="M5 5h2v2H5z"/>';
  const tree='<path d="M4 0h1v3h1v2h1v2H6v1h2v2H7v1h2v3H0v-3h2v-1H1V8h2V7H2V5h1V3h1z"/>';
  const lanterns=[30,54,78,102].map((x,i)=>`<g transform="translate(${x} 15)">
    <path fill="#20192f" d="M-1 0h3v2h3v2H4v7h1v2H2v7h-3v-7h-3v-2h1V4h-1V2h3z"/>
    <path fill="#aa6657" d="M0 13h1v6H0zM-3 3h7v1h-7z"/>
    <path fill="${i<lit?"#ff8b38":"#57577b"}" d="M-2 4h5v7h-5z"/>
    ${i<lit?'<path fill="#fff5a8" d="M-1 5h3v5h-3zM-6 7h1v1h-1zm12 0h1v1H6zM0-3h1v2H0z"/>':'<path fill="#8985ac" d="M-2 4h1v4h-1z"/>'}
  </g>`).join("");
  const scene=`<svg class="sessionTrail" viewBox="0 0 140 42" aria-hidden="true" shape-rendering="crispEdges">
    <path fill="#35345f" d="M0 0h140v42H0z"/><path fill="#565287" d="M0 12h140v23H0z"/>
    <path fill="#ffdc98" d="M0 20h140v11H0z"/>
    <path fill="#ffe8aa" d="M9 3h5v1h-2v4h2v1h2V8h1v2h-2v1H9v-1H8V9H7V5h2z"/>
    <path fill="#fff0bd" d="M22 8h1v1h-1zm14-5h1v1h-1zm8 7h1v1h-1zm13-6h1v1h-1zm10 3h1v1h-1zm17 3h1v1h-1zm12-7h1v1h-1zm19 4h1v1h-1zm17-4h1v1h-1z"/>
    <path fill="#966b88" d="M0 15h9v3h5v3h6v3h14v-3h5v-2h5v-3h7v-3h9v3h6v2h6v3h6v3h15v-4h9v-3h7v-3h9v4h8v3h14v13H0z"/>
    <path fill="#49436c" d="M0 25h13v-3h9v-3h6v4h7v3h16v-2h9v-3h8v2h8v4h28v-4h8v-3h11v-4h17v18H0z"/>
    <g fill="#292942">${[0,8,18,37,44,61,68,85,91,109,115,130,135].map((x,i)=>'<g transform="translate('+x+' '+(18+i%3*3)+')">'+tree+'</g>').join("")}</g>
    <path fill="#211c35" d="M0 32h140v10H0z"/>
    <path fill="#585372" d="M0 34h140v2H0z"/>
    <path stroke="#938ca7" stroke-dasharray="2 3" d="M13 38.5h116"/>
    <path fill="#bc714a" d="M0 34h${lit===4?140:14+lit*24}v8H0z"/>
    <path fill="#ffcc75" d="M0 34h${lit===4?140:14+lit*24}v2H0z"/>
    <path stroke="#854938" stroke-dasharray="8 2" d="M0 38.5h${lit===4?140:14+lit*24}"/>
    ${lanterns}
    ${[30,54,78,102].map((x,i)=>'<g transform="translate('+x+' 7)">'+(i<lit?
      '<path fill="#243044" d="M-5-4H5V5H-5z"/><path fill="#89ffd2" d="M-3 0h2v1h1v-1h1v-1h1v-1h2v2H3v1H2v1H1v1h-3V2h-1z"/>':
      '<path fill="#252444" d="M-4-3h8v8h-8z"/><path fill="#aaa0c8" d="M-3-2h6v6h-6zM-2-1v4h4v-4z" fill-rule="evenodd"/>')+'</g>').join("")}
    <path fill="#fff6ac" transform="translate(${13+lit*24} 15)" d="M-3 0h7v2H2v2H1v1H0V4h-1V2h-2z"/>
    <g transform="translate(${7+lit*24} 21)">
    <path fill="#20192e" d="M0 0h13v10H9v1h3v2H1v-2h3v-1H0z"/>
    <path fill="#f7cf91" d="M1 1h11v8H1zM2 11h9v1H2z"/>
    <path fill="#24354a" d="M2 2h9v6H2z"/><path fill="#96fee2" d="M4 4h1v2H4zm4 0h1v2H8zM6 6h1v1H6z"/></g>
    <g transform="translate(122 20)"><path fill="#472332" d="M0 3h2V1h11v2h2v11H0z"/>
    <path fill="#c45e35" d="M1 4h13v8H1z"/><path fill="#ffbf52" d="M2 2h11v2H2zM1 7h13v1H1zm2-3h1v8H3zm8 0h1v8h-1zM6 6h3v4H6z"/></g>
  </svg>`;
  return '<div class="trailMap">'+scene+(lit===4?'<button type="button" class="takeStar" aria-label="'+word("Забрать звезду","Collect star")+'"><svg viewBox="0 0 13 13" aria-hidden="true" shape-rendering="crispEdges">'+star+'</svg></button>':"")+'</div>';
}
function offerStar(){
  const stats=$("todayStats"), button=stats?.querySelector(".takeStar");
  if(!button)return;
  const total=Math.floor(day.count/4);
  const key="bipovo.starSeen"+(location.hash==="#radio"?"."+location.search:"");
  const stamp=day.date+"/"+total;
  const counter=stats.querySelector(".starCount");
  const label=stats.querySelector(".trailCaption");
  if(localStorage.getItem(key)===stamp){button.remove();return}
  // The actual balance always comes from completed sessions, even if this view closes.
  counter.textContent="★ × "+(total-1);
  const done=label.textContent;
  label.textContent=word("Забери звезду!","Collect your star!");
  const timer=setTimeout(collect,3500);
  function collect(){
    clearTimeout(timer);
    if(!button.isConnected||button.disabled||!$("popup").open)return;
    button.disabled=true;
    localStorage.setItem(key,stamp);
    const reduced=matchMedia("(prefers-reduced-motion: reduce)").matches;
    const finish=()=>{
      button.remove();
      counter.textContent="★ × "+total;
      label.textContent=done;
      if(reduced||!counter.isConnected)return;
      counter.animate([{transform:"scale(1)"},{transform:"scale(1.38)",color:"#fff"},{transform:"scale(1)"}],{duration:420,easing:"ease-out"});
      for(let i=0;i<8;i++){
        const spark=document.createElement("i");
        spark.className="starSpark";
        counter.append(spark);
        const angle=i*Math.PI/4;
        spark.animate([{opacity:1,transform:"translate(0,0)"},{opacity:0,transform:"translate("+Math.round(30*Math.cos(angle))+"px,"+Math.round(23*Math.sin(angle))+"px)"}],{duration:480,easing:"steps(8)"}).onfinish=()=>spark.remove();
      }
    };
    if(reduced){finish();return}
    const from=button.getBoundingClientRect(),to=counter.getBoundingClientRect();
    const x=to.left+to.width/2-from.left-from.width/2,y=to.top+to.height/2-from.top-from.height/2;
    button.animate([{transform:"translate(0,0)"},{transform:"translate(-46px,-12px) scale(1.24) rotate(-18deg)",offset:.35},{transform:"translate("+x+"px,"+y+"px) scale(.38) rotate(12deg)"}],{duration:530,easing:"ease-in"}).onfinish=finish;
  }
  button.onclick=collect;
}
function sessionTime(minutes){
  const hours=Math.floor(minutes/60), rest=minutes%60;
  return [hours && hours+word(" ч"," h"), (!hours||rest) && rest+word(" мин"," min")].filter(Boolean).join(" ");
}
function sessionStats(){
  const {count,minutes}=day, stars=Math.floor(count/4);
  const total=sessionTime(minutes);

  const chat=document.body.classList.contains("chatTime");
  const caption=stars&&count%4===0?word("Звезда твоя! Пора размяться","Star earned! Stretch a little"):
    word("За 4 сессии — звезда","A star every 4 sessions");
  return '<div class="trailScore">'+(chat?"":'<b>'+word("Сессии","Sessions")+' <span id="dailyCount">'+count+'</span></b>')+
    '<span>'+word("За компьютером","Active time")+' <b>'+total+'</b></span></div>'+
    (chat?"":sessionTrail(count)+'<div class="trailReward"><span class="trailCaption">'+caption+'</span><b class="starCount" aria-live="polite">★ × '+stars+'</b></div>');
}
today=()=>{
  show(word("Сегодня","Today"),modePicker()+'<section id="todayStats">'+sessionStats()+'</section>');
  offerStar();
};
function clockLesson(button){
  const hide=()=>{button.removeAttribute("aria-describedby");$("bipTimeHint")?.remove()};
  const reveal=()=>{
    if(!button.dataset.tip || document.querySelector("dialog[open]") || $("bipTimeHint"))return;
    const hint=document.createElement("div");
    hint.id="bipTimeHint";
    hint.setAttribute("role","tooltip");
    hint.textContent=button.dataset.tip;
    document.body.append(hint);
    button.setAttribute("aria-describedby","bipTimeHint");
    const r=button.getBoundingClientRect();
    hint.style.left=Math.max(8,Math.min(innerWidth-hint.offsetWidth-8,r.left+(r.width-hint.offsetWidth)/2))+"px";
    hint.style.top=Math.max(8,r.top-hint.offsetHeight-10)+"px";
  };
  button.addEventListener("mouseenter",reveal);
  button.addEventListener("focus",()=>{if(button.matches(":focus-visible"))reveal()});
  for(const name of ["mouseleave","blur","pointerdown","click"])button.addEventListener(name,hide);
}
const restingClock=`<svg class="restingClock" aria-hidden="true" viewBox="0 0 42 18" shape-rendering="crispEdges">
  <path fill="#211935" d="M1 14h2V8h2V6h9V2h3v2h2v1h4V4h2V2h3v13h-2v2H1z"/>
  <path fill="#f3a05d" d="M4 14V9h2V7h9V4h1v1h2v1h6V5h2V4h1v9h-2v2H4z"/>
  <path fill="#b35944" d="M7 7h2v3H7zm4 0h2v2h-2zm8-1h1v2h-1zm3 0h1v2h-1zM4 13h9v2H4z"/>
  <path fill="#ffe2ad" d="M2 14h6v2H2zm10 0h5v2h-5zm6-2h6v3h-6z"/>
  <path class="catLids" fill="#38203d" d="M16 10h3v1h-3zm7 0h3v1h-3z"/>
  <path fill="#573144" d="M20 12h2v1h-2z"/>
  <g class="littleAlarm"><path fill="#83d7ed" d="M30 4h3V3h5v1h2v2h1v7h-2v3h-2v-1h-5v1h-2v-3h-1V6h1z"/>
  <path fill="#fff1cd" d="M32 6h6v1h1v5h-1v1h-6v-1h-1V7h1z"/>
  <path fill="#432944" d="M34 7h1v2h2v1h-3z"/>
  <path fill="#ffb965" d="M28 3h1V2h4v2h-2v1h-3zm9-1h4v1h1v2h-3V4h-2z"/></g></svg>`;
function paintClockFaces(display, counting) {
  // A roster redraw can replace the nodes between ticks. Compare the actual
  // face, including the text fallback when a glyph is unavailable.
  let face;
  for (const el of document.querySelectorAll("#timer strong,.miniClock strong")) {
    const svg = el.firstElementChild;
    if (counting) {
      if (!svg?.classList.contains("restingClock")) el.innerHTML = restingClock;
    } else if ((svg ? svg.getAttribute("aria-label") : el.textContent) !== display) {
      face ??= heading(display);
      el.innerHTML = face;
    }
  }
}
function setClockLabel(clock, label) {
  if (clock.getAttribute("aria-label") !== label) clock.setAttribute("aria-label", label);
}
function tickPanel(e) {
  if (!e) return;
  const cfg = e.cfg;
  pause = cfg.idle;
  reset = cfg.idle_reset;
  sessionMinutes = Math.round(cfg.every[1] / 60);
  const i = cfg.enabled[1] ? 1 : cfg.enabled.findIndex(Boolean);
  const counting = i < 0 && e.current === null;
  const pausedByEngine = e.meeting || cfg.mode === "paused" || e.pause;
  restMode = counting ? "quiet" : pausedByEngine ? "paused" : cfg.mode === "quiet" ? "quiet" : "normal";
  if (document.body.dataset.rest !== restMode) document.body.dataset.rest = restMode;
  const previousDay=day;
  day = {
    date: new Date().toDateString(),
    count: e.day.done,
    minutes: Math.floor(e.day.active / 60),
  };
  window.paintShelfClock?.(e);
  window.paintBreakScreens(e);
  const shared=e.rhythm?.joined && e.rhythm.phases?.[e.rhythm.joined];
  const changed=previousDay.count!==day.count || document.body.classList.contains("chatTime")!==counting;
  document.body.classList.toggle("chatTime",counting);
  if($("todayStats") && (changed || previousDay.minutes!==day.minutes)){
    if(changed){$("todayStats").innerHTML=sessionStats();offerStar()}
    else $("todayStats").querySelector(".trailScore span b").textContent=sessionTime(day.minutes);
  }
  const waiting = !counting && e.overrun != null && e.current === null && restMode === "normal" && !e.outside;
  const left =
    counting ? e.day.active : waiting ? -e.overrun : e.current !== null ? e.left : shared ? shared[1] : cfg.every[i] - e.used[i];
  const overdue = left <= 0 && e.current === null && i >= 0,
    normal = !counting && restMode === "normal" && !e.outside;
  document.body.classList.toggle("warning", normal && e.current === null && !overdue && left <= 10);
  document.body.classList.toggle("overdue", overdue);
  // Use elapsed seconds from Rust. Roster updates may repeat a tick, and a
  // busy WebView may skip the exact second at a two-minute boundary.
  const seconds = waiting && overdue && !e.away ? e.overrun : null;
  const reminder = seconds >= 120 && seconds !== previousOverrun &&
    (seconds % 120 === 0 || (previousOverrun != null &&
      seconds - previousOverrun <= 5 &&
      Math.floor(seconds / 120) > Math.floor(previousOverrun / 120)));
  previousOverrun = seconds;
  if (reminder && !widgetOnly && !restOnly) window.playVillageCue?.("overrun", true);
  if (reminder && widgetOnly && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
    $("mini")?.querySelector(".miniClock")?.animate(
      [{translate:"0 0"}, {translate:"0 -4px"}, {translate:"0 0"}],
      {duration:210, iterations:3, easing:"ease-in-out"},
    );
  }
  document.body.classList.toggle(
    "remind",
    normal && overdue && !waiting && -left % 120 < 6,
  );
  if (
    !widgetOnly &&
    normal &&
    overdue &&
    !waiting &&
    !e.away &&
    !stopped(me) &&
    prevTick !== left &&
    left % 120 === 0
  ) {
    try {
      alertAudio ??= window.villageAudio();
      const tone = alertAudio.createOscillator(),
        gain = alertAudio.createGain(),
        now = alertAudio.currentTime;
      tone.frequency.value = 590;
      gain.gain.setValueAtTime(0.045, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
      tone.connect(gain).connect(alertAudio.destination);
      tone.start();
      tone.stop(now + 0.36);
    } catch {}
  }
  if (!widgetOnly && !restOnly) window.villageBreakTick?.(e, left, normal);
  prevTick = left;
  const n = Math.abs(left),
    digits = [Math.floor(n / 60), n % 60]
      .map((v) => String(v).padStart(2, "0"))
      .join(":");
  const display = (left < 0 || waiting ? "−" : "") + digits;
  paintClockFaces(display, counting);
  const clock = $("timer");
  const caption = clock.querySelector("span");
  const captionText =
    e.meeting ? word("На встрече","In a meeting") : counting ? word("Общаюсь","Chatting") : e.current !== null
      ? "Перерыв"
      : e.outside
        ? "Вне расписания"
        : waiting ? "Ждём паузу"
        : shared ? (shared[0]?"Перерыв":"Общий таймер")
        : e.away
          ? "Пауза"
          : overdue
            ? "Пора отдохнуть"
            : "До перерыва";
  if (caption.textContent !== captionText) caption.textContent = captionText;
  const clockHint=counting
    ?word("Таймер спит. Нажми, чтобы вернуть перерывы.","Timer asleep. Click to bring back breaks.")
    :"";
  if(e.meeting && clock.dataset.meeting !== captionText)clock.dataset.meeting=captionText;
  clock.classList.toggle("inMeeting",!!e.meeting);
  if(!widgetOnly && clock.dataset.tip===undefined)clockLesson(clock);
  if(clock.dataset.tip!==clockHint){
    clock.removeAttribute("title");
    clock.dataset.tip=clockHint;
    if(!clockHint){$("bipTimeHint")?.remove();clock.removeAttribute("aria-describedby")}
  }
  const paused = restMode === "paused";
  const waitLabel = "Перерыв после 10 секунд бездействия" + " · " + display;
  setClockLabel(clock, counting ? clockHint : e.meeting ? word("Завершить встречу","End meeting") : paused ? "Продолжить таймер" : waiting ? waitLabel : "Сегодня · " + display);
  const miniClock = widgetOnly && $("mini").querySelector(".miniClock");
  if (miniClock) {
    const idle = !counting && !shared && !paused && e.away && e.current === null && !e.outside;
    const progress = idle ? e.idle_progress : null;
    miniClock.classList.toggle("idlePause", !!idle);
    miniClock.classList.toggle("idleReset", progress === 100);
    miniClock.style.setProperty("--idle-fill", (progress ?? 0) + "%");
    const label = progress === 100 ? "Новый цикл" : "Пауза";
    const action = counting ? "openRhythm" : "office";
    if (miniClock.dataset.act !== action) miniClock.dataset.act = action;
    setClockLabel(miniClock, counting ? clockHint : paused ? "Продолжить таймер" : idle
      ? label + " · " + digits + (progress == null ? "" : " · " + progress + "%")
      : waiting ? waitLabel : "Открыть деревню");
  }
  if (widgetOnly)
    $("mini").classList.toggle("breakReady",
      e.current === null &&
      !e.away &&
      restMode !== "paused" &&
      !e.outside &&
      (overdue || (normal && left <= 10))
    );
}
function nativeAction(op, n) {
  if(op==="openRhythm"&&widgetOnly){bridge("openRhythm");return true}
  if(gameSetting(op))return true;
  if(op==="dnd"){toggleRadio();return true}
  if(op==="meeting"){bridge("meeting",!model.engine.meeting);close();return true}
  if(op==="resumeNow"){bridge("resumeTimer","normal");close();return true}
  if(op==="guide"){close();cabinGuide(true);return true}
  if (op === "rest") {
    if (restOnly) return true;
    bridge("rest");
    return true;
  }
  if (op === "mini") {
    bridge("widget");
    return true;
  }
  if (op === "office") {
    bridge("office");
    return true;
  }
  if (op === "person" && widgetOnly) {
    bridge("edit");
    return true;
  }
  if (op === "mute" && widgetOnly) {
    bridge("mute");
    return true;
  }
  if (op === "mute" && me.mute && !stopped(me) && !me.away) {
    bridge("unmute");
    return true;
  }
  if (op === "policy") {
    const current = model?.engine?.cfg?.mode;
    if (n === "paused" && current !== "paused")
      localStorage.setItem("efir.resumeMode", current === "quiet" ? "quiet" : "normal");
    const tomorrow=n==="today";
    restMode = tomorrow?"quiet":n;
    if(n!=="paused")model.villageMode=tomorrow?"today":n==="normal"?"work":"chat";
    document.body.dataset.rest = n;
    bridge("rhythm", { mode: restMode, untilTomorrow:tomorrow });
    today();
    return true;
  }
  if (op === "duration") {
    sessionMinutes = +n;
    bridge("rhythm", { minutes: +n });
    rhythm();
    return true;
  }

  if (op === "checkUpdates") {
    parent.dispatchEvent(new CustomEvent("bipovo-check"));
    return true;
  }
  if(op==="diagnostics"){window.openDiagnostics();return true}
  if(op==="network"){
    const label=model.online?"Связь установлена":"Внешнее соединение не подтверждено";
    const line=document.querySelector('[data-act="network"] small');
    if(line){line.setAttribute("role","status");line.textContent=label}
    else notice(label);
    if(!model.online)window.bipFault("connection");
    return true;
  }
  if (op === "invite") {
    if (!model.admin) {
      notice("Попроси администратора о приглашении");
      return true;
    }
    show(
      "Пригласить коллег",
      '<label class="field">Ссылка на сутки<input id="inviteLink" readonly></label><div class="actions">' +
        btn("copyInvite", "Скопировать", "primary") +
        btn("newInvite", "Новая ссылка") +
        "</div>",
      "manage",
    );
    $("inviteLink").value = model.invite || "";
    if (!model.invite) bridge("invite");
    return true;
  }
  if (op === "newInvite") {
    bridge("invite");
    return true;
  }
  if (op === "copyInvite") {
    $("inviteLink").select();
    if (document.execCommand("copy")) notice("Ссылка скопирована");
    return true;
  }
  if (op === "desktop" || op === "leave") {
    close();
    bridge(op);
    return true;
  }
  if (op === "roomEdit" && (+n < 0 ? !model.canCreate : !model.admin)) {
    notice("Недостаточно прав");
    return true;
  }
  return false;
}
rhythm = function () {
  show(
    word("Работа и отдых","Work and rest"),
    '<div class="cycleEdit">'+
    '<label class="work">'+rhythmArt("work")+word("Работа","Work")+'<input type="number" id="duration" min="1" max="180" required value="'+sessionMinutes+'">'+word("мин","min")+'</label>'+
    '<label class="tea">'+rhythmArt("tea")+word("Отдых","Rest")+'<input id="restLength" type="number" min="1" max="120" required value="'+restMinutes()+'">'+word("мин","min")+'</label></div>'+
    '<div class="options duration">'+[15,25,30,45,50,60].map(n=>choice("duration:"+n,n+word(" мин"," min"),n===sessionMinutes)).join("")+'</div>'+
    '<small>'+word("Смена интервала запускает таймер заново.","Changing the interval restarts the timer.")+'</small>'+
    '<details class="idleOptions"><summary>'+word("Когда я отхожу","When I step away")+'</summary>'+

      '<label class="field">Бездействие через<select id="pause">' +
      [15, 30, 45, 60, 90]
        .map(
          (t) =>
            '<option value="' +
            t +
            '" ' +
            (t === pause ? "selected" : "") +
            ">" +
            t +
            " с</option>",
        )
        .join("") +
      "</select></label>" +
      '<label class="field">Новый цикл после<select id="reset">' +
      [0, 120, 180, 300, 600, 1200]
        .map(
          (t) =>
            '<option value="' +
            t +
            '" ' +
            (t === reset ? "selected" : "") +
            ">" +
            (t ? t / 60 + " мин" : "Без сброса") +
            "</option>",
        )
        .join("") +
      "</select></label></details>",
    "today",
  );
  for (const [id, k] of [
    ["duration", "minutes"],
    ["pause", "idle"],
    ["reset", "idle_reset"],
    ["restLength", "rest"],
  ]) {
    $(id).onchange = (e) => {
      if (e.target.reportValidity())
        bridge("rhythm", { [k]: Number(e.target.value) });
    };
  }
};
window.efirUpdate = updatePanel;
window.efirNotify = (op, value) => {
  if (op === "sceneFailure") {
    const known = ["sceneBall","sceneLibrary","sceneRooms","sceneWire","sceneSize","sceneFormat","sceneConflict"];
    window.bipFault?.(known.includes(value) ? value : "scene");
    pendingLamp=null;
    pendingLayout=null;
    waitingScene=false;
    if (model && !widgetOnly && !model.scenePending) {
      lastVersion=-1;
      updatePanel(model);
    }
    return;
  }
  if(op==="notice")return notice(value);
  if(op==="air") return window.receiveAir?.(value);
  if(op==="toy") return window.tableEvent?.(value);
  if (op === "tick") {
    if (!model) return;
    model.engine = value;
    tickPanel(value);
    if (!widgetOnly) transport.postMessage({ op, value });
    return;
  }
  if (op === "edit") {
    editStatus();
    return;
  }
  if (op === "mute") {
    if (!nativeAction("mute")) toggleRadio();
    return;
  }
  if (op === "wave") {
    const p = team.find((p) => p.id === value);
    if (p) {
      window.showVillageWave(p.name);
      if(!widgetOnly)transport.postMessage({op,value});
    }
    return;
  }
  if (op === "manage") {
    manage();
    return;
  }
  if (op === "level") {
    paintVoice(value.id, value.value);
    if (!widgetOnly) transport.postMessage({op,value});
    return;
  }
  if (op === "error") {
    pendingLamp=null;
    window.bipFault(waitingScene?"scene":"service");
    if (waitingScene) window.dispatchEvent(new Event("bipovo-board"));
    waitingScene = false;
    notice(value);
    return;
  }
  if (op === "music") {
    window.musicPacket?.(value);
    return;
  }
};
document.addEventListener("click", () => {
  if (!widgetOnly && window.efirReady) {

    tickPanel(model.engine);
    sendProfile();
  }
});
if (!restOnly) window.addEventListener("click", event => {
  if (restMode !== "paused" || !event.target.closest("#timer,#mini .miniClock")) return;
  event.preventDefault();
  event.stopImmediatePropagation();
  if(model.engine.meeting){bridge("meeting",false);return}
  bridge("resumeTimer", localStorage.getItem("efir.resumeMode") === "quiet" ? "quiet" : "normal");
}, true);
if (widgetOnly) {
  document.body.classList.add("nativeMini");
  $("mini").hidden = false;

  transport.onmessage = (e) => {
    const { op, value } = e.data;
    if (op === "packs") void loadPacks();
    else if (op === "paint") updatePanel(value);
    else if (op === "tick" || op === "wave" || op === "level" || op === "air") window.efirNotify(op, value);
  };
  loadPacks().finally(() => bridge("refresh"));
} else if (restOnly) {
  document.body.classList.add("nativeRest");
  window.efirRest = (e) => {
    if (!$("restTime")) {
      if (e.cfg.mode !== "paused")
        localStorage.setItem("efir.resumeMode", e.cfg.mode === "quiet" ? "quiet" : "normal");
      restScene("active", e.cfg.duration[e.current] || 60, e.cfg.tips !== false);
      clearInterval(restTick);
      window.decorateVillageRest?.();
    }
    $("restTime").innerHTML = heading(
      [Math.floor(e.left / 60), e.left % 60]
        .map((n) => String(n).padStart(2, "0"))
        .join(":"),
    );
    $("restBar").max = e.cfg.duration[e.current] || 60;
    $("restBar").value = e.left;
    restProgress($("restBar").max, e.left);
    window.restVillageTick?.(e.left);
    document.body.style.visibility = "visible";
  };
  $("popup").addEventListener("cancel", () => bridge("resume"));
  document.addEventListener(
    "click",
    (e) => {
      if (e.target.closest('[data-act="rest:hold"]')) bridge("hold-rest");
      if (e.target.closest('[data-act="rest:miss"]')) bridge("resume");
    },
    true,
  );
} else {
  transport.onmessage = (e) => {
    const { op, value } = e.data;
    if (op === "requestRestVillage" && lastVillageView) transport.postMessage({op:"restVillage",value:JSON.parse(lastVillageView)});
    else if (op === "refresh" && model) updatePanel(model);
    else if (op === "openRhythm" && model) {
      bridge("office");
      today();
    } else if (op === "edit") {
      bridge("office");
      editStatus();
    } else if (op === "mute") window.efirNotify("mute");
    else if (["press", "release", "office", "widget", "rest", "resumeTimer", "dismissNudge"].includes(op))
      bridge(op, value);
  };
  loadPacks().finally(() => bridge("ready"));
}

window.addEventListener("efir-open-atlas",()=>bridge("leave"));

// The outer document owns keyboard focus until the first click in the studio.
if (!widgetOnly && !restOnly) {
  const keysController = new AbortController();
  const options = {capture:true, signal:keysController.signal};
  function releaseSpace() {
    if (heldKey !== "plainSpace") return;
    heldKey = null;
    stop();
  }
  for (const host of new Set([window, parent])) {
    host.addEventListener("keydown", e => {
      if (e.code !== "Space" || e.isComposing || e.defaultPrevented ||
          e.altKey || e.ctrlKey || e.shiftKey || e.metaKey ||
          !window.efirReady || document.hidden || document.body.inert ||
          model?.engine?.current != null || document.querySelector("dialog[open]") ||
          host.document.querySelector("dialog[open]") ||
          e.target?.isContentEditable ||
          e.target?.closest?.("input, textarea, select, [role=textbox], [role=slider]") ||
          (host !== window && e.target !== host.document.body)) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      if (e.repeat || tx || heldKey || ptt.disabled || window.airRecording?.()) return;
      roomStart();
      if (tx) heldKey = "plainSpace";
    }, options);
    host.addEventListener("keyup", e => {
      if (e.code === "Space") releaseSpace();
    }, options);
    host.addEventListener("blur", releaseSpace, {signal:keysController.signal});
  }
  document.addEventListener("visibilitychange", () => { if (document.hidden) releaseSpace(); });
  window.addEventListener("pagehide", () => { releaseSpace(); keysController.abort(); });
}
