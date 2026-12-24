const widgetOnly = location.search === "?widget" || document.documentElement.dataset.studio==="widget",
  restOnly = location.search === "?rest" || document.documentElement.dataset.studio==="rest";
async function sendBadge(sheet, raw) {
  const n =
    sheet.order[
      [...badgeMap.keys()].indexOf(me.emoji.replaceAll("\uFE0F", ""))
    ];
  if (n == null) return;
  const img = new Image();
  img.src = sheet.url;
  await img.decode();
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
  if (lastProfile === raw) bridge("badge", c.toDataURL());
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
  lastProfile = "",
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
function sendProfile() {
  if (!model || widgetOnly) return;
  const profile = {
    mode: me.mode,
    text: me.text,
    emoji: me.emoji,
    pack: me.pack,
    color: me.color,
    receiveAway: !!me.receiveAway,
  };
  localStorage.setItem("efir.profile." + model.id, JSON.stringify(profile));
  const raw = JSON.stringify(profile);
  if (raw !== lastProfile) {
    const unmute = !!lastProfile && !stopped(me);
    lastProfile = raw;
    bridge("profile", { ...profile, unmute });
    const sheet = imports.get(me.pack);
    if (sheet) sendBadge(sheet, raw);
  }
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
  if(Array.isArray(scene.library))scene.library=scene.library.map((item,index)=>{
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
function updatePanel(data) {
  // The roster can arrive before studioGet. Never expose the sample table.
  if (!widgetOnly && !restOnly) {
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
}
// The desktop engine starts a fullscreen rest, unlike the preview alarm.
const previewPicker = modePicker;
modePicker = () => previewPicker().replace(
  "За 10 секунд таймер пульсирует. После нуля напоминает каждые 2 минуты.",
  "Когда время выйдет, таймер уйдёт в минус. Перерыв начнётся после 10 секунд без клавиатуры и мыши. Если отдохнуть меньше 5 минут, напомним через 2 минуты работы.",
);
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
function tickPanel(e) {
  if (!e) return;
  const cfg = e.cfg;
  pause = cfg.idle;
  reset = cfg.idle_reset;
  sessionMinutes = Math.round(cfg.every[1] / 60);
  const i = cfg.enabled[1] ? 1 : cfg.enabled.findIndex(Boolean);
  restMode = e.meeting || cfg.mode === "paused" || e.pause
    ? "paused" : cfg.mode === "quiet" ? "quiet" : "normal";
  document.body.dataset.rest = restMode;
  day = {
    date: new Date().toDateString(),
    count: e.day.done,
    minutes: Math.floor(e.day.active / 60),
  };
  window.paintShelfClock?.(e);
  window.paintBreakScreens(e);
  const shared=e.rhythm?.joined && e.rhythm.phases?.[e.rhythm.joined];
  const waiting = e.overrun != null && e.current === null && restMode === "normal" && !e.outside;
  const left =
    waiting ? -e.overrun : e.current !== null ? e.left : shared ? shared[1] : i < 0 ? 0 : cfg.every[i] - e.used[i];
  const overdue = left <= 0 && e.current === null && i >= 0,
    normal = restMode === "normal" && !e.outside;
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
  const face = heading(display);
  for (const el of document.querySelectorAll("#timer strong,.miniClock strong"))
    el.innerHTML = face;
  $("timer").querySelector("span").textContent =
    e.current !== null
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
  const paused = restMode === "paused";
  const waitLabel = "Перерыв после 10 секунд бездействия" + " · " + display;
  $("timer").setAttribute("aria-label", paused ? "Продолжить таймер" : waiting ? waitLabel : "Сегодня · " + display);
  const miniClock = widgetOnly && $("mini").querySelector(".miniClock");
  if (miniClock) {
    const idle = !shared && !paused && e.away && e.current === null && !e.outside;
    const progress = idle ? e.idle_progress : null;
    miniClock.classList.toggle("idlePause", !!idle);
    miniClock.classList.toggle("idleReset", progress === 100);
    miniClock.style.setProperty("--idle-fill", (progress ?? 0) + "%");
    const label = progress === 100 ? "Новый цикл" : "Пауза";
    miniClock.setAttribute("aria-label", paused ? "Продолжить таймер" : idle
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
    restMode = n;
    document.body.dataset.rest = n;
    bridge("rhythm", { mode: n });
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
    "Ритм работы",
    durationPanel() +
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
      "</select></label>" +
      '<label class="field">Отдых, мин<input id="restLength" type="number" min="1" max="120" value="' +
      Math.max(1, Math.round(model.engine.cfg.duration[1] / 60)) +
      '"></label>',
    "settings",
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
    if (op === "refresh" && model) updatePanel(model);
    else if (op === "edit") {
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
