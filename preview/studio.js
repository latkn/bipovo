const $ = (id) => document.getElementById(id);
const shapes = {
  duplicate: "M8 8H20V21H8Z M4 16H3V3H15V4",
  downloadGrid: "M12 2V14M6 9L12 15L18 9M3 15V21H21V15",
  gear: "M9 3l1-2h4l1 2 3 2 3 0 2 4-2 2v3l2 2-2 4-3-1-3 2-1 2h-4l-1-2-3-2-3 1-2-4 2-2v-3L1 9l2-4h3z M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0",
  mic: "M9 5a3 3 0 0 1 6 0v7a3 3 0 0 1-6 0zM5 11v1a7 7 0 0 0 14 0v-1M12 19v3M9 22h6",
  audio: "M3 9h4l5-5v16l-5-5H3zM16 8q4 4 0 8m3-11q7 7 0 14",
  mute: "M3 9h4l5-5v16l-5-5H3zM16 9l6 6m0-6-6 6",
  widget: "M3 3h18v18H3zM10 12h8v6h-8z",
  down: "M6 9l6 6 6-6",
  close: "M6 6l12 12M6 18 18 6",
  back: "M19 12H5m7-7-7 7 7 7",
  pause:"M8 5v14M16 5v14",
  time: "M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M12 6v6l4 2",
  check: "M4 13l5 5L20 6",
  edit: "M4 15 16 3l5 5L9 20l-6 1zM14 5l5 5",
  radio: "M9 9q-3 3 0 6m6-6q3 3 0 6M6 6q-6 6 0 12M18 6q6 6 0 12M12 12v.1",
  menu: "M5 12h.2M12 12h.2M19 12h.2",
  plus: "M4 12h16M12 4v16",
  drag: "M9 6h.1M15 6h.1M9 12h.1M15 12h.1M9 18h.1M15 18h.1",
  focus:
    "M2 9V4h5m10 0h5v5M2 15v5h5m10 0h5v-5M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0",
  people:
    "M2 20v-2a5 5 0 0 1 5-5h4a5 5 0 0 1 5 5v2M13 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0M17 3q7 4 0 8m1 3q5 1 4 6",
  paint:
    "M12 2C-1 2-2 22 11 22c5 0-2-7 5-7 10 0 7-13-4-13M7 10h.2M11 6h.2M16 8h.2",
  room: "M4 21V4h14v17M2 21h20M14 13h.2",
};
const icon = (k) =>
  '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="' +
  (k === "drag" || k === "menu" ? 3 : 1.9) +
  '" stroke-linecap="round" stroke-linejoin="round"><path d="' +
  shapes[k] +
  '"/></svg>';
const esc = (v) =>
  String(v)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const btn = (a, t, c = "", extra = "") =>
  '<button type="button" class="' +
  c +
  '" data-act="' +
  a +
  '" ' +
  extra +
  ">" +
  t +
  "</button>";
const tool = (a, i, t) =>
  btn(a, icon(i), "", 'title="' + t + '" aria-label="' + t + '"');
const choice = (a, t, on) =>
  btn(a, t, on ? "selected" : "", 'aria-pressed="' + on + '"');
const modes = {
  open: [
    "Доступен",
    "Слышу свой кабинет и общий эфир.",
    "audio",
  ],
  focus: ["Фокус", "Слышу только свой кабинет.", "focus"],
  meeting: [
    "На встрече",
    "Рация выключена. Таймер на паузе до смены статуса.",
    "mute",
  ],
  dnd: ["Не беспокоить", "Рация выключена. Если включён «Тук-тук», меня можно тихо позвать.", "mute"],
};
const me = {
  name: "Миша",
  emoji: "👋",
  text: "Я тут новенький",
  mode: "open",
  color: "#ffbb79",
  room: 0,
  mute: false,
};
const team = [
  me,
  {
    name: "Лера",
    emoji: "✨",
    text: "Рисую",
    mode: "open",
    color: "#c7b4ee",
    room: 0,
  },
  {
    name: "Саша",
    emoji: "💻",
    text: "Пишу код",
    mode: "focus",
    color: "#b3ddc2",
    room: 0,
  },
  {
    name: "Аня",
    emoji: "📞",
    text: "Созвон",
    mode: "meeting",
    color: "#ed9d86",
    room: 0,
  },
  {
    name: "Матвей",
    emoji: "🚀",
    text: "Релиз",
    away: true,
    mode: "open",
    color: "#97cced",
    room: 1,
  },
  {
    name: "Женя",
    emoji: "💡",
    text: "Есть идея",
    mode: "dnd",
    color: "#ffb18a",
    room: 1,
  },
  {
    name: "Ира",
    emoji: "☕",
    text: "Кофе готов!",
    away: true,
    receiveAway: true,
    mode: "open",
    color: "#efb6c8",
    room: 2,
  },
];
const rooms = ["Общая", "Продукт", "Кухня"];
function loadDay() {
  const date = new Date().toDateString();
  try {
    const entry = JSON.parse(localStorage.getItem("efir.demo.today"));
    if (
      entry?.date === date &&
      Number.isSafeInteger(entry.count) &&
      Number.isSafeInteger(entry.minutes)
    )
      return entry;
  } catch {}
  return { date, count: 0, minutes: 0 };
}
let day = loadDay(),
  sessionMinutes = 25;
try {
  const saved = Number(localStorage.getItem("efir.sessionMinutes"));
  if (Number.isInteger(saved) && saved >= 1 && saved <= 180)
    sessionMinutes = saved;
} catch {}
let sizeMode="normal", restMode="normal", frozenAt=0, due=0, reminderTick, nextNotice=0;
try {
  restMode=localStorage.getItem("efir.restMode")||restMode;
  sizeMode=localStorage.getItem("efir.widgetSize")||sizeMode;
  if(localStorage.getItem("efir.quietRest")==="1")restMode="quiet";
  if(!["normal","quiet","paused"].includes(restMode))restMode="normal";
  if(restMode==="paused")frozenAt=Date.now();
} catch {}
let remaining = sessionMinutes * 60;
function storeDay() {
  try {
    localStorage.setItem("efir.demo.today", JSON.stringify(day));
  } catch {}
}
function checkDate() {
  if (day.date === new Date().toDateString()) return;
  day = loadDay();
  storeDay();
  if ($("popup").open && $("todayStats")) today();
}
function midnight() {
  const tomorrow = new Date();
  tomorrow.setHours(24, 0, 0, 0);
  setTimeout(
    () => {
      checkDate();
      midnight();
    },
    Math.max(100, tomorrow - Date.now() + 50),
  );
}
storeDay();
midnight();
window.addEventListener("focus", checkDate);
document.addEventListener("visibilitychange", checkDate);
function setDuration(n) {
  if (!Number.isInteger(n) || n < 1 || n > 180 || n === sessionMinutes) return;
  sessionMinutes = n;
  remaining = n * 60;
  demo = 0;
  me.away = false;
  try {
    localStorage.setItem("efir.sessionMinutes", String(n));
  } catch {}
  draw();
}
function today() {
  checkDate();
  const total =
    (day.minutes >= 60 ? Math.floor(day.minutes / 60) + " ч " : "") +
    ((day.minutes % 60) + " мин");
  const hint = !day.count
    ? "Первая сессия ещё впереди"
    : day.count % 4 === 0
      ? "Пора отдохнуть подольше"
      : "Самое время размяться";
  show(
    "Сегодня",
    modePicker() + `<section id="todayStats">
 <div class="dailyDate">${new Date().toLocaleDateString("ru-RU", { weekday: "long", day: "numeric", month: "long" })}</div>
 <div class="dailyScore"><div><strong id="dailyCount">${day.count}</strong>Сессий завершено</div><div><strong>${total}</strong>В этих сессиях</div></div>
 <div class="dailyHint">${computer({ ...me, mode: "open", receiveAway: false, away: day.count > 0 })}<div><b>${hint}</b><div class="stamps">${[1, 2, 3, 4].map((i) => '<i class="' + (i <= (day.count ? ((day.count - 1) % 4) + 1 : 0) ? "lit" : "") + '"></i>').join("")}</div><small>После четырёх сессий — длинный перерыв.</small></div></div>
 </section>` +
      '<p class="hint">Только на этом устройстве. В полночь счётчики обнулятся.</p>',
  );
}
function durationPanel() {
  return (
    '<div class="group">Рабочая сессия</div><div class="options duration">' +
    [15, 25, 45, 50, 60]
      .map((n) => choice("duration:" + n, n + " мин", n === sessionMinutes))
      .join("") +
    '</div><label class="field">Свой интервал, мин<input type="number" min="1" max="180" step="1" required id="duration" value="' +
    sessionMinutes +
    '"></label><small>От 1 до 180 минут. При смене интервала таймер начнёт отсчёт заново.</small><div class="group">Если я отошёл</div>'
  );
}
let channel = "room",
  tx = false,
  demo = 0,
  pause = 30,
  reset = 120,
  light = "system",
  tone = "pine",
  draft,
  volume = 75,
  toastTimer;
const system = matchMedia("(prefers-color-scheme: dark)");
let retroUI = true;
const glyphs = {
  "−": [0, 0, 0, 31, 0, 0, 0],
  Ё: [10,0,31,16,30,16,31],
  0: [14, 17, 17, 17, 17, 17, 14],
  1: [4, 12, 4, 4, 4, 4, 14],
  2: [14, 17, 1, 2, 4, 8, 31],
  3: [30, 1, 1, 14, 1, 1, 30],
  4: [2, 6, 10, 18, 31, 2, 2],
  5: [31, 16, 16, 30, 1, 1, 30],
  6: [14, 16, 16, 30, 17, 17, 14],
  7: [31, 1, 2, 4, 8, 8, 8],
  8: [14, 17, 17, 14, 17, 17, 14],
  9: [14, 17, 17, 15, 1, 1, 14],
  ":": [0, 4, 4, 0, 4, 4, 0],
  А: [14, 17, 17, 31, 17, 17, 17],
  Б: [31, 16, 16, 30, 17, 17, 30],
  В: [30, 17, 17, 30, 17, 17, 30],
  Г: [31, 16, 16, 16, 16, 16, 16],
  Д: [6, 10, 10, 10, 10, 31, 17],
  Е: [31, 16, 16, 30, 16, 16, 31],
  З: [14, 17, 1, 6, 1, 17, 14],
  И: [17, 17, 19, 21, 25, 17, 17],
  Й: [10, 4, 17, 19, 21, 25, 17],
  К: [17, 18, 20, 24, 20, 18, 17],
  Л: [7, 9, 9, 9, 9, 9, 17],
  М: [17, 27, 21, 21, 17, 17, 17],
  Н: [17, 17, 17, 31, 17, 17, 17],
  О: [14, 17, 17, 17, 17, 17, 14],
  П: [31, 17, 17, 17, 17, 17, 17],
  Р: [30, 17, 17, 30, 16, 16, 16],
  С: [15, 16, 16, 16, 16, 16, 15],
  Т: [31, 4, 4, 4, 4, 4, 4],
  У: [17, 17, 17, 15, 1, 1, 14],
  Ф: [4, 14, 21, 21, 21, 14, 4],
  Ц: [18, 18, 18, 18, 18, 31, 1],
  Ч: [17, 17, 17, 15, 1, 1, 1],
  Ш: [21, 21, 21, 21, 21, 21, 31],
  Ы: [17, 17, 17, 25, 21, 21, 25],
  Ь: [16, 16, 16, 30, 17, 17, 30],
  Я: [15, 17, 17, 15, 5, 9, 17],
  " ": [],
};
function heading(title) {
  const letters = [...title.toUpperCase()];
  if (!retroUI || (letters.length > 19 && title !== "Деревня удалёнщиков") || letters.some((c) => !glyphs[c]))
    return esc(title);
  let path = "",
    width = 0;
  for (const c of letters) {
    glyphs[c].forEach((row, y) => {
      for (let x = 0; x < 5; x++)
        if (row & (16 >> x)) path += "M" + (width + x) + " " + y + "h1v1h-1z";
    });
    width += c === " " ? 4 : 6;
  }
  return (
    '<svg class="bitmap" role="img" aria-label="' +
    esc(title) +
    '" viewBox="0 0 ' +
    width +
    ' 7" width="' +
    width * 2 +
    '" fill="currentColor" shape-rendering="crispEdges"><path d="' +
    path +
    '"/></svg>'
  );
}
function theme() {
  document.documentElement.classList.toggle("retroUI", retroUI);
  document.documentElement.dataset.tone = tone;
  document.documentElement.classList.toggle(
    "dark",
    light === "dark" || (light === "system" && system.matches),
  );
}
system.onchange = theme;
let resumeMode = "open";
function radioHint() {
  return me.mode === "meeting"
    ? "Изменить режим встречи"
    : silent(me)
      ? "Включить рацию · " + modes[resumeMode][0]
      : "Выключить рацию · Не беспокоить";
}
function toggleRadio() {
  clearMini();
  if (stopped(me)) {
    me.mode = resumeMode;
    if (!volume) volume = 75;
  } else {
    resumeMode = me.mode;
    me.mode = "dnd";
    channel = "room";
  }
  draw();
}
function stopped(p) {
  return ["meeting", "dnd"].includes(p.mode);
}
function silent(p) {
  return p.offline || stopped(p) || p.mute;
}
try {
  me.receiveAway = localStorage.getItem("efir.receiveAway") === "true";
} catch {}
function awayReceiver(p) {
  return p.away && !p.onBreak && p.receiveAway && !silent(p);
}
function listening(p) {
  return (
    p !== me &&
    !silent(p) &&
    (!p.away || awayReceiver(p)) &&
    (channel === "hall" ? p.mode === "open" : p.room === me.room)
  );
}
function label(p) {
  if (p.offline) return "Нет связи";
  if (p.onBreak) return "На перерыве";
  return p === me && tx
    ? "В эфире"
    : p.away
      ? awayReceiver(p)
        ? "Отошёл · слушает"
        : "Отошёл"
      : stopped(p) || p.mode === "focus"
        ? modes[p.mode][0]
        : p.mute
          ? "Звук выключен"
          : "За компьютером";
}
function status(p) {
  return p.text || presets.get(p.emoji) || "Мой статус";
}
function clock() {
  let s =
    reset && demo >= reset
      ? sessionMinutes * 60
      : Math.max(0, remaining - Math.min(demo, pause));
  return (
    String(Math.floor(s / 60)).padStart(2, "0") +
    ":" +
    String(s % 60).padStart(2, "0")
  );
}
const reception = `<g class="reception" stroke="none" fill="#211c39">
<path d="M86 14V7h3V4h3V1h2v-3h2v-3h2v-3h2v-8h8v8h-4v4h-2v3h-2v3h-2v3h-2v2h4v7Z"/>
<path fill="#bde3f8" d="M92 6V3h2V0h2v-3h2v-3h2v-3h2v4h-2v3h-2v3h-2v3h-2v2Z"/>
<path fill="#ffb663" d="M88 9h10v3H88zM90 6h6v3h-6z"/>
<path fill="#ff725b" d="M100-15h8v6h-8z"/><path fill="#fff5a2" d="M102-15h4v4h-4z"/>
<g class="soundArcs" fill="none" stroke-width="3"><path stroke="#94ffde" d="M97-17h-3v10h3M111-17h3v10h-3"/><path stroke="#ffdf87" d="M91-20h-3v16h3M117-20h3v16h-3"/></g></g>`;
const accessories = {
  open: "",
  focus:
    '<path fill="#ffdc64" stroke="#8b5a27" stroke-width="1" d="M99 6h4v6h6v4h-6v6h-4v-6h-6v-4h6z"/>',
  meeting:
    '<g class="callSet" stroke="#18283b"><path stroke-width="7" d="M17 40V21h4v-8h8V8h66v5h8v8h4v19"/><path stroke="#647994" d="M17 40V21h4v-8h8V8h66v5h8v8h4v19"/><path fill="#465975" d="M12 32h14v25H12zM98 32h14v25H98z"/><path stroke="#acc1d9" d="M16 37v11m86-11v11"/><path stroke-width="5" d="M106 54v9h-5v4H78"/><rect x="68" y="62" width="14" height="9" fill="#ff715f"/></g>',
  dnd: '<path fill="#e84561" stroke="#842642" stroke-width="2" d="M93 8h14v4h4v14h-4v4H93v-4h-4V12h4z"/><path stroke="white" stroke-width="4" d="M94 19h12"/>',
};
// Only instantaneous levels and a short display trail, never audio samples.
const voiceTrails = new Map();
// A single voice level opens both halves of the mouth at once.
const mouthShape = [.25, .6, .85, 1, .85, .6, .25];
function voiceBarHeight(amplitude = 0) {
  return 2 + Math.round(8 * amplitude);
}
function voiceBarPath(i, amplitude) {
  const h = voiceBarHeight(amplitude);
  return "M" + (50.5 + i * 4) + " " + (49 - h / 2) + "v" + h;
}
function talkingFace(id) {
  const levels = voiceTrails.get(id)?.values;
  return '<path d="M49 34v6M75 34v6"/><path stroke="#ffb38f" stroke-width="2.5" d="M43 44h5M76 44h5"/>' +
    '<g stroke-width="3" stroke-linecap="butt" data-voice-id="' + esc(id) + '">' +
    Array.from({length:7},(_,i)=>'<path class="bar" d="' + voiceBarPath(i,levels?.[i]) + '"/>').join("") + '</g>';
}
function paintVoice(id, level) {
  const local = id === "__microphone";
  const v = Math.min(1, Math.sqrt(Math.max(0, level - .012) * 1.65));
  const trail = voiceTrails.get(id) || {values:Array(7).fill(0)};
  clearTimeout(trail.expiry);
  if (!v) {
    trail.values.fill(0);
    voiceTrails.delete(id);
  } else {
    for(let i=0;i<mouthShape.length;i++)trail.values[i]=v*mouthShape[i];
    trail.expiry = setTimeout(()=>paintVoice(id,0), 240);
    voiceTrails.set(id,trail);
  }
  if(local)$("ptt").style.setProperty("--voice",Math.round(v*100)+"%");
  for(const group of document.querySelectorAll("[data-voice-id]")){
    if(group.dataset.voiceId!==id)continue;
    group.querySelectorAll(".bar,i").forEach((bar,i)=>{
      const amplitude=trail.values[i];
      if(bar.localName==="i")bar.style.height=(2+Math.round(12*amplitude))+"px";
      else {
        const path=voiceBarPath(i,amplitude);
        if(bar.getAttribute("d")!==path)bar.setAttribute("d",path);
      }
    });
  }
}
const idleFace = '<g class="idleFace" stroke="#99b7ca" stroke-width="3">'+
  '<path d="M43 39h10m16 0h10M50 41v2m26-2v2M58 50h6"/>'+
  '<path stroke="#b6d6de" d="M68 29h.5m6 0h.5m6 0h.5"/></g>';
const breakFace = '<g class="breakFace" stroke="#ffdfa1" stroke-width="3">'+
  '<path d="M39 37v2h3v2h4v-2h3v-2m9 0v2h3v2h4v-2h3v-2M49 46v3h9v-3"/>'+
  '<path stroke="#fb937f" stroke-width="2" d="M38 44h5m21 0h4"/>'+
  '<g fill="#ffce71" stroke="none"><path d="M71 41h13v9h-2v2h-9v-2h-2z"/>'+
  '<path fill="#fff3cd" d="M71 41h13v2H71zm-1 12h16v2H70z"/></g>'+
  '<path stroke="#ffce71" stroke-width="2" d="M84 43h4v5h-4"/>'+
  '<path class="teaSteam" stroke="#fff1d2" stroke-width="2" d="M75 37v-3h-2v-3m8 6v-3h-2v-5"/></g>';
function computer(p) {
  const live = p === me && tx;
  let face = live
    ? talkingFace(p===me?"__microphone":p.id||"")
    : p.onBreak ? breakFace
    : p.away ? idleFace
      : p.mode === "focus"
        ? '<g class="shades"><path fill="#11182c" stroke="#96dfff" stroke-width="2" d="M35 32h54v4h-3v9h-3v3H68v-3h-3v-9h-6v9h-3v3H41v-3h-3v-9h-3z"/><path stroke="white" stroke-width="2" d="M43 40v-3h3m25 3v-3h3"/><path stroke-width="2" d="M59 52h6"/></g>'
        : p.mode === "meeting"
          ? '<path d="M48 33v5m28-5v5"/><path stroke="#ffd19e" d="M59 45h6v5h-6z"/>'
          : p.mode === "dnd"
            ? '<path stroke="#ffb99b" d="M43 39h10m18 0h10M59 49h6"/>'
            : '<path d="M49 34v6M75 34v6M56 45v3h12v-3"/><path stroke="#ffb38f" stroke-width="2.5" d="M43 44h5M76 44h5"/>';
  if (p.offline)
    face =
      '<g class="disconnected" fill="#ffb483" stroke="none"><path d="M43 30h4v4h4v-4h4v4h-4v4h4v4h-4v-4h-4v4h-4v-4h4v-4h-4zM69 30h4v4h4v-4h4v4h-4v4h4v4h-4v-4h-4v4h-4v-4h4v-4h-4zM54 49h4v-3h8v3h4v4h-4v-3h-8v3h-4z"/></g>';
  const hears =
    (tx && listening(p)) ||
    (p === me && !tx && !silent(p) && team.some(other=>other.speaking && other.room===me.room)) ||
    (p === me && miniEvent?.kind === "voice" && awayReceiver(p));
  if (!live && hears && !p.away && p.mode === "open")
    face =
      '<g class="listenFace" stroke="none" fill="#acffda"><path d="M47 32h6v10h-6zM71 32h6v10h-6zM57 45h3v2h4v-2h3v3h-2v2h-6v-2h-2z"/><path fill="#fffbed" d="M47 32h3v3h-3zM71 32h3v3h-3z"/><path fill="#ffac94" d="M43 44h7v3h-7zM74 44h7v3h-7z"/></g>';
  return (
    '<svg class="machine" aria-hidden="true" viewBox="0 0 124 98" fill="none" shape-rendering="crispEdges" stroke="#20343d" stroke-width="3" stroke-linecap="square" stroke-linejoin="miter"><path d="M37 69h50v12H37z" fill="#8a8171"/><path d="M28 12h68v4h6v56h-6v4H28v-4h-6V16h6z" fill="' +
    p.color +
    '"/><path d="M27 21v-4h67" stroke="#fff" opacity=".65"/><path d="M26 68h5v4h62v-4h5V21" stroke="#58301e" opacity=".23" stroke-width="4"/><path d="M35 21h54v4h5v30h-5v4H35v-4h-5V25h5z" fill="' +
    (p.onBreak && !p.offline ? "#4b3041" : p.away && !live ? "#101e24" : "#203a40") +
    '"/><path d="M35 32v-6h20" stroke="#fff" opacity=".15"/><g stroke="#acffda" stroke-width="4">' +
    face +
    '</g><path d="M34 65v2m6-2v2m6-2v2"/><rect x="83" y="63" width="8" height="6" fill="' +
    (live
      ? "#ff634a"
      : p.onBreak && !p.offline ? "#ffcc67"
      : p.away
        ? "#aab4b8"
        : silent(p)
          ? "#ff955b"
          : "#65faab") +
    '" stroke-width="1.7"/><path d="M28 80h68v5h5v8H23v-8h5z" fill="#f3e3c8"/><path d="M22 90h80M30 85h64" stroke-width="1.6" stroke-dasharray="4 3"/>' +
    (hears
      ? reception
      : awayReceiver(p)
        ? '<g class="standby">' + reception + "</g>"
        : p.offline || p.away || live
          ? ""
          : accessories[p.mode]) +
    "</svg>"
  );
}
let miniEvent = null,
  miniTimeout,
  demoTimeout;
function moodButton(p, i) {
  return btn(
    i === 0 ? "person:0" : "read:" + i,
    "<span>" + badge(p.emoji) + esc(status(p)) + "</span>" + badge("👋"),
    "mood",
    'aria-label="' + esc(status(p)) + '"',
  );
}
let openedMood, moodTimeout;
function hideMood() {
  clearTimeout(moodTimeout);
  if (!openedMood) return;
  $("desks").parentElement.style.removeProperty("--rise");
  openedMood.classList.remove("reading");
  openedMood.setAttribute("aria-expanded", "false");
  openedMood = null;
}
function readMood(button) {
  const same = openedMood === button;
  hideMood();
  const text = button.querySelector("span");
  if (same || text.scrollWidth <= text.clientWidth + 1) return;
  openedMood = button;
  button.classList.add("reading");
  $("desks").parentElement.style.setProperty(
    "--rise",
    Math.max(0, button.offsetHeight - 56) + "px",
  );
  button.setAttribute("aria-expanded", "true");
  moodTimeout = setTimeout(hideMood, 5500);
}
document.addEventListener("pointerdown", (e) => {
  if (!e.target.closest(".mood")) hideMood();
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") hideMood();
});

window.addEventListener("resize", hideMood);
document.addEventListener("scroll", hideMood, true);
function positionSignal(box) {
  const r = box.getBoundingClientRect();
  box.classList.toggle("fromTop", r.top < 96);
  box.style.setProperty(
    "--wave-side",
    r.left > innerWidth / 2 ? "-28px" : "calc(100% + 28px)",
  );
}
function renderMini() {
  const box = $("mini");
  if (box.hidden) return;
  box.dataset.size=sizeMode;
  const voice = miniEvent?.kind === "voice";
  const bars = '<span class="miniBars" aria-hidden="true" data-voice-id="'+
    (tx?"__microphone":esc(miniEvent?.id||""))+'">'+'<i style="height:2px"></i>'.repeat(7)+'</span>';
  box.innerHTML =
    '<div class="miniKeys">' +
    tool("mute", silent(me) ? "mute" : "audio", radioHint()) +
    tool("mini", "close", "Закрыть виджет") +
    "</div>" +
    btn("office",computer(me),"miniMe",'aria-label="Открыть офис" title="Открыть офис"') +
    btn("person:0",me.emoji ? badge(me.emoji) : icon("paint"),"pin",'aria-label="Мой статус" title="Мой статус"') +
    '<button type="button" class="miniTalk" aria-label="Удерживай для передачи в эфир" aria-pressed="' +
    tx +
    '" aria-disabled="' +
    $("ptt").disabled +
    '" title="' +
    esc(
      $("ptt").disabled
        ? $("audience").textContent
        : "Удерживай · " + (channel === "hall" ? "Весь офис" : rooms[me.room]),
    ) +
    '">' +
    (sizeMode==="tiny"&&(tx||voice)?bars:icon("mic")) +
    (sizeMode==="tiny"?"":tx ? "Говорю" : channel === "hall" ? "Всем" : "В эфир") +
    "</button>" +
    '<button class="miniClock" data-act="office" title="Открыть офис"><strong>' +
    heading(clock()) +
    "</strong></button>" +
    (voice || tx
      ? '<div class="speakerTag" role="status">' +
        bars +
        (tx ? "Ты" : esc(miniEvent.name)) +
        "</div>"
      : "") +
    (miniEvent?.kind === "wave"
      ? '<div class="miniHello" role="status" aria-label="' +
        esc(miniEvent.name) +
        ' машет"><span class="hand">' +
        badge("👋") +
        "</span>" +
        esc(miniEvent.name) +
        "</div>"
      : "");
  box.insertAdjacentHTML("beforeend", '<button type="button" class="miniPause" data-act="rest:active" aria-label="Сделать перерыв"><svg aria-hidden="true" viewBox="0 0 18 18" shape-rendering="crispEdges"><path fill="#533047" d="M1 6h16v6h-4v2h-2v1h5v2H1v-2h3v-1H2V8H1z"/><path fill="#fff4cc" d="M3 7h9v6H4v-1H3zm10 1h2v2h-2z"/><path fill="#bc6448" d="M4 7h7v2H4z"/><path fill="#eca958" d="M4 11h7v2H4z"/><path class="steam" fill="#533047" d="M5 5V3H4V1h2v2h1v2zm4 0V3h1V1h2v2h-1v2z"/></svg></button>');
  positionSignal(box);
  if(due)paintDue();
  box.classList.toggle("incoming", voice);
  box.classList.toggle("quiet", silent(me));
  box.classList.toggle("paused", !!me.away);
}
function clearMini() {
  clearTimeout(miniTimeout);
  clearTimeout(demoTimeout);
  miniEvent = null;
}
function miniSignal(kind, p) {
  if (
    $("mini").hidden ||
    tx ||
    (me.away && (kind === "wave" || !awayReceiver(me))) ||
    p.room !== me.room ||
    p.away ||
    silent(p) ||
    silent(me) ||
    (kind === "wave" && me.mode !== "open")
  )
    return;
  clearTimeout(miniTimeout);
  miniEvent = { kind, name: p.name };
  if (me.away) people();
  else renderMini();
  miniTimeout = setTimeout(
    () => {
      miniEvent = null;
      if (me.away) people();
      else renderMini();
    },
    kind === "wave" ? 2200 : 3900,
  );
}
function miniDemo() {
  clearMini();
  renderMini();
  const peer = team.find(
    (p) =>
      p !== me &&
      p.room === me.room &&
      p.mode === "open" &&
      !p.away &&
      !silent(p),
  );
  if (!peer) return;
  miniSignal("wave", peer);
  demoTimeout = setTimeout(
    () => miniSignal("voice", peer),
    me.mode === "open" ? 2400 : 200,
  );
}
const voiceGaps = new Map();
function paintVoiceGaps(){
  const members=team.filter(p=>p.room===me.room);
  $("desks").querySelectorAll(".seat").forEach((seat,i)=>{
    const p=members[i],old=seat.querySelector(".voiceGap");
    if(!p||p===me||p.offline||!voiceGaps.has(p.id)){old?.remove();return}
    if(old)return;
    const badge=document.createElement("span");
    badge.className="voiceGap";
    badge.setAttribute("role","img");
    badge.title=document.documentElement.lang==="en"?"Incoming voice is breaking up":"Перебои входящего звука";
    badge.setAttribute("aria-label",badge.title);
    badge.innerHTML='<svg viewBox="0 0 16 14" shape-rendering="crispEdges" aria-hidden="true"><path fill="#342339" d="M2 0h12v1h1v1h1v9h-1v1h-1v1H9v1H7v-1H2v-1H1v-1H0V2h1V1h1z"/><path fill="#ffb452" d="M2 1h12v1h1v8h-1v1H2v-1H1V2h1z"/><path fill="#fff1a7" d="M2 1h12v1H2z"/><path fill="#482339" d="M3 8h2v2H3zm3-2h2v4H6zm3-2h2v6H9zm3-1h1v7h-1z"/><path fill="#ffb452" d="M5 8h2V7h2V6h2V5h2v3h-2v1H9v1H7v1H5z"/><path fill="#b33546" d="M3 9h2V8h2V7h2V6h2V5h2V4h1v2h-1v1h-2v1H9v1H7v1H5v1H3z"/></svg>';
    seat.append(badge);
  });
}
window.showVoiceGap=id=>{
  if(!id||!team.some(p=>p!==me&&p.room===me.room&&p.id===id))return;
  const previous=voiceGaps.get(id);
  clearTimeout(previous);
  voiceGaps.set(id,setTimeout(()=>{voiceGaps.delete(id);paintVoiceGaps()},3500));
  if(!previous)paintVoiceGaps();
};
function people() {
  hideMood();
  // Same visual seats on every client. DOM indices still map to team (self first).
  const seats = team.filter(p=>p.room===me.room).map(p=>p.id).sort();
  $("desks").innerHTML = team
    .map((p, i) => {
      if (p.room !== me.room) return "";
      const available = i && !p.offline && p.mode === "open" && !p.away;
      const name = i ? esc(p.name) : "Я";
      const device = available
        ? btn(
            "person:" + i,
            computer(p) + badge("👋"),
            "waveComputer",
            'aria-label="Помахать · ' + esc(p.name) + '"',
          )
        : computer(p);
      const mood = moodButton(p, i);
      const indicator = p.offline
        ? ""
        : silent(p)
          ? icon("mute")
          : '<i class="dot ' +
            (p.away ? "away" : p === me && tx ? "busy" : "") +
            '"></i>';
      const body =
        mood +
        (i
          ? device
          : '<div class="myDevice">'+device+'</div>') +
        "<b>" +
        name +
        "</b><small>" +
        indicator +
        label(p) +
        "</small>";
      const cls = "seat" + (tx && listening(p) ? " receiving" : "");
      return '<div style="order:' + seats.indexOf(p.id) + '" class="' + cls + '">' + body + "</div>";
    })
    .join("");
  window.paintBreakScreens?.();
  if(voiceGaps.size)paintVoiceGaps();
  renderMini();
  const timer = $("timer"),
    caption = me.away
      ? reset && demo >= reset
        ? "Новый цикл"
        : "Пауза"
      : "До перерыва";
  timer.classList.toggle("paused", !!me.away);
  timer.setAttribute(
    "aria-label",
    caption + " " + clock() + ". Статистика за сегодня",
  );
  timer.innerHTML =
    "<span>" + caption + "</span><strong>" + heading(clock()) + "</strong>";
  if(due)paintDue();
}
function draw() {
  document.body.classList.toggle("micMode", useMic);
  $("tools").innerHTML =
    tool("mute", silent(me) ? "mute" : "audio", radioHint()) +
    tool("mini", "widget", "Мини-виджет") +
    tool("settings", "gear", "Настройки");
  $("rooms").innerHTML = rooms
    .map((_, i) => {

      return btn(
        "room:" + i,
        roomScene(i) + "<strong>" + esc(symbols[i]===["🏡","🚀","🍕"][i]?rooms[i]:roomLabel(i)) + "</strong>",
        me.room === i ? "active" : "",
        'aria-pressed="' +
          (me.room === i) +
          '" title="' +
          esc(roomLabel(i)) +
          '"',
      );
    })
    .join("");
  $("rooms")
    .querySelector(".active")
    .scrollIntoView({ block: "nearest", inline: "nearest" });
  const hall = channel === "hall";
  const listeners = team.filter(listening);
  const names = listeners.map((p) => p.name).join(", ");
  $("tuning").innerHTML =
    choice("channel:room", icon("room") + "Только здесь", !hall) +
    (me.mode === "open"
      ? choice("channel:hall", icon("radio") + "Весь офис", hall)
      : "");
  window.renderRadioBell?.();
  $("tuning").parentElement.classList.toggle("broadcast", hall);
  $("audience").textContent = me.away
    ? "Ты отошёл"
    : stopped(me)
      ? modes[me.mode][0]
      : me.mute
        ? "Рация выключена"
        : names
          ? ""
          : hall
            ? "Сейчас никто не услышит"
            : me.mode === "focus"
              ? "Здесь никто не услышит. Выбери другой кабинет"
              : "Здесь никто не услышит. Попробуй «Весь офис»";
  $("ptt").disabled = silent(me) || !!me.away || !names;
  $("ptt").innerHTML =
    icon("mic") +
    "<span>" +
    (hall ? "Всему офису" : "В эфир · «" + esc(rooms[me.room]) + "»") +
    "</span>";
  $("caption").textContent = me.away
    ? "Вернись к компьютеру, чтобы говорить"
    : stopped(me)
      ? "Нажми на свой компьютер, чтобы сменить статус"
      : me.mute
        ? "Включи звук вверху, чтобы говорить"
        : !names
          ? "Передача недоступна"
          : hall
            ? "Удерживай для одной реплики · Потом снова свой кабинет"
            : "Удерживай, чтобы говорить";
  people();
  window.refreshRoomDecor?.();
}
let useMic = false,
  audioSession;
function chooseMeter() {
  show(
    "Звуковая волна",
    action(
      "source:demo",
      "radio",
      "Без микрофона",
      "Пример волны без доступа к микрофону.",
      !useMic,
    ) +
      action(
        "source:mic",
        "mic",
        "От микрофона",
        "При удержании кнопки передачи браузер запросит микрофон. Волна меняется вместе с громкостью твоего голоса.",
        useMic,
      ) +
      '<div class="block hint">Звук обрабатывается только на этом устройстве. Ничего не записывается и не отправляется. Отпусти кнопку, чтобы выключить микрофон.</div>',
  );
}
function disposeMeter() {
  const session = audioSession;
  audioSession = undefined;
  if (!session) return;
  cancelAnimationFrame(session.frame);
  session.stream?.getTracks().forEach((t) => t.stop());
  if (session.ctx) void session.ctx.close().catch(() => {});
}
async function meter() {
  const session = (audioSession = {});
  let previous = 0;
  try {
    session.ctx = new AudioContext();
    const ctx = session.ctx;
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: false,
      },
      video: false,
    });
    if (audioSession !== session) {
      stream.getTracks().forEach((t) => t.stop());
      return;
    }
    session.stream = stream;
    const track = stream.getAudioTracks()[0];
    track.onended = track.onmute = () => {
      if (audioSession === session) stop();
    };
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 1024;
    ctx.createMediaStreamSource(stream).connect(analyser);
    await ctx.resume();
    if (audioSession !== session) return;
    $("caption").textContent = "Микрофон включён • Отпусти, чтобы выключить";
    const samples = new Float32Array(analyser.fftSize);
    const frame = (now) => {
      if (audioSession !== session) return;
      if (now - previous >= 38) {
        analyser.getFloatTimeDomainData(samples);
        let sum = 0;
        for (const v of samples) sum += v * v;
        const amplitude = Math.sqrt(sum / samples.length);
        paintVoice("__microphone",Math.min(1,amplitude*4));
        previous = now;
      }
      session.frame = requestAnimationFrame(frame);
    };
    frame(0);
  } catch {
    if (audioSession === session) {
      stop();
      notice(
        "Нет доступа к микрофону. Проверь разрешение браузера или выбери демо.",
      );
    }
  }
}

function stop() {
  if (!tx) return;
  heldKey = null;
  tx = false;
  channel = "room";
  paintVoice("__microphone",0);
  disposeMeter();
  $("ptt").classList.remove("active");
  draw();
}
function start() {
  if (tx || $("ptt").disabled || window.micTestActive?.()) return;
  clearMini();
  tx = true;
  document.querySelectorAll("#rooms button").forEach((el,i)=>{
    const count=team.filter(p=>p.room===i && listening(p)).length;
    if(count)el.insertAdjacentHTML("beforeend",'<i class="earmark" aria-label="Слушают: '+count+'">'+badge("🎧")+'</i>');
  });
  $("ptt").classList.add("active");
  $("ptt").innerHTML =
    icon("mic") +
    (channel === "hall" ? "Говорю всем" : "Говорю · " + esc(rooms[me.room]));
  $("caption").textContent = useMic
    ? "Подключаю микрофон…"
    : "Отпусти, чтобы закончить";
  people();
  if (useMic) void meter();
}
function notice(msg) {
  clearTimeout(toastTimer);
  $("toast").hidden = false;
  $("toast").textContent = msg;
  toastTimer = setTimeout(() => ($("toast").hidden = true), 2400);
}
function action(a, k, title, hint = "", active = false) {
  return btn(
    a,
    icon(k) +
      "<span>" +
      esc(title) +
      "<small>" +
      esc(hint) +
      "</small></span>" +
      (active ? icon("check") : ""),
    "action" + (active ? " selected" : ""),
  );
}
function dockStatus() {
  const d = $("popup");
  if (!d.open || !d.classList.contains("docked")) return;
  const r = $("mini").getBoundingClientRect(),
    w = d.offsetWidth,
    h = d.offsetHeight;
  const x = r.left >= w + 20 ? r.left - w - 10 : r.right + 10;
  d.style.left = Math.max(8, Math.min(innerWidth - w - 8, x)) + "px";
  d.style.top = Math.max(8, Math.min(innerHeight - h - 8, r.bottom - h)) + "px";
}
new ResizeObserver(dockStatus).observe($("popup"));
window.addEventListener("resize", () => requestAnimationFrame(dockStatus));
function show(title, body, back = "") {
  const d = $("popup");
  d.classList.toggle("personal",["Сегодня","Ритм работы","Проверить перерыв"].includes(title));
  $("content").innerHTML =
    '<div class="panelHead">' +
    (back ? tool(back, "back", "Назад") : "") +
    '<h2 class="grow" id="heading">' +
    heading(title) +
    "</h2>" +
    tool("close", "close", "Закрыть") +
    "</div>" +
    body;
  if (!d.open) d.showModal();
  d.scrollTop = 0;
  dockStatus();
}
const collection = {
  Настроение: [
    "🎧 В потоке",
    "💭 Задумался",
    "😊 Всё хорошо",
    "😁 Радуюсь",
    "⚡ Полон сил",
    "🫠 Плавлюсь",
    "😡 Злой",
    "😢 Грущу",
    "🪫 Устал",
    "🥱 Не выспался",
    "🤯 В шоке",
    "😕 В замешательстве",
    "😎 На чилле",
    "🦥 Сегодня медленно",
    "❤️ Влюблён",
    "🥳 Праздную",
    "🫥 Нет настроения",
    "😴 Засыпаю",
  ],
  Дела: [
    "✨ Рисую",
    "🚀 Запускаю",
    "💻 Работаю",
    "🤔 Думаю",
    "🪄 Вайбкодинг",
    "🎨 Творю",
    "🔥 Тушу пожар",
    "🎵 Слушаю музыку",
    "📚 Изучаю",
    "📞 На телефоне",
    "🎮 Играю",
    "🔍 Ищу",
    "🧠 Мозг компилируется",
    "🧪 Экспериментирую",
    "🧹 Разбираю завалы",
    "🧩 Собираю пазл",
    "🐙 Всё сразу",
    "🦉 Работаю допоздна",
  ],
  Отдых: [
    "🌿 На паузе",
    "☕ Пью кофе",
    "🍔 Кушаю",
    "🍵 Пью чай",
    "🚬 На перекуре",
    "🚶 Гуляю",
    "🚽 Уединился",
    "🐈 Глажу кота",
    "🤒 Болею",
    "🌴 Мысленно в отпуске",
    "🛋️ Отдыхаю",
    "🚗 В пути",
    "🍺 Расслабляюсь",
    "💤 Сплю",
    "🏖️ Выходные",
    "🍕 Обедаю",
    "🪴 Расту потихоньку",
  ],
  Общение: [
    "💬 Хочу поболтать",
    "🛟 Нужна помощь",
    "💡 Есть идея",
    "🎉 Есть повод",
    "👂 Готов выслушать",
    "👋 Всем привет",
    "🌙 До завтра",
    "📻 Открыт для эфира",
    "🐝 Скучно одному",
    "🤝 Давайте вместе",
    "🛰️ На связи",
    "💌 Читаю почту",
    "🫶 Обнимаю",
    "🎙️ У микрофона",
    "🤫 Тихий час",
    "📝 На планёрке",
    "📼 Перематываю день",
    "💿 Ставлю пластинку",
    "🖥️ Я снова тут",
  ],
};
const categories = ["Частые", ...Object.keys(collection)];
const presets = new Map(
  Object.values(collection)
    .flat()
    .map((x) => [x.split(" ")[0], x.slice(x.indexOf(" ") + 1)]),
);
// Source coordinates in status.png (centre x, centre y, crop width).
const sprites = [
  [89, 98, 150],
  [249, 100, 145],
  [388, 97, 144],
  [531, 91, 141],
  [669, 96, 142],
  [815, 101, 132],
  [960, 92, 140],
  [1097, 97, 143],
  [1246, 91, 144],
  [85, 250, 151],
  [230, 245, 140],
  [369, 243, 137],
  [512, 250, 139],
  [656, 248, 137],
  [795, 247, 143],
  [946, 248, 143],
  [1094, 250, 140],
  [1240, 249, 139],
  [82, 405, 135],
  [225, 403, 139],
  [371, 402, 137],
  [509, 402, 139],
  [650, 398, 139],
  [795, 398, 144],
  [944, 404, 138],
  [1099, 403, 149],
  [1249, 405, 140],
  [81, 556, 149],
  [226, 558, 134],
  [368, 550, 142],
  [508, 562, 133],
  [654, 557, 141],
  [809, 557, 149],
  [953, 558, 138],
  [1099, 555, 150],
  [1257, 556, 139],
  [82, 703, 143],
  [225, 704, 136],
  [360, 701, 146],
  [507, 704, 129],
  [648, 701, 151],
  [797, 700, 140],
  [948, 703, 140],
  [1099, 697, 146],
  [1248, 696, 145],
  [88, 848, 150],
  [231, 850, 132],
  [367, 848, 137],
  [511, 843, 141],
  [652, 852, 145],
  [810, 852, 153],
  [960, 845, 138],
  [1102, 842, 134],
  [1246, 841, 144],
  [77, 983, 132],
  [215, 982, 134],
  [357, 980, 132],
  [499, 979, 142],
  [640, 983, 131],
  [784, 983, 140],
  [930, 984, 143],
  [1088, 982, 138],
  [1241, 984, 154],
  [84, 1109, 151],
  [228, 1109, 133],
  [369, 1110, 134],
  [508, 1112, 129],
  [635, 1110, 123],
  [776, 1111, 148],
  [936, 1115, 155],
  [1087, 1114, 134],
  [1235, 1110, 150],
];
const badgeMap = new Map(
  Array.from(
    "🎧🍕✨🚀💭🌿☕💻📞🫠🔥💡🪫🐈👋🪄😊😁⚡😡😢🥱🤯😕😎🦥❤🥳🫥😴🤔🎨🎵📚🎮🔍🧠🧪🧹🧩🐙🦉🍔🍵🚬🚶🚽🤒🌴🛋🚗🍺💤🏖🪴💬🛟🎉👂🌙📻🐝🤝🛰💌🫶🎙🤫📝📼💿🖥",
    (key, i) => [key, sprites[i]],
  ),
);
const retro = [
  [88, 91, 150],
  [251, 94, 142],
  [388, 94, 142],
  [530, 87, 139],
  [665, 92, 147],
  [810, 92, 128],
  [949, 86, 138],
  [1089, 93, 145],
  [1244, 93, 156],
  [85, 248, 144],
  [225, 245, 140],
  [365, 249, 136],
  [504, 248, 136],
  [656, 251, 146],
  [802, 246, 140],
  [947, 250, 141],
  [1094, 250, 141],
  [1249, 247, 153],
  [73, 402, 137],
  [211, 408, 134],
  [356, 405, 148],
  [504, 403, 145],
  [657, 401, 155],
  [797, 405, 134],
  [942, 405, 157],
  [1097, 409, 144],
  [1248, 407, 143],
  [77, 554, 140],
  [218, 555, 149],
  [371, 556, 145],
  [512, 554, 135],
  [657, 559, 146],
  [797, 554, 130],
  [942, 556, 150],
  [1103, 553, 158],
  [1253, 554, 140],
  [77, 700, 140],
  [221, 696, 132],
  [352, 695, 134],
  [486, 695, 133],
  [633, 696, 155],
  [788, 695, 141],
  [934, 699, 144],
  [1091, 694, 151],
  [1245, 690, 155],
  [80, 825, 139],
  [222, 833, 140],
  [353, 830, 128],
  [478, 828, 144],
  [635, 834, 157],
  [798, 833, 159],
  [950, 829, 132],
  [1100, 829, 157],
  [1251, 829, 143],
  [78, 964, 145],
  [221, 970, 136],
  [364, 969, 139],
  [507, 967, 143],
  [640, 966, 131],
  [781, 964, 143],
  [932, 966, 153],
  [1087, 964, 133],
  [1241, 970, 158],
  [83, 1095, 156],
  [235, 1106, 136],
  [376, 1105, 136],
  [505, 1106, 130],
  [628, 1103, 126],
  [767, 1108, 145],
  [923, 1110, 148],
  [1075, 1105, 144],
  [1236, 1102, 163],
];
const retroMap = new Map([...badgeMap.keys()].map((k, i) => [k, retro[i]]));
const cute = [
  [94, 101, 161],
  [258, 106, 144],
  [403, 99, 148],
  [543, 99, 149],
  [687, 103, 143],
  [825, 109, 128],
  [961, 102, 140],
  [1095, 102, 132],
  [1245, 102, 153],
  [84, 259, 149],
  [240, 259, 143],
  [381, 260, 134],
  [517, 260, 131],
  [668, 259, 156],
  [820, 260, 132],
  [958, 260, 131],
  [1101, 264, 139],
  [1243, 261, 149],
  [78, 415, 135],
  [219, 417, 135],
  [366, 421, 146],
  [519, 417, 149],
  [668, 420, 148],
  [804, 421, 126],
  [936, 426, 154],
  [1095, 424, 154],
  [1247, 422, 141],
  [80, 564, 143],
  [221, 566, 143],
  [371, 568, 147],
  [510, 566, 141],
  [662, 570, 155],
  [807, 568, 130],
  [956, 572, 147],
  [1114, 571, 154],
  [1255, 567, 128],
  [82, 717, 150],
  [229, 712, 143],
  [359, 714, 125],
  [502, 716, 135],
  [650, 710, 154],
  [802, 714, 141],
  [953, 712, 138],
  [1102, 716, 137],
  [1241, 709, 142],
  [80, 852, 147],
  [229, 857, 134],
  [355, 855, 121],
  [494, 851, 147],
  [656, 857, 161],
  [818, 854, 147],
  [959, 852, 125],
  [1103, 856, 148],
  [1247, 850, 142],
  [82, 983, 148],
  [227, 986, 134],
  [365, 984, 135],
  [511, 983, 139],
  [644, 981, 127],
  [790, 983, 131],
  [944, 983, 141],
  [1094, 985, 143],
  [1246, 986, 149],
  [87, 1111, 157],
  [240, 1115, 135],
  [381, 1112, 137],
  [523, 1112, 127],
  [654, 1111, 126],
  [797, 1110, 134],
  [949, 1119, 146],
  [1101, 1111, 138],
  [1245, 1110, 142],
];
const cuteMap = new Map([...badgeMap.keys()].map((k, i) => [k, cute[i]]));
me.pack = "retro";
function badge(key, pack = me.pack) {
  if (!key) return "";
  const sheet = imports.get(pack);
  if (sheet) {
    const i = [...badgeMap.keys()].indexOf(key.replaceAll("\uFE0F", ""));
    if (i >= 0 && i < sheet.cols * sheet.rows) return sheetBadge(sheet, i);
    pack = "cute";
  }
  const [x, y, w] = (
    pack === "cute" ? cuteMap : pack === "retro" ? retroMap : badgeMap
  ).get(key.replaceAll("\uFE0F", ""));
  return (
    '<i class="pixel ' +
    pack +
    '" aria-hidden="true" style="background-size:' +
    133000 / w +
    "%;background-position:" +
    (100 * (x - w / 2)) / (1330 - w) +
    "% " +
    (100 * (y - w / 2)) / (1182 - w) +
    '%"></i>'
  );
}
let tab = 0;
const customLabels = new Map();
function captionId(pack, key) {
  return "efir.caption.v2." + (imports.get(pack)?.uid || pack) + "." + key;
}
function captionFor(key, pack = draft.pack) {
  const id = captionId(pack, key);
  if (!customLabels.has(id)) {
    try {
      let saved = localStorage.getItem(id);
      if (saved === null && pack === "cute")
        saved = localStorage.getItem("efir.caption." + key);
      customLabels.set(id, saved || "");
    } catch {}
  }
  return customLabels.get(id) || presets.get(key) || "";
}
function keepCaption() {
  if (!draft.edited || !draft.emoji) return;
  const key = draft.emoji,
    id = captionId(draft.pack, key),
    value = draft.text.trim();
  customLabels.set(id, value === presets.get(key) ? "" : value);
  try {
    localStorage.setItem(id, customLabels.get(id));
  } catch {
    notice("Подпись сохранена только в этой вкладке");
  }
  draft.text = captionFor(key);
  draft.edited = false;
}
function switchPack(id) {
  keepCaption();
  draft.pack = id;
  if (draft.emoji) draft.text = captionFor(draft.emoji);
}
const counts = new Map();
try {
  const data = JSON.parse(localStorage.getItem("efir.frequent") || "{}");
  for (const key of presets.keys())
    if (Number.isSafeInteger(data[key]) && data[key] > 0)
      counts.set(key, data[key]);
} catch {}
function countChoice(key) {
  counts.set(key, (counts.get(key) || 0) + 1);
  try {
    localStorage.setItem(
      "efir.frequent",
      JSON.stringify(Object.fromEntries(counts)),
    );
  } catch {}
}
function picks() {
  const frequent = [...counts.keys()]
    .sort((a, b) => counts.get(b) - counts.get(a))
    .slice(0, 16);
  if (!tab && !frequent.length) tab = 1;
  return (
    '<div class="moodTabs">' +
    categories
      .map((name, i) =>
        !i && !frequent.length ? "" : choice("tab:" + i, name, tab === i),
      )
      .join("") +
    '</div><div class="palette">' +
    (tab ? collection[categories[tab]] : frequent)
      .map((x) => {
        const e = x.split(" ")[0];
        return btn(
          "emoji:" + e,
          badge(e, draft.pack),
          e === draft.emoji ? "selected" : "",
          'title="' +
            esc(captionFor(e)) +
            '" aria-label="' +
            esc(captionFor(e)) +
            '" aria-pressed="' +
            (e === draft.emoji) +
            '"',
        );
      })
      .join("") +
    "</div>"
  );
}
function modeArt(mode) {
  const [body, face, accent] = {
    open: ["#80e1b4", "M6 8h2v3H6zM14 8h2v3h-2zM9 11h1v1h2v-1h1v2H9z", ""],
    focus: [
      "#acb8ff",
      "M5 8h12v1h-1v3h-4V9h-2v3H6V9H5z",
      '<path fill="#ffd65d" d="M19 0h1v2h2v1h-2v2h-1V3h-2V2h2z"/>',
    ],
    meeting: [
      "#ffc379",
      "M6 8h2v2H6zM14 8h2v2h-2zM10 11h2v2h-2z",
      '<path fill="#34485c" d="M2 7V5h2V3h14v2h2v2h1v6h-3V6H4v7H1V7zM18 13v2h-5v-1h4v-1z"/><path fill="#ff755f" d="M12 13h3v2h-3z"/>',
    ],
    dnd: [
      "#ffa7bb",
      "M5 10h4v1H5zM13 10h4v1h-4zM10 12h2v1h-2z",
      '<path fill="#db3e53" d="M17 1h5v1h1v5h-1v1h-5V7h-1V2h1z"/><path fill="white" d="M17 4h5v1h-5z"/>',
    ],
  }[mode];
  return `<svg class="modeArt" aria-hidden="true" viewBox="0 0 24 20" shape-rendering="crispEdges">
 <path fill="#243342" d="M3 3h16v1h1v12h-1v1h-5v1h3v1H5v-1h3v-1H3v-1H2V4h1z"/>
 <path fill="${body}" d="M4 4h14v1h1v10h-1v1H4v-1H3V5h1z"/>
 <path fill="#203945" d="M5 6h12v8H5z"/>
 <path fill="#afffe4" d="${face}"/>
 <path fill="#fff" d="M4 4h10v1H4zM5 15h3v1H5z"/>
 <g class="charm">${accent}</g></svg>`;
}
function modeHint(mode) {
  const audio = me.mute && !stopped({ mode })
    ? "Звук выключен. Включи его кнопкой динамика."
    : modes[mode][1];
  return audio + " Все реакции для меня видны на мини-виджете.";
}
function edit() {
  show(
    "Мой статус",
    '<div class="field statusLine"><span id="currentEmoji">' +
      badge(draft.emoji || "💬", draft.pack) +
      '</span><input type="text" aria-label="Статус" id="message" maxlength="48" placeholder="Что у тебя нового?" value="' +
      esc(draft.text) +
      '">' +
      tool("clear", "close", "Очистить статус") +
      '</div><small class="labelHelp">Изменения сохранятся при закрытии. Пустое поле вернёт исходную подпись.</small><div class="packs">' +
      '<select aria-label="Коллекция статусов" id="packSelect">' +
      [...packNames]
        .map(
          ([id, name]) =>
            '<option value="' +
            id +
            '" ' +
            (draft.pack === id ? "selected" : "") +
            ">" +
            esc(name) +
            "</option>",
        )
        .join("") +
      "</select>" +
      btn("makePack", "+ Свой пак") +
      '</div><div id="picks">' +
      picks() +
      '</div>' + (!("mode" in draft) ? "" : '<div class="group">Как со мной связаться</div><div class="availability modeCards">' +
      Object.entries(modes)
        .map(([k, v]) =>
          choice("mode:" + k, modeArt(k) + v[0], draft.mode === k),
        )
        .join("") +
      '</div><small class="explain" aria-live="polite">' +
      esc(modeHint(draft.mode)) +
      "</small>"),
  );
  $("packSelect").onchange = (e) => {
    switchPack(e.target.value);
    edit();
    $("packSelect").focus();
  };
  $("message").onkeydown = (e) => {
    if (e.key !== "Enter" || e.isComposing || e.keyCode === 229) return;
    e.preventDefault();
    e.stopPropagation();
    close();
  };
  $("message").oninput = (e) => {
    draft.text = e.target.value;
    draft.edited = true;
  };
}
function editStatus() {
  draft = { pack: me.pack, emoji: me.emoji, text: me.text };
  if(typeof nativeAction==="undefined")draft.mode=me.mode;

  tab = 0;
  edit();
}
function prefs() {
  show(
    "Настройки",
    "<h3>Личные</h3>" +
      action("widgetSize","widget","Размер виджета",sizes[sizeMode]) +
      action("design", "paint", "Оформление", "Тема и цвет радиостудии") +
      action(
        "rhythm",
        "time",
        "Ритм работы",
        "Длительность сессии, пауза и сброс",
      ) +
      action(
        "sound",
        "audio",
        "Звук и доступность",
        "Рация, микрофон и горячие клавиши",
      ) +
      "<h3>Офис</h3>" +
      action(
        "manage",
        "room",
        "Кабинеты и доступ",
        "Приглашения, кабинеты и проверка связи",
      ) +
      '<div class="block hint">Это интерактивный макет. Все участники вымышлены. Сети и записи нет. Микрофон доступен только при выборе живой волны и удержании кнопки.</div>',
  );
  window.dispatchEvent(new Event("bipovo-settings"));
}
try {
  const color = localStorage.getItem("efir.case");
  if (/^#[0-9a-f]{6}$/i.test(color)) me.color = color;
} catch {}
function paintCase(color) {
  me.color = color;
  try {
    localStorage.setItem("efir.case", color);
  } catch {}
  $("casePreview").innerHTML = computer(me);
  $("caseColor").value = color;
  $("caseHex").textContent = color.toUpperCase();
  draw();
}
function design() {
  show(
    "Оформление",
    '<div class="caseEditor"><div id="casePreview">' +
      computer(me) +
      '</div><label for="caseColor">Мой компьютер<small id="caseHex">' +
      me.color.toUpperCase() +
      '</small></label><input id="caseColor" aria-label="Цвет корпуса" type="color" value="' +
      me.color +
      '"><button id="resetCase" title="Вернуть исходный цвет">Сбросить</button></div><div class="group">Интерфейс</div><div class="options">' +
      choice("ui:retro", "Ретро", retroUI) +
      choice("ui:soft", "Мягкий", !retroUI) +
      '</div><div class="group">Тема</div><div class="options">' +
      ["system", "light", "dark"]
        .map((l, i) =>
          choice(
            "light:" + l,
            ["Система", "Светлая", "Тёмная"][i],
            l === light,
          ),
        )
        .join("") +
      '</div><div class="group">Палитра студии</div><div class="options">' +
      [
        ["pine", "Хвоя", "#17685d"],
        ["berry", "Сирень", "#985782"],
        ["blue", "Море", "#4668a8"],
        ["honey", "Карамель", "#ad5834"],
        ["mint", "Мята", "#147d79"],
        ["rose", "Малина", "#a03456"],
        ["plum", "Черника", "#6049a6"],
        ["moss", "Олива", "#536421"],
        ["stone", "Графит", "#455568"],
        ["sunset", "Закат", "#ba512a"],
        ["lake", "Лагуна", "#006980"],
        ["cocoa", "Какао", "#795448"],
      ]
        .map(([k, n, c]) =>
          choice(
            "tone:" + k,
            '<i class="swatch" style="background:' + c + '"></i>' + n,
            k === tone,
          ),
        )
        .join("") +
      '</div><div class="actions">' +
      btn("close", "Готово", "primary") +
      "</div>",
    "settings",
  );
  $("caseColor").oninput = (e) => paintCase(e.target.value);
  $("resetCase").onclick = () => paintCase("#ffbb79");
}
function progress() {
  if (!me.away && demo >= pause) clearMini();
  me.away = demo >= pause;
  draw();
  $("progress").innerHTML =
    "<b>" +
    clock() +
    "</b> · " +
    (reset && demo >= reset
      ? "Новый цикл после отдыха"
      : me.away
        ? "Отошёл, таймер на паузе"
        : "За компьютером") +
    "<p>Без активности " +
    demo +
    " с</p>" +
    computer(me);
}
let rhythmBack = "settings";
function rhythm() {
  show(
    "Ритм работы",
    durationPanel() +
      '<label class="field">Пауза после<select id="pause">' +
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
      '</select></label><label class="field">Новый цикл после<select id="reset">' +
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
      '</select></label><small>Оба интервала считаются от последней активности. Длинная пауза сбрасывает таймер без зачёта сессии. Коллегам виден только статус.</small><details><summary class="group" style="cursor:var(--cursor-pointer,pointer)">Проверить на примере</summary><div class="block" id="progress"></div><input aria-label="Секунды без активности" id="scrub" type="range" min="0" max="' +
      Math.max(reset + 30, 180) +
      '" value="' +
      demo +
      '" style="width:100%"><div class="actions">' +
      btn("return", "Вернуться к работе") +
      "</div></details><div class=actions>" +
      btn(rhythmBack, "Готово", "primary") + btn("restMenu","Проверить перерыв") +
      "</div>",
    rhythmBack,
  );
  $("duration").onchange = (e) => {
    const input = e.target;
    if (!input.validity.valid) {
      input.reportValidity();
      input.value = sessionMinutes;
      return;
    }
    setDuration(input.valueAsNumber);
    progress();
    document.querySelectorAll(".duration button").forEach((b) => {
      const selected = b.dataset.act === "duration:" + sessionMinutes;
      b.classList.toggle("selected", selected);
      b.setAttribute("aria-pressed", selected);
    });
  };
  $("pause").onchange = (e) => {
    pause = +e.target.value;
    rhythm();
  };
  $("reset").onchange = (e) => {
    reset = +e.target.value;
    demo = 0;
    rhythm();
  };
  $("scrub").oninput = (e) => {
    demo = +e.target.value;
    progress();
  };
  progress();
}
const symbols = ["🏡", "🚀", "🍕"];
const roomLabel = (i) => [window.customHouseIcon?.(symbols[i]) ? "" : symbols[i], rooms[i]].filter(Boolean).join(" ");
let roomIndex = -1,
  roomName = "",
  roomIcon = "";
const library = [
  ...new Set([
    "🏡",
    "🏢",
    "🌳",
    "🏝️",
    "🛋️",
    "🧑‍💻",
    "📡",
    "🎙️",
    "🎬",
    "🎯",
    "📐",
    "🦊",
    "🐳",
    "🦄",
    "🌻",
    "🍀",
    "🌊",
    "🪐",
    "🌈",
    "🔑",
    "📦",
    "🔧",
    "🗺️",
    "⚙️",
    ...presets.keys(),
  ]),
];
function manage() {
  show(
    "Управление офисом",
    '<div class="group">Кабинеты</div><div class="roomList">' +
      rooms
        .map((r, i) =>
          btn(
            "roomEdit:" + i,
            '<span class="grow">' +
              esc(roomLabel(i)) +
              "</span>" +
              icon("edit"),
            "action",
          ),
        )
        .join("") +
      "</div>" +
      btn("roomEdit:-1", icon("plus") + "Новый кабинет", "primary") +
      action("invite", "people", "Пригласить коллег") +
      action("network", "radio", "Проверить связь") +
      "<small>Изменения в макете действуют до перезагрузки страницы.</small>",
    "settings",
  );
  const archive=$("content").querySelector('[data-act="archive"]');
  if(archive)$("content").append(archive);
}
function roomEditor(index) {
  roomIndex = index;
  roomName = rooms[index] || "";
  roomIcon = symbols[index] || "";
  show(
    index < 0 ? "Новый кабинет" : "Изменить кабинет",
    '<form id="create"><div class="field"><input id="roomIcon" type="text" aria-label="Эмодзи кабинета" placeholder="💬" value="' +
      esc(roomIcon) +
      '"><input id="roomName" required type="text" maxlength="24" placeholder="Название кабинета" aria-label="Название кабинета" value="' +
      esc(roomName) +
      '"></div><small>Выбери значок ниже или вставь любой эмодзи в поле слева. В Windows нажми Win + точка.</small><div class="palette library">' +
      library.map((e, i) => choice("symbol:" + i, e, e === roomIcon)).join("") +
      '</div><div id="problem" role="alert"></div><div class="actions">' +
      btn("noSymbol", "Без значка") +
      '<button class="primary">' +
      (index < 0 ? "Добавить" : "Сохранить") +
      "</button></div></form>",
    "manage",
  );
  $("roomIcon").oninput = () =>
    document.querySelectorAll(".library button").forEach((el, i) => {
      const selected = library[i] === $("roomIcon").value;
      el.classList.toggle("selected", selected);
      el.setAttribute("aria-pressed", String(selected));
    });
  $("create").onsubmit = (e) => {
    e.preventDefault();
    const name = $("roomName").value.trim(),
      emoji = $("roomIcon").value.trim();
    const problem = (msg) => ($("problem").textContent = msg);
    if (
      !name ||
      rooms.some(
        (r, i) => i !== roomIndex && r.toLowerCase() === name.toLowerCase(),
      )
    )
      return problem("Укажи уникальное название кабинета.");
    if (
      emoji && !window.customHouseIcon?.(emoji) &&
      ([...new Intl.Segmenter("ru", { granularity: "grapheme" }).segment(emoji)]
        .length !== 1 ||
        !/[\p{Extended_Pictographic}\p{Regional_Indicator}\u20e3\p{Emoji_Presentation}]/u.test(
          emoji,
        ))
    )
      return problem("Оставь один эмодзи или очисти значок.");
    const i = roomIndex < 0 ? rooms.length : roomIndex;
    rooms[i] = name;
    symbols[i] = emoji;
    window.saveHouseSigns?.();
    draw();
    manage();
  };
}
function sound() {
  show(
    "Звук и доступность",

    action(
      "meterMode",
      "mic",
      "Звуковая волна",
      useMic ? "От микрофона" : "Без микрофона",
    ) +
      action(
        "mute",
        silent(me) ? "mute" : "audio",
        silent(me) ? "Звук выключен" : "Звук включён",
        "Состояние рации видно коллегам",
      ) +
      '<label class="awayOption"><span>Слышать рацию, когда я отошёл<small>На встрече и в режиме «Не беспокоить» — тишина.</small></span><input type="checkbox" role="switch" id="receiveAway" ' +
      (me.receiveAway ? "checked" : "") +
      "></label>" +
      '<label class="field">Громкость<input id="vol" type="range" min="0" max="100" value="' +
      volume +
      '"></label><div class="keySettings"><label for="keyCapture">Горячая клавиша кабинета</label><div class="row"><input id="keyCapture" readonly aria-describedby="keyHint"><button id="keyReset">Сбросить</button></div><small id="keyHint" role="status">Удерживай для передачи только в свой кабинет.</small></div>',
    "settings",
  );
  const capture = $("keyCapture"),
    hint = $("keyHint");
  const display = () => {
    capture.value = roomKey
      .replace(/Key|Digit/g, "")
      .replace("Space", "Пробел")
      .split("+")
      .join(" + ");
  };
  function saveKey(value) {
    roomKey = value;
    display();
    capture.blur();
    try {
      localStorage.setItem("efir.roomKey", value);
      hint.textContent = "Сохранено. Передача только в свой кабинет.";
    } catch {
      hint.textContent = "Сохранено до перезагрузки.";
    }
  }
  display();
  capture.onfocus = () => {
    capture.value = "Нажми сочетание…";
    hint.textContent =
      "Ctrl, Alt или Shift вместе с буквой, цифрой, F1–F12 или пробелом.";
  };
  capture.onblur = () => {
    display();
    hint.textContent = "Удерживай для передачи только в свой кабинет.";
  };
  capture.onkeydown = (e) => {
    if (e.key === "Tab") return;
    e.preventDefault();
    if (e.key === "Escape") {
      capture.blur();
      return;
    }
    if (e.repeat || ["Control", "Shift", "Alt", "Meta"].includes(e.key)) return;
    if (!validCombo(e)) {
      hint.textContent =
        "Добавь Ctrl, Alt или Shift и нажми букву, цифру, F1–F12 или пробел.";
      return;
    }
    saveKey(combo(e));
  };
  $("keyReset").onclick = () => saveKey(defaultKey);
  $("receiveAway").onchange = (e) => {
    me.receiveAway = e.target.checked;
    try {
      localStorage.setItem("efir.receiveAway", String(me.receiveAway));
    } catch {}
    clearMini();
    draw();
  };
  $("vol").oninput = (e) => {
    volume = +e.target.value;
    if (!volume && !stopped(me)) toggleRadio();
    else if (volume && me.mode === "dnd") toggleRadio();
    draw();
  };
}
function close() {
  clearRest();
  $("popup").classList.remove("personal");
  $("popup").close();
  $("content").replaceChildren();
  $("popup").classList.remove("docked");
  $("popup").removeAttribute("style");
  if (!draft) return;
  clearMini();
  keepCaption();
  delete draft.edited;
  if (!stopped(me)) resumeMode = me.mode;
  if ("mode" in draft && !stopped(draft) && !volume) volume = 75;
  if (draft.emoji && draft.emoji !== me.emoji) countChoice(draft.emoji);
  Object.assign(me, draft);
  if (me.mode !== "open") channel = "room";

  draft = undefined;
  draw();
}
$("popup").addEventListener("cancel", (e) => {
  e.preventDefault();
  close();
});
function run(a) {
  const [op, n] = a.split(":");
  stop();
  switch (op) {
    case "close":
      close();
      break;
    case "settings":
      prefs();
      break;
    case "design":
      design();
      break;
    case "sound":
      sound();
      break;
    case "manage":
      manage();
      break;
    case "demoLink":
      clearMini();
      team[1].offline = !team[1].offline;
      me.room = team[1].room;
      channel = "room";
      close();
      draw();
      break;
    case "network":
      show(
        "Проверка связи",
        "<p>В макете можно проверить, как выглядит потеря связи с Лерой в «Общей».</p>" +
          action(
            "demoLink",
            "radio",
            team[1].offline ? "Восстановить связь" : "Показать сбой связи",
          ),
        "manage",
      );
      break;
    case "invite":
      show(
        "Приглашение",
        "<p>В приложении здесь можно будет скопировать ссылку на сутки и отозвать предыдущие ссылки. Макет не создаёт приглашений.</p>",
        "manage",
      );
      break;
    case "policy":
      setMode(n);
      today();
      break;
    case "restMenu":
      clearRest();
      restMenu();
      break;
    case "rest":
      if(n==="warning"||n==="due"){close();startDue(n==="warning"?10:0);break;}
      if(n==="over"){close();startDue(-125,true);break;}
      if(n==="hold"||n==="miss"||n==="emergency"){
        close();
        if(n==="hold")setMode("paused");
        break;
      }
      if(n==="active"){
        close();
        pausedOvertime=due?(frozenAt||Date.now())-due:null;
        cancelDue();
      }
      restScene(n);
      break;
    case "today":
      today();
      break;
    case "finishDemo":
      checkDate();
      day.count++;
      day.minutes += sessionMinutes;
      storeDay();
      remaining = sessionMinutes * 60;
      demo = 0;
      me.away = false;
      draw();
      today();
      break;
    case "duration":
      setDuration(+n);
      rhythm();
      break;
    case "rhythm":
      rhythmBack = $("todayStats") ? "today" : "settings";
      rhythm();
      break;
    case "return":
      remaining =
        reset && demo >= reset
          ? sessionMinutes * 60
          : Math.max(0, remaining - Math.min(demo, pause));
      demo = 0;
      me.away = false;
      draw();
      close();
      break;
    case "light":
      light = n;
      theme();
      design();
      break;
    case "ui":
      retroUI = n === "retro";
      theme();
      design();
      break;
    case "tone":
      tone = n;
      theme();
      design();
      break;
    case "room":
      clearMini();
      me.room = +n;
      channel = "room";
      draw();
      $("desks").scrollLeft = 0;
      break;
    case "channel":
      channel = n;
      close();
      draw();
      break;

    case "meterMode":
      chooseMeter();
      break;
    case "source":
      useMic = n === "mic";
      close();
      draw();
      break;
    case "roomEdit":
      roomEditor(+n);
      break;
    case "symbol":
    case "noSymbol":
      $("roomIcon").value = op === "symbol" ? library[+n] : "";
      $("roomIcon").oninput();
      break;
    case "person": {
      if (+n === 0) {
        editStatus();
        break;
      }
      const p = team[+n];
      if (p.offline || p.away || p.mode !== "open") {
        notice(p.name + " сейчас не принимает приветствия");
        break;
      }
      const el = document
        .querySelector('[data-act="person:' + n + '"]')
        .closest(".seat");
      if (el.classList.contains("waved")) break;
      el.classList.add("waved");
      miniSignal("wave", p);
      setTimeout(() => el.classList.remove("waved"), 1550);

      break;
    }
    case "makePack":
      packEditor();
      break;
    case "backEdit":
      edit();
      break;
    case "tab":
      tab = +n;
      $("picks").innerHTML = picks();
      break;
    case "emoji":
    case "clear":
      keepCaption();
      draft.edited = false;
      draft.emoji = n || "";
      draft.text = captionFor(n);
      $("message").value = draft.text;
      $("currentEmoji").innerHTML = badge(n || "💬", draft.pack);
      $("picks").innerHTML = picks();
      break;
    case "mode":
      draft.mode = n;
      document.querySelectorAll(".modeCards button").forEach((b) => {
        const on = b.dataset.act === "mode:" + n;
        b.classList.toggle("selected", on);
        b.setAttribute("aria-pressed", on);
      });
      document.querySelector(".explain").textContent = modeHint(n);
      break;
    case "mute":
      if (me.mode === "meeting") {
        editStatus();
        return;
      }
      toggleRadio();
      if ($("popup").open) sound();
      break;
    case "office":
      window.focus();
      window.scrollTo(0,0);
      $("timer").focus({preventScroll:true});
      if(!mini.hidden)run("mini");
      placeNotice();
      break;
    case "size":
      sizeMode=n;
      try{localStorage.setItem("efir.widgetSize",n)}catch{}
      mini.removeAttribute("style");
      mini.hidden=false;
      renderMini();
      close();
      break;
    case "widgetSize":
      show("Размер виджета",Object.entries(sizes).map(([id,label])=>action("size:"+id,"widget",label+(id===sizeMode?" ✓":""),id==="tiny"?"Статус и таймер":"Компьютер, рация и таймер")).join(""),"settings");
      break;
    case "mini":
      $("mini").hidden = !$("mini").hidden;
      if ($("mini").hidden) {
        clearMini();
        $("mini").replaceChildren();
        if (me.away) people();
      } else miniDemo();
      placeNotice();
      break;
  }
}
document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-act]");
  if (b?.dataset.act.startsWith("read:")) {
    readMood(b);
    return;
  }
  if (b) {
    hideMood();
    if (
      b.closest("#mini") &&
      (b.dataset.act === "person:0" ||
        (b.dataset.act === "mute" && me.mode === "meeting"))
    )
      $("popup").classList.add("docked");
    run(b.dataset.act);
  }
});
$("popup").addEventListener("click", (e) => {
  if (e.target === $("popup")) {
    const b = e.target.getBoundingClientRect();
    if (
      e.clientX < b.left ||
      e.clientX > b.right ||
      e.clientY < b.top ||
      e.clientY > b.bottom
    )
      close();
  }
});
const defaultKey = "Ctrl+Shift+Space";
let roomKey = defaultKey,
  heldKey = null;
try {
  roomKey = localStorage.getItem("efir.roomKey") || defaultKey;
} catch {}
function validCombo(e) {
  return (
    !e.metaKey &&
    (e.ctrlKey || e.altKey || e.shiftKey) &&
    /^(Key[A-Z]|Digit[0-9]|Space|F([1-9]|1[0-2]))$/.test(e.code)
  );
}
function combo(e) {
  return [e.ctrlKey && "Ctrl", e.altKey && "Alt", e.shiftKey && "Shift", e.code]
    .filter(Boolean)
    .join("+");
}
function roomStart() {
  if (tx) return;
  if (channel !== "room") {
    channel = "room";
    draw();
  }
  start();
}
window.addEventListener(
  "keydown",
  (e) => {
    if (
      $("popup").open ||
      e.isComposing ||
      !validCombo(e) ||
      combo(e) !== roomKey
    )
      return;
    e.preventDefault();
    e.stopPropagation();
    if (e.repeat || tx || heldKey) return;
    roomStart();
    if (tx) heldKey = e.code;
  },
  true,
);
window.addEventListener(
  "keyup",
  (e) => {
    if (
      heldKey && heldKey !== "plainSpace" &&
      (e.code === heldKey ||
        combo({
          ...{ code: heldKey },
          ctrlKey: e.ctrlKey,
          altKey: e.altKey,
          shiftKey: e.shiftKey,
        }) !== roomKey)
    ) {
      heldKey = null;
      stop();
    }
  },
  true,
);
const ptt = $("ptt");
ptt.onpointerdown = (e) => {
  if (e.button === 0) {
    ptt.setPointerCapture(e.pointerId);
    start();
  }
};
ptt.onpointerup =
  ptt.onpointercancel =
  ptt.onlostpointercapture =
  ptt.onblur =
    stop;
ptt.onkeydown = (e) => {
  if (e.code === "Space") {
    e.preventDefault();
    if (!e.repeat && !e.ctrlKey && !e.altKey && !e.shiftKey && !e.metaKey)
      roomStart();
  }
};
ptt.onkeyup = (e) => {
  if (e.code === "Space") stop();
};
ptt.oncontextmenu = (e) => e.preventDefault();
window.onblur = stop;
window.addEventListener("pagehide", stop);
document.onvisibilitychange = stop;
const mini = $("mini");
let gesture = null,
  miniKey = null;
mini.onpointerdown = (e) => {
  if (e.button !== 0 || gesture || miniKey || !e.isPrimary) return;
  const r = mini.getBoundingClientRect();
  const g = (gesture = {
    id: e.pointerId,
    x: e.clientX,
    y: e.clientY,
    left: r.left,
    top: r.top,
  });
  if (e.target.closest(".miniTalk")) {
    mini.setPointerCapture(g.id);
    if (!tx && !ptt.disabled)
      g.timer = setTimeout(() => {
        if (gesture !== g || g.drag || tx || ptt.disabled) return;
        g.speaking = true;
        start();
      }, 160);
  }
};
window.addEventListener("pointermove", (e) => {
  const g = gesture;
  if (!g || e.pointerId !== g.id || g.speaking) return;
  const dx = e.clientX - g.x,
    dy = e.clientY - g.y;
  if (!g.drag && Math.hypot(dx, dy) < 5) return;
  clearTimeout(g.timer);
  if (!g.drag) {
    g.drag = true;
    mini.setPointerCapture(g.id);
    mini.classList.add("dragging");
  }
  mini.style.left =
    Math.max(0, Math.min(innerWidth - mini.offsetWidth, g.left + dx)) + "px";
  mini.style.top =
    Math.max(0, Math.min(innerHeight - mini.offsetHeight, g.top + dy)) + "px";
  mini.style.right = mini.style.bottom = "auto";
  positionSignal(mini);
  placeNotice();
});
function endGesture(e) {
  const g = gesture;
  if (!g || (e.pointerId != null && e.pointerId !== g.id)) return;
  gesture = null;
  clearTimeout(g.timer);
  mini.classList.remove("dragging");
  if (g.speaking) stop();
}
for (const type of ["pointerup", "pointercancel", "lostpointercapture"])
  window.addEventListener(type, endGesture, true);
mini.oncontextmenu = (e) => e.preventDefault();
mini.onkeydown = (e) => {
  if (!e.target.closest(".miniTalk") || !["Space", "Enter"].includes(e.code))
    return;
  e.preventDefault();
  if (!gesture && !e.repeat && !tx && !ptt.disabled) {
    if (e.ctrlKey || e.altKey || e.metaKey || e.shiftKey) return;
    miniKey = e.code;
    roomStart();
    mini.querySelector(".miniTalk").focus();
  }
};
window.addEventListener("keyup", (e) => {
  if (e.code === miniKey) {
    miniKey = null;
    stop();
    mini.querySelector(".miniTalk")?.focus();
  }
});
function cancelMini() {
  endGesture({});
  miniKey = null;
  stop();
}
window.addEventListener("blur", cancelMini);
document.addEventListener("visibilitychange", cancelMini);
window.onresize = () => mini.removeAttribute("style");
syncMode();
theme();
draw();
const sizes={normal:"Обычный",small:"Уменьшенный",tiny:"Минимальный"};
let restTick,pausedOvertime=null;
function modePicker(){
  if(me.mode==="meeting")return '<p class="modeHint">Таймер на паузе до конца встречи. Смени статус, чтобы вернуться к своему ритму.</p>';
  const modes=[
    ["normal","time","Обычный","За 10 секунд таймер пульсирует. После нуля напоминает каждые 2 минуты."],
    ["quiet","mute","Тихо","Таймер считает переработку без напоминаний."],
    ["paused","pause","Приостановлено","Отсчёт остановлен. Выбери другой режим, чтобы продолжить."]
  ];
  return '<div class="modePicker">'+modes.map(([id,i,label])=>btn("policy:"+id,icon(i)+label,"",'aria-pressed="'+(restMode===id)+'"')).join("")+'</div><p class="modeHint">'+modes.find(([id])=>id===restMode)[3]+'</p>';
}
function setMode(mode,persist=true){
  if(mode===restMode)return;
  if(mode==="paused")frozenAt=Date.now();
  else if(frozenAt){
    if(due){due+=Date.now()-frozenAt;nextNotice+=Date.now()-frozenAt;}
    frozenAt=0;
  }
  restMode=mode;
  if(persist)try{localStorage.setItem("efir.restMode",mode);localStorage.removeItem("efir.quietRest")}catch{}
  syncMode();
  draw();
  if(due)paintDue();
}
function syncMode(){
  document.body.dataset.rest=restMode;
  document.body.classList.remove("warning","remind");
  mini.classList.remove("breakReady");
  $("timer").title=restMode==="paused"?"Таймер приостановлен. Открыть режимы":"Статистика и режим таймера";
}
const restIdeas = [
  [
    0,
    [
      "Отведи взгляд от экрана. Что видно в самом дальнем углу комнаты?",
      "Опусти плечи и дай рукам свободно повисеть.",
      "Закрой глаза и послушай, что происходит за окном.",
      "Сделай пару глотков воды.",
      "Потянись, как кот после долгого сна.",
      "Убери со стола одну вещь, которая здесь не живёт.",
      "Разожми кулаки и мягко пошевели пальцами.",
      "Посмотри в окно. Найди три оттенка одного цвета.",
      "Откинься на спинку стула. Можно просто ничего не делать.",
      "Медленно расправь плечи и расслабь челюсть."
    ]
  ],
  [
    45,
    [
      "Проводи забытую кружку до кухни.",
      "Встань и пройдись до самого дальнего окна.",
      "Собери фантики и бумажки со стола.",
      "Налей свежей воды и оставь стакан под рукой.",
      "Расправь плед и взбей диванные подушки.",
      "Проверь, не пора ли полить любимый цветок.",
      "Устрой носкам встречу. Найди пару хотя бы одному.",
      "Протри небольшое пятно, которое давно мозолит глаза.",
      "Пройдись по комнате, пока напеваешь любимый припев.",
      "Дай глазам каникулы. Понаблюдай за улицей без телефона."
    ]
  ],
  [
    120,
    [
      "Если хочется размяться, сделай до десяти спокойных приседаний.",
      "Попробуй несколько отжиманий от стены в удобном темпе.",
      "Вымой пару кружек. Остальная посуда подождёт.",
      "Верни на место три вещи с ближайшего стула.",
      "Разбери один угол стола. Только один!",
      "Расставь обувь в прихожей по парам.",
      "Стряхни крошки и протри стол на кухне.",
      "Сходи на кухню за яблоком или другим перекусом.",
      "Посиди у окна с водой. Телефон пусть сторожит стол.",
      "Загляни к питомцу. Может, кому-то пора почесать за ухом?"
    ]
  ],
  [
    300,
    [
      "Пропылесось вокруг рабочего стола. Сегодня достаточно этого пятачка.",
      "Сложи чистые футболки, пока они не стали частью интерьера.",
      "Поменяй полотенца на кухне и в ванной.",
      "Протри один подоконник и полюбуйся видом.",
      "Заправь кровать. Вечером будет приятно вернуться.",
      "Разбери одну полку. Всё, что не успеешь, оставь на потом.",
      "Полей растения, у которых уже подсохла земля.",
      "Прогуляйся по дому и собери посуду, разбежавшуюся по комнатам.",
      "Потанцуй под одну любимую песню. Зрители не требуются.",
      "Завари чай и побудь на кухне, пока он настаивается."
    ]
  ]
];
let recentIdeas = [];
function restIdea(seconds) {
  const key = "bipovo.restIdeas.v1";
  try {
    const saved = JSON.parse(localStorage.getItem(key));
    if (Array.isArray(saved)) recentIdeas = saved.slice(-6);
  } catch {}
  const choices = restIdeas.filter(([min]) => seconds >= min)
    .flatMap(([, ideas]) => ideas)
    .filter(idea => !recentIdeas.includes(idea));
  const idea = choices[Math.floor(Math.random() * choices.length)];
  recentIdeas = [...recentIdeas.slice(-5), idea];
  try { localStorage.setItem(key, JSON.stringify(recentIdeas)); } catch {}
  return idea;
}
function restMenu(){
  show("Проверить перерыв",'<div class="actions">'+btn("rest:over","Переработка · −02:05")+btn("rest:warning","За 10 секунд","primary")+btn("rest:due","Время вышло")+'</div>',"rhythm");
}
function restProgress(duration,left){
  const button=document.querySelector('[data-act="rest:miss"]');
  if(!button)return;
  const ready=duration-left>=300;
  const label=ready?"Завершить перерыв":"Продолжить работу";
  if(button.textContent!==label)button.textContent=label;
  button.classList.toggle("primary",ready);
  const note=$("creditNote");
  if(note){
    const text=ready?"Пять минут прошли. Можно начать новую сессию.":"После пяти минут отдыха можно начать новую сессию.";
    if(note.textContent!==text)note.textContent=text;
  }
}
function restScene(stage, duration = 300, tips = true) {
  clearInterval(restTick);
  const active=stage==="active",done=!active,full=true;

  const seconds=done?0:duration;
  const title=done?"С возвращением!":"Время отдохнуть";
  if(done){pausedOvertime=null; remaining=sessionMinutes*60; demo=0;me.away=false;draw();}
  const hint=done?"Новая сессия · "+sessionMinutes+" мин":tips?restIdea(seconds):"";
  const d=$("popup");
  if(d.open)d.close();
  stop();
  d.classList.toggle("restFull",full);

  $("content").innerHTML = '<section class="restScene"><div class="restArt">'+
    computer({...me,mode:"open",away:active,onBreak:active,receiveAway:false})+
    '</div><h2 id="heading">'+heading(title)+'</h2>'+(hint?'<p>'+esc(hint)+'</p>':'')+
    (done?"":'<div id="restTime" role="timer"></div><progress id="restBar" max="'+seconds+'"></progress>')+
    (seconds>300?'<small id="creditNote"></small>':'')+
    '<div class="restActions">'+
    (done?btn("close","За работу","primary"):
    btn("rest:miss","Продолжить работу")+btn("rest:hold","Приостановить таймер")) +
    '</div></section><div class="restTools">'+
    (active?btn("rest:done","К концу перерыва →"):"")+'</div>';
  d.showModal();
  d.scrollTop=0;
  d.querySelector("button").focus();
  if(done)return;
  const end=Date.now()+seconds*1000;
  function tick(){
    const left=Math.max(0,Math.ceil((end-Date.now())/1000));
    if(!left)return restScene(active?"done":"active");
    $("restTime").innerHTML=heading([Math.floor(left/60),left%60].map(v=>String(v).padStart(2,"0")).join(":"));
    $("restBar").value=left;
    restProgress(seconds,left);

  }
  tick();
  restTick=setInterval(tick,1000);
}
function clearRest(){
  if(restTick&&$("restBar")&&$("restBar").max-$("restBar").value>=300){
    pausedOvertime=null; remaining=sessionMinutes*60; demo=0;me.away=false;
  }
  if(restTick)draw();
  clearInterval(restTick);
  restTick=undefined;
  if(pausedOvertime!==null){
    const elapsed=pausedOvertime;
    pausedOvertime=null;
    startDue(-elapsed/1000,elapsed>=0);
  }
  $("popup").classList.remove("restFull","restNotice");
}
function cancelDue(){
  clearInterval(reminderTick);
  due=0;
  mini.classList.remove("breakReady");
  document.body.classList.remove("overdue","warning","remind");
  draw();
}
function placeNotice(){
  const left=(due-(frozenAt||Date.now()))/1000;
  mini.classList.toggle("breakReady",!!due&&!mini.hidden&&restMode!=="paused"&&left<=10&&(restMode==="normal"||left<=0));
}
function paintDue(){
  if(!due)return;
  const left=Math.ceil((due-(frozenAt||Date.now()))/1000);
  document.body.classList.toggle("warning",restMode==="normal"&&left>0&&left<=10);
  const t=Math.abs(left);
  const label=[Math.floor(t/60),t%60].map(v=>String(v).padStart(2,"0")).join(":");
  document.body.classList.toggle("overdue",left<=0);
  for(const el of document.querySelectorAll("#timer strong,.miniClock strong"))
    el.innerHTML=(left<0?"−":"")+heading(label);
  $("timer").querySelector("span").textContent=left<=0?"Пора отдохнуть":"До перерыва";
  $("timer").setAttribute("aria-label",left<=0?"Пора отдохнуть":"До перерыва "+label);
}
function startDue(seconds,missed=false){
  cancelDue();
  due=(frozenAt||Date.now())+seconds*1000;
  nextNotice=missed?Date.now()+120000:0;
  function refresh(){
    paintDue();
    if(restMode==="paused")return;
    const left=Math.ceil((due-Date.now())/1000);
    placeNotice();
    if(restMode==="normal"&&left<=0&&Date.now()>=nextNotice){
      nextNotice=Date.now()+120000;
      document.body.classList.add("remind");
      setTimeout(()=>document.body.classList.remove("remind"),6000);
    }
  }
  reminderTick=setInterval(refresh,500);
  refresh();
}
window.addEventListener("resize",placeNotice);
window.addEventListener("scroll",placeNotice);
function roomScene(i){
  const people=team.filter(p=>p.room===i);
  const ink="#333449",wood="#b56e51",light="#ffd291";
  const rect=(x,y,w,h,c)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}"/>`;
  let art=rect(1,2,40,23,ink)+rect(2,3,38,18,["#95c9b9","#aab5e6","#edb38d"][i%3])+
    rect(2,18,38,6,wood)+rect(2,19,38,2,light)+rect(4,22,34,1,"#e3996e");
  // Окно и занавески
  art+=rect(4,4,13,10,ink)+rect(5,5,11,8,"#8edafa")+rect(6,7,5,2,"#fff9ec")+
    rect(12,10,4,1,"#fff9ec")+rect(10,5,1,8,ink)+rect(4,9,13,1,ink)+rect(3,13,15,1,light);
  if(i===2){
    art+=rect(21,4,17,6,ink)+rect(22,5,7,4,"#fff1c4")+rect(30,5,7,4,"#fff1c4")+
      rect(22,12,16,6,ink)+rect(23,13,14,4,"#dd7965")+rect(24,10,5,3,"#fff4d8")+rect(32,10,4,3,"#6b8d85");
  }else if(i===1){
    art+=rect(21,4,16,9,ink)+rect(22,5,14,7,"#fffae5");
    for(let n=0;n<5;n++)art+=rect(23+n%3*4,6+Math.floor(n/3)*3,3,2,["#ec8e70","#64baa5","#ffc669"][n%3]);
  }else{
    art+=rect(21,9,13,2,wood)+rect(23,5,2,4,"#f07866")+rect(25,6,2,3,"#ffe1a3")+rect(27,5,2,4,"#5680b2")+
      rect(35,12,2,6,"#33705a")+rect(33,10,3,4,"#438058")+rect(36,8,3,5,"#5da45e")+rect(34,15,5,4,"#c96948");
  }
  art+=rect(4,18,30,2,ink)+rect(5,18,28,1,light)+rect(5,20,2,3,ink)+rect(31,20,2,3,ink);
  people.slice(0,4).forEach((p,j)=>{
    const x=5+j*7;
    art+=rect(x,12,7,6,ink)+rect(x+1,13,5,4,p.color)+rect(x+1,14,5,2,ink)+
      (p.away?"":rect(x+2,14,1,1,"#cdffdd")+rect(x+4,14,1,1,"#cdffdd"))+
      rect(x+1,20,5,3,ink)+rect(x+2,20,3,2,p.color);
  });
  return '<svg class="roomScene" viewBox="0 0 42 26" shape-rendering="crispEdges" aria-hidden="true">'+art+'</svg>';
}
