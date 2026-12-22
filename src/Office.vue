<script setup lang="ts">
import { PeerSession, isHost, isPeer } from "./peer";
import { parseInvite, inviteLink } from "./invite";
import { t } from "./state";
import { lang, serverMessage } from "./locale";
import { ref, computed, watch, onMounted } from "vue";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { Home, Star, LogOut, Plus, UserPlus, DoorOpen } from "lucide-vue-next";
import { state as s, call, act, error, page } from "./state";
import {
  voice,
  activateHome,
  receive,
  resetHome,
  speaking,
  levels,
  bindKeys,
  activate,
  connectRadio,
  closeRadio,
  privateName,
  transmitting,
  speaker,
  stop,
  radioSample,
  waveLevels,
  microphoneLevel,
} from "./radio";
import VillageAtlas from "./VillageAtlas.vue";
import { menuMusic } from "./village.js";
import FirstScreen from "./FirstScreen.vue";
import {home as homeArt,letter} from "./village.js";
import Station from "./Station.vue";
import RadioPanel from "./Radio.vue";
import moods from "./moods.json";
type Account = {
  server: string;
  office: string;
  name: string;
  title: string;
  id: string;
};
type Peer = {
  id: string;
  name: string;
  role: string;
  presence: string;
  availability: string;
  room: string;
  mood: string;
  radio?: boolean;
  quiet?: boolean;
};
type EventFrame = { name: string; kind: string; from: string; expires: number };
const server = ref("http://127.0.0.1:8787"),
  link = ref(""),
  name = ref(""),
  title = ref(""),
  key = ref(""),
  create = ref(false),
  external = ref(false),
  choosing = ref(true),
  online = ref(false),
  copied = ref(false);
async function copyInvite() {
  try {
    await navigator.clipboard.writeText(invite.value);
    copied.value = true;
    setTimeout(() => (copied.value = false), 2400);
  } catch {
    error.value = t(
      t("Выдели ссылку ниже и скопируй вручную", "Select and copy the link below"),
      "Select and copy the link below",
    );
  }
}
let expiration = 0;
const hosting = computed(() => isHost(account.value?.server || ""));
const solo=computed(()=>account.value?.server==="solo");
const embedded = computed(() => isPeer(account.value?.server || ""));
const profiles = ref<Account[]>(
    JSON.parse(localStorage.getItem("profiles") || "[]"),
  ),
  account = ref<Account>();
const rooms = ref<Record<string, string>>({}),
  roomIcons = ref<Record<string, string>>({}),
  peers = ref<Peer[]>([]),
  me = computed(() => peers.value.find((x) => x.id === account.value?.id)),
  home = ref(""),
  open = ref(true);
const admin = computed(() => !!me.value && me.value.role !== "member");
const status = ref(""),
  invite = ref(""),
  newRoom = ref(""),
  renaming = ref(""),
  selected = ref(""),
  incoming = ref<EventFrame>();
const availability = ref("available"),
  mood = ref(""),
  draft = ref(""),
  ttl = ref(0),
  until = ref(0),
  quiet = ref(localStorage.getItem("quiet") === "true"),
  hall = ref(true);
const statusOpen = ref(false), roomIcon = ref("");
const favorites = ref<string[]>(
  JSON.parse(localStorage.getItem("fav") || "[]"),
);
const coffee = ref<number>();
const notifications = ref<Record<string, boolean>>(
  JSON.parse(
    localStorage.getItem("notifications") ||
      '{"visit":true,"knock":true,"coffee":true,"gesture":true}',
  ),
);
watch(
  notifications,
  () => {
    localStorage.setItem("notifications", JSON.stringify(notifications.value));
    incoming.value = undefined;
  },
  { deep: true },
);
const category = (k: string) =>
  ["knock", "yes", "later", "busy"].includes(k)
    ? "knock"
    : k === "coffee"
      ? "coffee"
      : ["👋", "🌙"].includes(k)
        ? "visit"
        : "gesture";
const modes = computed<Record<string, string>>(() => ({
  available: t("Доступен", "Available"),
  focus: t("Концентрация", "Focus"),
  meeting: t("На встрече", "In a meeting"),
  dnd: t("Не беспокоить", "Do not disturb"),
  off: t("Эфир выключен", "Audio off"),
}));
const presence = computed<Record<string, string>>(() => ({
  online: t("За компьютером", "At computer"),
  away: t("Отошёл", "Away"),
  break: t("На перерыве", "On break"),
}));
const messages = computed<Record<string, string>>(() => ({
  knock: t("Тук-тук!", "Knock knock!"),
  coffee: t("Зовёт на кофе", "Coffee?"),
  yes: t("Давай поговорим", "Let’s talk"),
  later: t("Подойду позже", "Later"),
  busy: t("Сейчас занят", "Busy now"),
}));
const current = computed(() =>
  ["dnd", "off", "meeting"].includes(availability.value)
    ? availability.value
    : s.value!.focus
      ? "focus"
      : availability.value,
);
const physical = computed(() =>
  s.value!.current !== null ? "break" : s.value!.away ? "away" : "online",
);
const auto = ref(localStorage.getItem("rejoin") || "");
let socket: WebSocket | PeerSession | undefined,
  heartbeat = 0,
  retry = 0,
  expiry = 0,
  eventTimeout = 0,
  last = 0,
  token = "",
  base = "";
const identity = (a: Account) => [a.server, a.office, a.id].join("|");
function bookmark() {
  auto.value =
    auto.value === identity(account.value!) ? "" : identity(account.value!);
  localStorage.setItem("rejoin", auto.value);
}
function send(op: string, data: object = {}) {
  if (socket?.readyState === WebSocket.OPEN)
    socket.send(JSON.stringify({ op, ...data }));
}
function update() {
  send("state", {
    badge,look,availability: current.value,
    presence: physical.value,
    quiet: quiet.value,
    radio: embedded.value && voice.value && allowed.value,
    hall: hall.value,
    mood: mood.value,
    until: until.value,
  });
}
let clocksSupported=false,airSupported=false,toyEditing=false;
let clockSync=Promise.resolve();
function syncClocks(value:unknown){
  clockSync=clockSync.then(async()=>{await call("clock-sync",value)}).catch(()=>{});
}
watch(()=>s.value?.rhythm?.joined,room=>{
  if(clocksSupported && !solo.value)send("alarmMember",{room:room||""});
});
function leave() {
  airSupported=false;
  clocksSupported=false;
  syncClocks(null);
  mapOpen.value = false;
  if(embedded.value||solo.value)void call("widget-close");scene.value=null;look="";badge="";receiveAway.value=false;
  clearTimeout(expiration);
  choosing.value = true;
  online.value = false;
  copied.value = false;
  void call("session", false);
  coffee.value = undefined;
  clearTimeout(retry);
  clearInterval(heartbeat);
  clearTimeout(expiry);
  clearTimeout(eventTimeout);
  const old = socket;
  socket = undefined;
  old?.close();
  closeRadio();
  account.value = undefined;
  peers.value = [];
  rooms.value = {};
  roomIcons.value = {};
  void call("set-radio-state", true);
  token = "";
  invite.value = "";
  incoming.value = undefined;
  status.value = "";
  selected.value = "";
  mood.value = "";
  void call("office-status", "");
  draft.value = "";
  until.value = 0;
  renaming.value = "";
  newRoom.value = "";
}
function address(raw: string) {
  const u = new URL(raw.trim());
  if (
    u.protocol !== "https:" &&
    !(u.protocol === "http:" && ["127.0.0.1", "localhost"].includes(u.hostname))
  )
    throw Error(t("Нужен адрес HTTPS", "An HTTPS address is required"));
  return u.origin;
}
function start() {
  try {
    if (create.value) {
      base = external.value ? address(server.value) : "efir-host://";
      connect({
        op: "create",
        name: name.value,
        title: title.value,
        key: external.value ? key.value : "",
      });
    } else {
      const direct = parseInvite(link.value);
      if (direct) {
        base = direct.base;
        connect({
          op: "join",
          name: name.value,
          office: direct.office,
          code: direct.code,
        });
        return;
      }
      if (/^(bipovo|efir):/i.test(link.value)) throw Error(t("Приглашение повреждено. Скопируй ссылку целиком.", "Invalid invitation. Copy the full link."));
      const u = new URL(link.value);
      base = address(link.value);
      const [office, code] = u.hash.slice(1).split("/");
      if (!code || !office) throw Error(t("Проверь ссылку", "Check the link"));
      connect({ op: "join", name: name.value, office, code });
    }
  } catch (x) {
    error.value = String(x);
  }
}
const retryProfile = ref("");
async function login(a: Account) {
  retryProfile.value="";
  error.value="";
  status.value=t("Возвращаемся в деревню…", "Returning to village…");
  try {
    base = isPeer(a.server) ? a.server : address(a.server);
    const secret = await invoke<string>("credential", { account: identity(a) });
    connect({ op: "login", office: a.office, token: secret });
  } catch (reason) {
    void call("session", false);
    status.value="";
    choosing.value=true;
    retryProfile.value=identity(a);
    error.value = String(reason)==="keychain_access"
      ? t("Связка ключей Mac не дала доступ. Повтори вход и разреши доступ для Бипово.", "Mac Keychain access failed. Retry and allow access for Bipovo.")
      : String(reason)==="profile_missing"
        ? t("В связке ключей не найден ключ входа. Деревня сохранена.", "Login key not found in Keychain. Your village is still saved.")
        : t("Не удалось войти. Профиль сохранён. Попробуй ещё раз.", "Could not sign in. Your profile is saved. Try again.");
  }
}
function reorderVillage(from:number,to:number){
  const next=profiles.value.slice();
  next.splice(to,0,...next.splice(from,1));
  localStorage.setItem("profiles",JSON.stringify(next));
  profiles.value=next;
}
function renameVillage(a:Account,title:string){
  const found=profiles.value.find(x=>identity(x)===identity(a));
  if(found)found.title=title;
  localStorage.setItem("profiles",JSON.stringify(profiles.value));
}
async function forget(a: Account) {
  try {
    await invoke("credential", { account: identity(a), secret: "" });
  } catch {}
  profiles.value = profiles.value.filter((x) => identity(x) !== identity(a));
  localStorage.setItem("profiles", JSON.stringify(profiles.value));
  if (auto.value === identity(a)) {
    auto.value = "";
    localStorage.removeItem("rejoin");
  }
}
let ballState:unknown=null, partyState:unknown=null;
let catVisit:{room:string,start:number,rise:number}|null=null;
function receiveCat(v:{room:string,start:number,rise:number}|null){
  const t=Date.now();
  if(!v){catVisit=null;return}
  const start=t+v.start*1000;
  if(catVisit?.room===v.room && Math.abs(start-catVisit.start)<1500){catVisit.rise=Math.min(catVisit.rise,t+v.rise*1000);return;}
  catVisit={room:v.room,start,rise:t+v.rise*1000};
}
function villageSound(kind:"arrive"|"room"|"back"|"meow") {
  if(quiet.value || current.value!=="available" || physical.value!=="online" || transmitting.value || speaking.value.length)return;
  const frame=panel() as (Window & {playVillageCue?:(key:string)=>void}) | null;
  frame?.playVillageCue?.(kind);
}
function connect(auth: object) {
  // A fresh snapshot establishes a baseline, so a reconnect cannot replay the room.
  let baseline=false;
  const resting=new Set<string>();
  function presenceCue(next:Peer[]) {
    const own=next.find(p=>p.id===account.value?.id);
    if(!own)return;
    const before=new Map(peers.value.map(p=>[p.id,p]));
    let cue:"arrive"|"room"|"back"|undefined;
    for(const peer of next){
      if(peer.id===own.id)continue;
      const prev=before.get(peer.id);
      if(peer.presence==="break")resting.add(peer.id);
      const back=peer.presence==="online" && resting.delete(peer.id);
      if(!baseline)continue;
      if(!prev)cue="arrive";
      else if(peer.room===own.room && peer.room!==prev.room)cue??="room";
      else if(back && peer.room===own.room)cue??="back";
    }
    const ids=new Set(next.map(p=>p.id));
    for(const id of resting)if(!ids.has(id))resting.delete(id);
    baseline=true;
    if(cue)villageSound(cue);
  }
  void call("session", true);
  status.value = t("Подключение…", "Connecting…");
  const ws = isPeer(base)
    ? new PeerSession(base, auth)
    : new WebSocket(base.replace(/^http/, "ws") + "/ws");
  socket = ws;
  last = Date.now();
  heartbeat = window.setInterval(() => {
    if (Date.now() - last > 35000) ws.close();
    else if(embedded.value && scene.value===undefined) send("studioGet");
    else send("ping");
  }, 10000);
  if (ws instanceof WebSocket)
    ws.onopen = () => {
      if (ws === socket) ws.send(JSON.stringify(auth));
    };
  ws.onclose = () => {
    if (ws !== socket) return;
    clearInterval(heartbeat);
    closeRadio();
    peers.value = [];
    incoming.value = undefined;
    if (token && account.value) {
      status.value = t("Связь прервалась. Повтор через 5 секунд…", "Connection lost. Retrying in 5 seconds…");
      retry = window.setTimeout(
        () => connect({ op: "login", office: account.value?.office, token }),
        5000,
      );
    } else {
      leave();
      error.value =
        (ws instanceof PeerSession && ws.message) ||
        t("Сервер недоступен. Проверь адрес и подключение.", "Server unavailable. Check the address and connection.");
    }
  };
  ws.onmessage = async (e: { data: string }) => {
    if (ws !== socket) return;
    last = Date.now();
    const m = JSON.parse(e.data);
    switch (m.type) {
      case "host":
        if (ws instanceof PeerSession && isHost(base)) base = m.server;
        break;
      case "network":
        if (ws instanceof PeerSession) online.value = m.online;
        break;
      case "denied":
        if (token && m.msg === "Профиль уже подключён") {
          ws.close();
          break;
        }
        leave();
        error.value = serverMessage(m.msg);
        break;
      case "error":
        error.value = serverMessage(m.msg);
        if (voice.value && m.msg.includes("LiveKit")) closeRadio();
        break;
      case "welcome": {
        airSupported=m.air===true;toyEditing=m.toyEditing===true;
        status.value = "";
        key.value = "";
        link.value = "";
        token = m.token;
        home.value = m.home;
        const old = profiles.value.find(
          (x) => x.server === base && x.id === m.id,
        );
        const a = {
          server: base,
          office: m.office,
          title: m.title,
          id: m.id,
          name: old?.name || name.value,
        };
        if(old && a.title!==old.title)renameVillage(old,a.title);
        account.value = a;
        if(embedded.value){
          scene.value=undefined;
          if(m.initialTable!==true)send("studioGet");
        }
        if (isHost(base) && !old) send("invite");
        update();
        if (!old)
          try {
            await invoke("credential", { account: identity(a), secret: token });
            profiles.value.push(a);
            localStorage.setItem("profiles", JSON.stringify(profiles.value));
          } catch {
            error.value =
              t("Не удалось сохранить вход. Профиль доступен до отключения.", "Could not save login. The profile is available until disconnected.");
          }
        if(embedded.value && profiles.value.some(p=>identity(p)===identity(a)) && socket===ws){auto.value=identity(a); localStorage.setItem("rejoin",auto.value)}
        break;
      }
      case "listener":case "tapes":case "tapeData":case "tapeSaved":case "reaction":
        if(airSupported&&m.room===me.value?.room)notifyPanel("air",m);
        break;
      case "music":notifyPanel("music",m);break;
      case "pong":
        // Recover a missed broadcast without waiting for a conflicting edit.
        if(embedded.value && Number.isSafeInteger(m.tableRev) && m.tableRev > (scene.value?.rev ?? 0)) send("studioGet");
        break;
      case "studio":
        if((m.data?.rev??0)<(scene.value?.rev??0))break;
        scene.value=m.data??null;
        if(m.conflict)notifyPanel("error",t("Стол уже изменился. Попробуй ещё раз", "The table has changed. Try again."));break;
      case "catVisit":receiveCat(m.visit);paintStudio();break;
      case "meow":
        if(me.value && m.room===me.value.room)villageSound("meow");
        break;
      case "toy":notifyPanel("toy",m);break;
      case "ball":ballState=m.ball;paintStudio();break;
      case "party":partyState=m;paintStudio();break;
      case "snapshot":
        clocksSupported=Number.isSafeInteger(m.serverNow);
        if(clocksSupported){
          syncClocks({serverNow:m.serverNow,alarms:m.alarms||{}});
          const mine=m.peers.find((p:Peer)=>p.id===account.value?.id);
          const joined=s.value?.rhythm?.joined;
          if(joined && m.alarms?.[joined] && mine && mine.rhythm!==joined)send("alarmMember",{room:joined});
        }
        if(account.value && typeof m.title==="string" && m.title && account.value.title!==m.title){
          account.value.title=m.title;
          if(scene.value)scene.value.title=m.title;
          renameVillage(account.value,m.title);
        }
        ballState=m.ball||null;partyState=m.party||null;
        receiveCat(m.cat);
        presenceCue(m.peers);
        peers.value = m.peers;
        rooms.value = m.rooms;
        roomIcons.value = m.roomIcons || {};
        open.value = m.open;
        break;
      case "invite":
        clearTimeout(expiration);
        expiration = window.setTimeout(() => (invite.value = ""), 86400000);
        copied.value = false;
        invite.value = inviteLink(base, account.value!.office, m.code);
        break;
      case "ok":
        if (m.op === "revoke") invite.value = "";
        break;
      case "home":
        home.value = m.room;
        break;
      case "social":
        if (
          notifications.value[category(m.kind)] &&
          !quiet.value &&
          current.value === "available" &&
          m.expires * 1000 > Date.now()
        ) {
          if(m.kind==="👋")notifyPanel("wave",m.from);incoming.value = m;
          if (document.hidden) void call("ping");
          clearTimeout(eventTimeout);
          eventTimeout = window.setTimeout(
            () => (incoming.value = undefined),
            Math.min(25000, m.expires * 1000 - Date.now()),
          );
        }
        break;
      case "rtp": {
        if (!(ws instanceof PeerSession) || !voice.value || !allowed.value)
          return;
        const p = peers.value.find((x) => x.id === m.from);
        if (!p || p.id === me.value?.id || p.room !== m.room) return;
        if (
          m.scope === "room"
            ? m.room === me.value?.room
            : m.scope === "hall" && corridor.value
        )
          receive(p.id, p.name, m.scope, m.data, m.repair);
        break;
      }
      case "voice":
        if (ws instanceof PeerSession) return;
        if (
          voice.value &&
          me.value?.room === m.room &&
          !privateName.value &&
          (m.scope === "room" || (current.value === "available" && hall.value))
        )
          await connectRadio(m.scope, m.grant);
        break;
      case "private":
        if (ws instanceof PeerSession) return;
        if (
          current.value === "available" &&
          !quiet.value &&
          physical.value === "online"
        ) {
          closeRadio();
          try {
            await activate();
            privateName.value = m.name;
            await connectRadio("private", m.grant);
          } catch (x) {
            error.value = String(x);
          }
        }
        break;
    }
  };
}
const allowed = computed(
  () =>
    physical.value !== "break" && (physical.value!=="away"||receiveAway.value) &&
    ["available", "focus"].includes(current.value),
);
const corridor = computed(() => hall.value && current.value === "available");
const muted = ref(localStorage.getItem("home-muted") === "yes");
window.addEventListener("efir:mute-home", () => {
  if (embedded.value) toggleHome(true);
});
function toggleHome(off: boolean) {
  if (!off && (!account.value || !allowed.value)) {
    muted.value = true;
    localStorage.setItem("home-muted", "yes");
    if (account.value) error.value = t("Недоступно в текущем режиме", "Unavailable in this status");
    return;
  }
  muted.value = off;
  localStorage.setItem("home-muted", off ? "yes" : "no");
  if (off) closeRadio();
  else void sound();
}
watch(voice, () => {
  void call("set-radio-state", !voice.value);
  if (embedded.value && me.value) update();
});
watch(
  () =>
    embedded.value &&
    me.value?.radio !== undefined &&
    allowed.value &&
    me.value?.room,
  (room) => {
    if (!embedded.value) return;
    if (!room) closeRadio();
    else if (voice.value) resetHome(corridor.value);
    else if (!muted.value) void sound();
  },
);
async function sound() {
  if (embedded.value) {
    if (!allowed.value || me.value?.radio === undefined || voice.value) return;

    try {
      await activateHome(corridor.value, (scope, data, repair) => {
        if (allowed.value && me.value)
          send("rtp", { scope, room: me.value.room, data, repair });
      });
    } catch (x) {
      closeRadio();
      error.value = String(x);
    }
    return;
  }
  if (!["available", "focus"].includes(current.value)) {
    error.value = t("Измени доступность, чтобы подключить звук", "Change your availability to connect audio");
    return;
  }
  try {
    await activate();
    if (!me.value || !voice.value) {
      closeRadio();
      return;
    }
    send("voice", { scope: "room" });
    if (hall.value && current.value === "available")
      send("voice", { scope: "hall" });
  } catch (x) {
    error.value = String(x);
    closeRadio();
  }
}
watch([current, physical, quiet, hall], (_, prev) => {
  if (!embedded.value) closeRadio();
  else if (prev[0] !== current.value || prev[3] !== hall.value)
    resetHome(corridor.value);
  incoming.value = undefined;
  localStorage.setItem("quiet", String(quiet.value));
  update();
});
watch(
  () => me.value?.room,
  () => {
    if (!embedded.value && voice.value) closeRadio();
  },
);
function saveMood() {
  clearTimeout(expiry);
  mood.value = draft.value.trim();
  const end = new Date();
  end.setHours(24, 0, 0, 0);
  until.value =
    !mood.value || !ttl.value
      ? 0
      : Math.floor(
          (ttl.value < 0 ? end.getTime() : Date.now() + ttl.value * 60000) /
            1000,
        );
  if (until.value)
    expiry = window.setTimeout(
      () => {
        mood.value = "";
        draft.value = "";
        until.value = 0;
        void call("office-status", "");
        update();
      },
      until.value * 1000 - Date.now(),
    );
  update();
  void call("office-status", mood.value);
}
const pick = ref(""),
  moodTab = ref(0);
const moodGroups = computed(() => [
  [t("🎧 В потоке", "🎧 In the flow"), t("🍕 Обедаю", "🍕 Having lunch"), t("✨ Рисую", "✨ Drawing"), t("🚀 Запускаю", "🚀 Launching"), t("💭 Задумался", "💭 Thinking"), t("🌿 На паузе", "🌿 Paused"), t("☕ Пью кофе", "☕ Having coffee"), t("💻 Работаю", "💻 Working"), t("📞 На телефоне", "📞 On the phone"), t("🫠 Плавлюсь", "🫠 Melting"), t("🔥 Тушу пожар", "🔥 Putting out a fire"), t("💡 Есть идея", "💡 Have an idea"), t("🪫 Устал", "🪫 Tired"), t("🐈 Глажу кота", "🐈 Petting a cat"), t("👋 Всем привет", "👋 Hello everyone"), t("🪄 Вайбкодинг", "🪄 Vibe coding")],
  [t("😊 Всё хорошо", "😊 All good"), t("😁 Радуюсь", "😁 Happy"), t("⚡ Полон сил", "⚡ Full of energy"), t("🫠 Плавлюсь", "🫠 Melting"), t("😡 Злой", "😡 Angry"), t("😢 Грущу", "😢 Sad"), t("🪫 Устал", "🪫 Tired"), t("🥱 Не выспался", "🥱 Sleep deprived"), t("🤯 В шоке", "🤯 Shocked"), t("😕 В замешательстве", "😕 Confused"), t("😎 На чилле", "😎 Chilling"), t("🦥 Сегодня медленно", "🦥 Taking it slow today"), t("❤️ Влюблён", "❤️ In love"), t("🥳 Праздную", "🥳 Celebrating"), t("🫥 Нет настроения", "🫥 No mood"), t("😴 Засыпаю", "😴 Falling asleep")],
  [t("💻 Работаю", "💻 Working"), t("🤔 Думаю", "🤔 Thinking"), t("🪄 Вайбкодинг", "🪄 Vibe coding"), t("🎨 Творю", "🎨 Creating"), t("🔥 Тушу пожар", "🔥 Putting out a fire"), t("🎵 Слушаю музыку", "🎵 Listening to music"), t("📚 Изучаю", "📚 Learning"), t("📞 На телефоне", "📞 On the phone"), t("🎮 Играю", "🎮 Playing"), t("🔍 Ищу", "🔍 Searching"), t("🧠 Мозг компилируется", "🧠 Brain compiling"), t("🧪 Экспериментирую", "🧪 Experimenting"), t("🧹 Разбираю завалы", "🧹 Clearing a backlog"), t("🧩 Собираю пазл", "🧩 Doing a puzzle"), t("🐙 Всё сразу", "🐙 Everything at once"), t("🦉 Работаю допоздна", "🦉 Working late")],
  [t("☕ Пью кофе", "☕ Having coffee"), t("🍔 Кушаю", "🍔 Eating"), t("🍵 Пью чай", "🍵 Having tea"), t("🚬 На перекуре", "🚬 Taking a smoke break"), t("🚶 Гуляю", "🚶 Walking"), t("🚽 Уединился", "🚽 Taking some time alone"), t("🐈 Глажу кота", "🐈 Petting a cat"), t("🤒 Болею", "🤒 Feeling sick"), t("🌴 Мысленно в отпуске", "🌴 Mentally on vacation"), t("🛋️ Отдыхаю", "🛋️ Resting"), t("🚗 В пути", "🚗 On the move"), t("🍺 Расслабляюсь", "🍺 Relaxing"), t("💤 Сплю", "💤 Sleeping"), t("🏖️ Выходные", "🏖️ Weekend"), t("🍕 Обедаю", "🍕 Having lunch"), t("🪴 Расту потихоньку", "🪴 Growing slowly")],
  [t("💬 Хочу поболтать", "💬 Up for a chat"), t("🛟 Нужна помощь", "🛟 Need help"), t("💡 Есть идея", "💡 Have an idea"), t("🎉 Есть повод", "🎉 Something to celebrate"), t("👂 Готов выслушать", "👂 Happy to listen"), t("👋 Всем привет", "👋 Hello everyone"), t("🌙 До завтра", "🌙 See you tomorrow"), t("📻 Открыт для эфира", "📻 Open to broadcasting"), t("🐝 Скучно одному", "🐝 Lonely"), t("🤝 Давайте вместе", "🤝 Let’s team up"), t("🛰️ На связи", "🛰️ Online"), t("💌 Читаю почту", "💌 Reading email"), t("🫶 Обнимаю", "🫶 Hugging"), t("🎙️ У микрофона", "🎙️ At the microphone"), t("🤫 Тихий час", "🤫 Quiet hour"), t("📝 На планёрке", "📝 At the stand-up")],
]);
function chooseMood(v: string) {
  draft.value = v;
}
const picked = computed(() => peers.value.find((p) => p.id === pick.value));
function talking(p: Peer) {
  return p.id === me.value?.id
    ? !!transmitting.value
    : speaking.value.includes(p.id);
}
watch(peers, () => {
  if (!picked.value) pick.value = "";
});
const moodEditor = ref<HTMLDetailsElement>();
function editMood() {
  if (!moodEditor.value) return;
  moodEditor.value.open = true;
  moodEditor.value.querySelector("input")?.focus();
}
function scrollPeople(event: WheelEvent) {
  const row = event.currentTarget as HTMLElement;
  const before = row.scrollLeft;
  if (!event.deltaX) row.scrollLeft += event.deltaY;
  if (before !== row.scrollLeft) event.preventDefault();
}

function jump(id: string) {
  selected.value = id === me.value?.id ? "" : id;
  const el = document.getElementById("person-" + id);
  if (el) {
    (el.closest("details") as HTMLDetailsElement).open = true;
    el.scrollIntoView({ block: "center" });
  }
}
function favorite() {
  const v = draft.value.trim();
  if (!v) return;
  favorites.value = favorites.value.includes(v)
    ? favorites.value.filter((x) => x !== v)
    : [v, ...favorites.value];
  localStorage.setItem("fav", JSON.stringify(favorites.value));
}
function social(target: string, kind: string) {
  if (kind === "coffee") coffee.value = Date.now();
  send("social", { target, kind });
  selected.value = "";
  incoming.value = undefined;
}
function move(room: string) {
  if (embedded.value) resetHome(corridor.value);
  else closeRadio();
  send("move", { room });
  if(embedded.value)send("home",{room});
}
function roomSave() {
  if (renaming.value) {
    send("rename", { title: newRoom.value, room: renaming.value });
    send("roomIcon", { room: renaming.value, icon: roomIcon.value.trim() });
  } else send("add", { title: newRoom.value, icon: roomIcon.value.trim() });
  newRoom.value = "";
  roomIcon.value = "";
  renaming.value = "";
}
const host = computed(() => {
  try {
    const v = parseInvite(link.value);
    if (v)
      return (
        t("Компьютер владельца · ", "Host computer · ") +
        v.base.slice(7, 19) +
        "…"
      );
    return address(link.value);
  } catch {
    return "";
  }
});
function leaveForAtlas(){
  auto.value="";
  localStorage.removeItem("rejoin");
  leave();
}
onMounted(async () => {
  await listen<string>("village-stopping",({payload})=>{
    if(account.value?.server===payload || (!account.value && base===payload)) leaveForAtlas();
  });
  void listen("toggle-radio", () => panel()?notifyPanel("mute"):toggleHome(!muted.value));
  bindKeys();
  if(auto.value==="solo"){enterSolo();return}
  const a = profiles.value.find((a) => identity(a) === auto.value);
  if (a) {
    void call("session", true);
    login(a);
  }
});
import { press, release, volume, roomShortcut, sink } from "./radio";
const mapOpen = ref(false);
const tuneHost = ref<HTMLElement>();
const choosingVillage = computed(() => page.value === "office" && !status.value && !account.value && choosing.value);
watch(tuneHost, (host, _, cleanup) => {
  if (host) cleanup(menuMusic(host));
}, { flush: "post" });
const studioFrame=ref<HTMLIFrameElement>(), scene=ref(), receiveAway=ref(false);
// The studio document can reload without sending a map-close event.
watch(studioFrame, (frame, _, cleanup) => {
  mapOpen.value=false;
  if(!frame)return;
  let observer: MutationObserver | undefined;
  function bindTown(){
    observer?.disconnect();
    const town=frame?.contentDocument?.getElementById("town");
    const sync=()=>{mapOpen.value=!!town && town.isConnected && !town.hidden};
    sync();
    if(!town)return;
    observer=new MutationObserver(sync);
    observer.observe(town,{attributes:true,attributeFilter:["hidden"]});
  }
  frame.addEventListener("load",bindTown);
  bindTown();
  cleanup(()=>{
    observer?.disconnect();
    frame.removeEventListener("load",bindTown);
  });
},{flush:"post"});
let look="",badge="";
function panel(){return studioFrame.value?.contentWindow as (Window & {efirUpdate?:(x:unknown)=>void;efirNotify?:(op:string,value:unknown)=>void})|null}
function notifyPanel(op:string,value?:unknown){panel()?.efirNotify?.(op,value)}

function enterSolo(){
  let local;
  try {local=JSON.parse(localStorage.getItem("bipovo.solo")||"null")}catch{}
  account.value={id:"solo",name:"Я",server:"solo",office:"solo",title:t("Моя изба","My cabin")};
  rooms.value=local?.rooms||{home:t("Изба","Cabin")};
  roomIcons.value=local?.icons||{};
  scene.value=local?.scene;
  peers.value=[{id:"solo",name:"Я",room:local?.room||"home",role:"owner",presence:physical.value,availability:"available",mood:""}];
  auto.value="solo";
  localStorage.setItem("rejoin","solo");
}
watch(physical, value=>{if(solo.value && me.value){me.value.presence=value;paintStudio()}});
function saveSolo(){
  try{
    localStorage.setItem("bipovo.solo",JSON.stringify({rooms:rooms.value,icons:roomIcons.value,room:me.value?.room,scene:scene.value}));
  }catch{notifyPanel("error",t("Недостаточно места для сохранения", "Insufficient storage space"))}
  paintStudio();
}
function paintStudio(){
  if(!panel()||!me.value||!account.value)return;
  panel()?.efirUpdate?.(JSON.parse(JSON.stringify({
    toyEditing,airSupported:airSupported&&!solo.value,clocksSupported,ball:solo.value?null:ballState,party:solo.value?null:partyState,catVisit:solo.value?null:catVisit,solo:solo.value,id:me.value.id,peers:peers.value,rooms:rooms.value,icons:roomIcons.value,voice:voice.value,
    title:scene.value?.title||account.value.title,admin:admin.value,canCreate:admin.value||open.value,
    online:online.value,speaking:speaking.value,transmitting:transmitting.value,key:roomShortcut.value,
    scenePending:embedded.value && !solo.value && scene.value===undefined,
    invite:invite.value,scene:scene.value,engine:s.value
  })));
}
watch([peers,rooms,roomIcons,voice,online,speaking,transmitting,invite,scene],paintStudio,{flush:"post"});
watch(s,e=>{if(panel())notifyPanel("tick",JSON.parse(JSON.stringify(e)))},{deep:true});
watch(radioSample, sample=>{if(sample)notifyPanel("level",sample)}, {flush:"sync"});
watch(error,v=>{if(v)notifyPanel("error",v)});
function rhythm(v:Record<string,any>){
  const cfg=JSON.parse(JSON.stringify(s.value!.cfg));
  cfg.enabled=[false,true,false];cfg.warn=10;
  if(v.mode)cfg.mode=v.mode==="normal"?"studio":v.mode;
  if(v.minutes)cfg.every[1]=60*v.minutes;
  if(v.rest)cfg.duration[1]=60*v.rest;
  if(v.idle)cfg.idle=v.idle;
  if(v.idle_reset!=null)cfg.idle_reset=v.idle_reset;
  return act("config",cfg)
}
onMounted(()=>window.addEventListener("efir-studio",async event=>{
  if(!panel()||(!embedded.value&&!solo.value)||!me.value)return;
  const {op,value:v}=(event as CustomEvent).detail;
  const ids=Object.keys(rooms.value);
  if(op==="air"){
    if(airSupported&&!solo.value&&v?.room===me.value.room&&["tapePut","tapeGet","tapeList","listener","reaction"].includes(v.op))
      send(v.op,v);
    return;
  }
  if(op==="alarm" || op==="clock-select"){
    if(!clocksSupported || solo.value)return;
    await clockSync;
    if(op==="alarm")send("alarm",{room:v.room,slot:v.slot,minutes:v.minutes,edit:v.edit,table:v.table,draft:v.draft,relocate:v.relocate});
    else await act("clock-select",v);
    return;
  }
  if(op==="profile" && !!s.value?.meeting !== (v.mode==="meeting"))
    void act("meeting",v.mode==="meeting");

  if(op==="resumeTimer"){
    const e=s.value;
    if(!e)return;
    if(e.pause)await act("pause",{seconds:0});
    if(e.meeting)await act("meeting",false);
    if(e.cfg.mode==="paused")await rhythm({mode:v==="quiet"?"quiet":"normal"});
    return;
  }
  if(op==="catLeave"){if(!solo.value)send("catLeave");return;}
  if(op==="meow"){
    villageSound("meow");
    if(!solo.value)send("meow");
    return;
  }
  if(solo.value){
    switch(op){
      case "invite":case "press":case "deckSend":case "unmute":
        notifyPanel("error",t("Ты в личной избе. Для общения создай деревню.", "You are in a personal cabin. Create a village to communicate."));return;
      case "move":if(ids[v]){me.value.room=ids[v];saveSolo()}return;
      case "roomSave":{
        const id=ids[v.index]||crypto.randomUUID();
        rooms.value[id]=v.name;roomIcons.value[id]=v.emoji;saveSolo();return;
      }
      case "scene":scene.value={...v.data,rev:(scene.value?.rev||0)+1};saveSolo();return;
      case "import":notifyPanel("error",t("Импорт доступен в общей деревне", "Import is available in a shared village"));return;
      case "badge":case "profile":case "release":case "wave":return;
    }
  }
  switch(op){
    case "ready":
      paintStudio();
      if(!["studio","quiet","paused"].includes(s.value!.cfg.mode) && !localStorage.getItem("efir.previousRhythm")){
        localStorage.setItem("efir.previousRhythm",JSON.stringify(s.value!.cfg));
        await rhythm({mode:"normal"});
      }
      break;
    case "unmute":toggleHome(false);break;
    case "badge":badge=v;update();break;
    case "profile":badge="";
      receiveAway.value=!!v.receiveAway;
      availability.value=v.mode==="open"?"available":v.mode;
      mood.value=v.text||"";until.value=0;
      look=[v.color,v.emoji,v.pack,+receiveAway.value].join("|");
      if(muted.value&&allowed.value&&v.unmute)toggleHome(false);
      update();break;
    case "press":void press(v==="hall"?"hall":"room","studio");break;
    case "release":release("studio");break;
    case "wave":social(v,"👋");break;
    case "move":if(ids[v])move(ids[v]);break;
    case "output":if(typeof v==="string")sink.value=v;break;
    case "peerVolume":if(typeof v.id==="string"&&Number.isFinite(v.level)) levels.value[v.id]=Math.max(0,Math.min(v.level,200));break;
    case "volume":volume.value=v;localStorage.setItem("studio.volume",String(v));break;
    case "toy":case "party":case "kick":send(op,v);break;
    case "scene":send("studioSave",v);break;
    case "import":send("studioImport",{data:v});break;
    case "deckSend":if(["dj","music"].includes(v.op))send(v.op,{...v,room:me.value.room});break;
    
    case "roomSave":renaming.value=ids[v.index]||"";newRoom.value=v.name;roomIcon.value=v.emoji;roomSave();break;
    case "invite":send("invite");break;
    case "desktop":page.value="settings";void call("widget-close");break;
    case "office":void call("office");break;
    case "leave":leaveForAtlas();break;
    case "rest":void act("start",1);break;
    case "rhythm":await rhythm(v);break;
    case "widget":void call("widget",localStorage.getItem("efir.widgetSize")||"normal");break;
    case "size":void call("widget-size",v);break;
    case "key":
      try{
        if(voice.value)await invoke("shortcuts",{keys:[v]});
        roomShortcut.value=v;localStorage.setItem("keys",JSON.stringify([v]));
      }catch{notifyPanel("error",t("Сочетание занято", "Shortcut already in use"))}
  }
}));
</script>
<template>
  <div class="office">
    <div v-if="choosingVillage || (mapOpen && me && !status && page==='office')" ref="tuneHost" style="position:fixed;inset:0 0 auto auto;z-index:24001"></div>
    <FirstScreen :atlas="!!profiles.length && choosing && !account && !status" v-if="status || !account || !me" :menu="choosingVillage">
    <p class="loadingTown" v-if="status || (account && !me)">
      {{ status || t("Расставляем компьютеры…", "Setting up computers…") }} <button class="textKey" @click="leave">{{ t("Отмена", "Cancel") }}</button>
    </p>
    <template v-else-if="!account">
      <template v-if="choosing">

        <VillageAtlas @reorder="reorderVillage" v-if="profiles.length" :profiles="profiles" :retry-profile="retryProfile" @enter="login" @forget="forget" @rename="renameVillage"/>
        <div class="startButtons">
          <button
            class="mainKey" :aria-label="t('Создать деревню', 'Create village')"
            @click="
              create = true;
              external = false;
              choosing = false;
            "
          >
            <span v-html="homeArt"/>{{ t("Создать деревню","Create village") }}</button>
<button class="aquaKey" @click="create = false;
              choosing = false;
            "
          >
            <span v-html="letter"/>{{ t("У меня приглашение","Join by invite") }}</button>
        </div>
        <button class="bareKey" @click="enterSolo">
          {{ t("Побыть одному", "Use on my own") }}
        </button>
      </template>
      <form v-else class="join quest" @submit.prevent="start">
        <header><button type="button" class="backKey" :aria-label="t('Назад', 'Back')" @click="choosing = true">
          ←
        </button>
        <h2>
          {{
            create
              ? t("Создать деревню", "Create village")
              : t("Войти по приглашению", "Join by invite")
          }}
        </h2><i/></header><div class="questBody">
        <label
          >{{ t("Твоё имя", "Your name")
          }}<input required maxlength="45" v-model.trim="name"
        /></label>
        <template v-if="create">
          <label
            >{{ t("Название деревни", "Office name")
            }}<input required maxlength="64" v-model.trim="title"
          /></label>
          <label
            >{{ t("Размещение", "Location")
            }}<select v-model="external">
              <option :value="false">
                {{ t("На этом компьютере", "On this computer") }}
              </option>
              <option :value="true">
                {{ t("Свой сервер", "Dedicated server") }}
              </option>
            </select></label
          >
          <template v-if="external">
            <label
              >{{ t("Адрес сервера", "Server address")
              }}<input required type="url" v-model="server"
            /></label>
            <label
              >{{ t("Ключ создания", "Creation key")
              }}<input type="password" v-model="key" autocomplete="off"
            /></label>
          </template>
          <p v-else>
            {{
              t(
                "Коллеги смогут зайти, пока компьютер включён и деревня открыта. При закрытии окна Бипово останется в трее.",
                "Keep your computer awake and the office running. Closing the window keeps the office in the tray. Push-to-talk is built in.",
              )
            }}
          </p>
        </template>
        <label v-else
          >{{ t("Приглашение", "Invitation")
          }}<input
            required
            type="text"
            v-model.trim="link"
            placeholder="bipovo://join/#…"
        /></label>
        <small v-if="host && !create">{{ host }}</small>
        <small v-if="(create && !external) || (!create && parseInvite(link))">{{
          t(
            "Бипово использует ретрансляторы Iroh и пробует установить прямую связь. Участники прямого соединения могут видеть IP друг друга. Передавай приглашение только знакомым людям.",
            "Bipovo uses Iroh relays and attempts a direct connection. Direct peers may see each other’s IP addresses. Share invites only with people you trust.",
          )
        }}</small>
        <small v-if="(create && !external) || (!create && parseInvite(link))">{{
          t(
            "При входе рация включится на приём. Голос проходит через компьютер владельца. Микрофон работает при удержании кнопки или горячих клавиш.",
            "Audio joins on entry. Voice passes through the host. Hold a button or shortcut to talk.",
          )
        }}</small>
        <small v-if="!create">{{
          t(
            "Участники увидят имя, избу, присутствие и статус.",
            "Members see your name, room, presence and status.",
          )
        }}</small>
        <button class="primary mainKey">
          {{
            create
              ? t("Создать и войти", "Create and enter")
              : t("Доверяю владельцу, войти", "Trust host and join")
          }}
        </button>
      </div></form>
    </template></FirstScreen>
    <iframe v-else-if="me && (embedded || solo)" ref="studioFrame" allow="display-capture; microphone; camera; autoplay" title="Bipovo" :src="lang==='en'?'/studio/en/index.html':'/studio/index.html'" style="background:#191739;position:fixed;inset:0;width:100vw;height:100vh;border:0;z-index:5000"></iframe>
    <template v-else-if="me">
      <div class="between">
        <h2>{{ account.title }}</h2>
        <button @click="leave">
          <LogOut />{{
            hosting ? t("Остановить офис", "Stop office") : t("Выйти", "Leave")
          }}
        </button>
      </div>
      <button v-if="!embedded" class="selfStatus" @click="draft=mood;statusOpen = true">
        <span class="selfStatusDot" :class="physical"></span>
        <span><b>{{ me.name }}</b><small>{{ embedded && transmitting ? t("В эфире", "On air") : presence[physical] }} · {{ modes[current] }} · {{ mood || t("Добавить статус", "Set a status") }}</small></span><span>⌄</span>
      </button>
      <nav class="roomSwitch" :aria-label="t('Избы', 'Cabins')">
        <button v-for="(n, r) in rooms" :key="r" :class="{selected: me.room === r}" :aria-pressed="me.room === r" @click="me.room !== r && move(String(r))">{{ roomIcons[r] || '⌂' }} {{ n }} <small>{{ peers.filter(p => p.room === r).length }}</small></button>
      </nav>
      <template v-if="embedded">
        <section class="studio">
          <div class="desks" @wheel="scrollPeople">
            <button
              v-for="p in peers"
              :key="p.id"
              :class="{ onAir: talking(p), chosen: pick === p.id }"
              :aria-pressed="pick === p.id"
              :title="
                [p.name, rooms[p.room], p.mood].filter(Boolean).join(' · ')
              "
              @click="p.id === me.id ? (draft = mood, statusOpen = true) : p.presence === 'online' && p.availability === 'available' && !p.quiet ? social(p.id, '👋') : pick = pick === p.id ? '' : p.id"
            >
              <span v-if="p.mood" class="deskMood">{{ p.mood }}</span>
              <Station
                :identity="p.id"
                :live="talking(p)"
                :level="p.id === me?.id ? microphoneLevel : (waveLevels[p.id] || 0)"
                :presence="p.presence"
                :mode="p.availability"
              />
              <b
                >{{ p.name }}{{ p.id === me.id ? t(" · ты", " · you") : "" }}</b
              >
              <small
                ><i :class="p.presence"></i
                >{{
                  talking(p)
                    ? t("В эфире", "On air")
                    : p.presence === "online" && p.availability !== "available"
                      ? modes[p.availability]
                      : presence[p.presence]
                }}</small
              >
            </button>
          </div>
          <div class="studioBar row wrap" v-if="picked">
            <b>{{ picked.name }}</b><span>{{ rooms[picked.room] }}</span
            ><span v-if="picked.mood">{{ picked.mood }}</span>
            <template v-if="picked.id !== me.id">
              <button @click="jump(picked.id)">{{ t("Ещё", "More") }}</button>
            </template>
            <button v-else @click="editMood">
              {{ t("Мой статус", "My status") }}
            </button>
          </div>
          <div class="studioBar row wrap" v-else>
            <span
              >{{ t("За компьютером", "At computer") }}
              <b
                >{{
                  peers.filter((p) => p.presence === "online" || talking(p))
                    .length
                }}
                {{ t("из", "of") }} {{ peers.length }}</b
              ></span
            >
            <button
              v-if="admin && !embedded"
              class="inviteFast"
              @click="invite ? copyInvite() : send('invite')"
            >
              <UserPlus />{{
                copied
                  ? t("Скопировано", "Copied")
                  : invite
                    ? t("Копировать ссылку", "Copy invite")
                    : t("Пригласить", "Invite")
              }}
            </button>
          </div>
        </section>
        <small v-if="me.radio === undefined">{{
          t(
            t("Для рации владельцу нужно обновить Бипово.", "The host needs to update Bipovo for radio."),
            "Ask the host to update Bipovo for voice.",
          )
        }}</small><RadioPanel
          v-else
          home
          :room="rooms[me.room]"
          :blocked="!allowed"
          :listeners="
            peers.filter(
              (p) => p.id !== me?.id && p.room === me?.room && p.radio,
            ).length
          "
          @start="toggleHome(false)"
          @mute="toggleHome(true)"
        />
      </template>
      <RadioPanel v-else @start="sound" />
      <details ref="moodEditor">
        <summary>{{ mood || t("Выбрать X-статус", "Set X-status") }}</summary>

        <div class="moodTabs">
          <button
            v-for="(g, i) in moodGroups"
            @click="moodTab = i"
            :class="{ selected: moodTab === i }"
          >
            {{
              [
                t("Частые", "Quick"),
                t("Настроение", "Mood"),
                t("Дела", "Work"),
                t("Отдых", "Break"),
                t("Общение", "Social"),
              ][i]
            }}
          </button>
        </div>

        <div class="moodPalette">
          <button
            v-for="v in moodGroups[moodTab]"
            :title="v"
            @click="chooseMood(v)"
          >
            {{ v.split(" ")[0] }}
          </button>
        </div>
      <div class="row wrap">
          <input
            v-model="draft"
            maxlength="80"
            :placeholder="t('Как ты?', 'How are you?')"
          /><button
            @click="favorite"
            :class="{ selected: favorites.includes(draft) }"
          >
            <Star />
          </button>
          <select v-model="ttl">
            <option :value="0">{{ t("Бессрочно", "Until cleared") }}</option>
            <option v-for="v in [15, 30, 60]" :value="v">
              {{ v }} {{ t("мин", "min") }}
            </option>
            <option :value="-1">{{ t("До конца дня", "End of day") }}</option>
          </select>
          <button @click="saveMood" class="primary">
            {{ t("Готово", "Done") }}</button><button
            @click="
              draft = '';
              saveMood();
            "
          >
            {{ t("Очистить", "Clear") }}
          </button>
        </div>
        <div class="row wrap">
          <button v-for="v in favorites" @click="draft = v">{{ v }}</button>
        </div>
        <div class="moods">
          <button v-for="v in moods" :title="v" @click="draft = v">
            {{ v.split(" ")[0] }}
          </button>
        </div>
      </details>
      <details v-if="embedded" class="room here">
        <summary>
          <UserPlus />
          {{
            admin
              ? t(
                  "Пригласить коллег и проверить связь",
                  "Invite and connection",
                )
              : t("Подключение", "Connection")
          }}
        </summary>
        <b>{{
          hosting
            ? t("Офис на этом компьютере", "Hosted here")
            : t("Офис на компьютере коллеги", "Hosted by a teammate")
        }}</b>
        <small v-if="hosting">{{
          online
            ? t(
                "Есть связь с ретранслятором. Компьютер должен оставаться включённым.",
                "Relay online. Keep this computer awake.",
              )
            : t(
                "Ищем ретранслятор. Пока связь не установлена, коллеги не смогут войти через интернет.",
                "Looking for a relay. Internet access is pending.",
              )
        }}</small>

        <template v-if="admin">
          <div v-if="invite">
            <input
              readonly
              class="option"
              :value="invite"
              @focus="($event.target as HTMLInputElement).select()"
            />
            <div class="row wrap">
              <button class="primary" @click="copyInvite">
                {{
                  copied
                    ? t("Скопировано", "Copied")
                    : t("Скопировать приглашение", "Copy invitation")
                }}</button><button @click="send('revoke')">
                {{ t("Отозвать все ссылки", "Revoke all links") }}
              </button>
            </div>
            <small>{{
              t(
                "Ссылка действует 24 часа. Коллегам нужно вставить её в Бипово в разделе «Войти по приглашению».",
                "Valid for 24 hours. Paste in Bipovo under Join by invite.",
              )
            }}</small>
          </div>
          <button v-else @click="send('invite')">
            <UserPlus />{{ t("Пригласить коллег", "Invite teammates") }}
          </button>
        </template>
      </details>
      <div v-if="coffee" class="row wrap">
        <button
          @click="
            act('start', 1);
            coffee = undefined;
          "
        >
          {{ t("Начать свой перерыв", "Start my break") }}</button><button
          @click="coffee = undefined"
        >
          {{ t("Позже", "Later") }}
        </button>
      </div>
      <details class="roomManagement"><summary>{{ t("Управление офисом", "Office management") }} · {{ rooms[me.room] }}</summary>
      <div class="between"><h2>{{ t("Избы", "Cabins") }}</h2><button v-if="me.room !== home" @click="move(home)"><Home />{{ t("Домой", "Home") }}</button></div>
      <details
        v-for="(n, r) in rooms"
        :key="r"
        open
        class="room"
        :class="{ here: me.room === r }"
      >
        <summary>
          {{ n }} {{ home === r ? "⌂" : "" }} ·
          {{ peers.filter((p) => p.room === r).length }}
        </summary>
        <div class="row wrap">
          <button v-if="me.room !== r" @click="move(String(r))">
            <DoorOpen />{{ t("Войти", "Enter") }}</button
          ><button v-if="home !== r" @click="send('home', { room: r })">
            {{ t("Сделать домашним", "Set home") }}</button
          ><button
            v-if="admin"
            @click="
              renaming = String(r);
              newRoom = n;
            "
          >
            {{ t("Переименовать", "Rename") }}
          </button>
        </div>
        <template v-for="p in peers.filter((x) => x.room === r)" :key="p.id">
          <button
            class="person"
            :id="'person-' + p.id"
            :disabled="me.id === p.id"
            @click="p.presence === 'online' && p.availability === 'available' && !p.quiet ? social(p.id, '👋') : selected = selected === p.id ? '' : p.id"
          >
            <span
              class="avatar"
              :class="{ present: p.presence === 'online' }"
              >{{ p.name.slice(0, 1).toUpperCase() }}</span>{{ p.name }}
            {{ p.mood
            }}<small
              >{{
                embedded && talking(p)
                  ? t("В эфире", "On air")
                  : presence[p.presence]
              }}
              · {{ modes[p.availability] }}</small
            >
          </button>
          <div class="row wrap" v-if="selected === p.id">
            <button @click="social(p.id, 'knock')">
              {{ t("Тук-тук", "Knock") }}
            </button>
            <button
              v-for="g in [
                '👋',
                '🙌',
                '🫂',
                '☕',
                '❤️',
                '👏',
                '🎉',
                '🛟',
                '😄',
                '✨',
                '🌙',
              ]"
              @click="social(p.id, g)"
            >
              {{ g }}
            </button>
            <label
              >{{ t("Громкость", "Volume") }} {{ p.name
              }}<input
                type="range"
                min="0"
                max="100"
                :value="levels[p.id] ?? 100"
                @input="
                  levels[p.id] = Number(
                    ($event.target as HTMLInputElement).value,
                  )
                "
            /></label>
            <button
              v-if="me.role === 'owner'"
              @click="send('role', { target: p.id })"
            >
              {{
                p.role === "admin"
                  ? t("Снять права", "Remove admin")
                  : t("Назначить администратором", "Make admin")
              }}
            </button>
          </div></template
        >
      </details>
      <details v-if="admin || open"><summary>{{ t("Добавить или настроить избу", "Add or edit a cabin") }}</summary><form class="row wrap" @submit.prevent="roomSave">
          <input
          required
          v-model.trim="newRoom"
          maxlength="50"
          :placeholder="t('Название избы', 'Cabin name')"
        /><input v-model.trim="roomIcon" maxlength="32" :placeholder="t('Эмодзи избы · Win + точка', 'Cabin icon · Win + period')" :aria-label="t('Эмодзи избы', 'Cabin icon')" />
        <input v-if="renaming"
          required
          v-model.trim="newRoom"
          maxlength="50"
          :placeholder="t('Название избы', 'Cabin name')"
        /><button>
          <Plus />{{
            renaming ? t("Сохранить", "Save") : t("Добавить", "Add")
          }}</button
        ><button
          type="button"
          v-if="renaming"
          @click="
            renaming = '';
            newRoom = '';
          "
        >
          {{ t("Отмена", "Cancel") }}
        </button>
      </form></details></details>
      <details v-if="admin">
        <summary>{{ t("Управление офисом", "Office settings") }}</summary>
        <div v-if="!embedded" class="row wrap">
          <button @click="send('invite')">
            <UserPlus />{{
              t("Пригласить на 24 ч", "Invite for 24 hours")
            }}</button
          ><button @click="send('revoke')">
            {{ t("Отозвать все ссылки", "Revoke all links") }}
          </button>
        </div>
        <input
          class="option"
          v-if="invite && !embedded"
          readonly
          :value="invite"
          @focus="($event.target as HTMLInputElement).select()"
        />
        <label
          ><input type="checkbox" :checked="open" @change="send('policy')" />{{
            t(
              "Разрешить участникам создавать избы",
              "Allow members to create cabins",
            )
          }}</label
        >
      </details>
      <div v-if="statusOpen" class="statusBackdrop" @click.self="statusOpen = false">
        <section class="statusDialog" role="dialog" aria-modal="true" :aria-label="t('Мой статус', 'My status')">
          <div class="between"><h2>{{ t("Мой статус", "My status") }}</h2><button @click="statusOpen = false">×</button></div>
          <div class="row wrap"><b>{{ presence[physical] }}</b><small>{{ t("Определяется приложением", "Detected by the app") }}</small></div>
          <div class="moodTabs"><button v-for="(g,i) in moodGroups" :class="{selected:moodTab===i}" @click="moodTab=i">{{ [t('Частые','Quick'),t('Настроение','Mood'),t('Дела','Work'),t('Отдых','Break'),t('Общение','Social')][i] }}</button></div>
          <div class="moodPalette"><button v-for="v in moodGroups[moodTab]" :title="v" @click="draft=v">{{ v.split(' ')[0] }}</button></div>
          <div class="row wrap"><input v-model="draft" maxlength="80" :placeholder="t('Текст статуса', 'Status text')"/><button @click="saveMood();statusOpen=false">{{ t("Сохранить", "Save") }}</button><button @click="draft='';saveMood();statusOpen=false">{{ t("Очистить", "Clear") }}</button></div>
          <h3>{{ t("Как со мной связаться", "Availability") }}</h3>
          <div class="moodTabs"><button v-for="(n,k) in modes" :class="{selected:availability===k}" @click="availability=k">{{ n }}</button></div>
          <small>{{ ({available:t('Слышу избу и общий эфир. Мне можно помахать.','Hear my cabin and village broadcasts. Greetings are welcome.'),focus:t('Слышу только свою избу. Без приветствий.','Hear my cabin only. No greetings.'),meeting:t('Полная тишина. Рация и приветствия выключены.','Silence. Radio and greetings are off.'),dnd:t('Тишина. Причину коллеги не увидят.','Silence. Teammates will not see a reason.'),off:t('Входящий эфир выключен.','Incoming audio is off.')})[current] }}</small>
        </section>
      </div>
      <label
        ><input
          type="checkbox"
          :checked="auto === identity(account)"
          @change="bookmark()"
        />{{ t("Входить при запуске", "Join on startup") }}</label
      >
      <label
        ><input type="checkbox" v-model="quiet" />{{
          t("Отключить жесты и приглашения", "Mute gestures and invites")
        }}</label
      >
      <details v-if="!quiet">
        <summary>
          {{ t("Какие уведомления показывать", "Notification preferences") }}
        </summary>
        <label
          v-for="(n, k) in {
            visit: t('Приветствия и прощания', 'Greetings and farewells'),
            knock: t('Тук-тук и ответы', 'Knocks and replies'),
            coffee: t('Приглашения на кофе', 'Coffee invites'),
            gesture: t('Жесты и реакции', 'Gestures and reactions'),
          }"
          ><input type="checkbox" v-model="notifications[k]" />{{ n }}</label
        >
      </details>
      <label
        ><input type="checkbox" v-model="hall" />{{
          t(
            "Слушать коридор при подключении звука",
            "Listen to village broadcasts when joining audio",
          )
        }}</label
      >
    </template>
    <Teleport to="body">
      <div v-if="incoming" class="flash">
        <b
          >{{ incoming.name }} ·
          {{ messages[incoming.kind] || incoming.kind }}</b
        >
        <div class="row wrap" v-if="incoming.kind === 'knock'">
          <button
            v-for="k in ['yes', 'later', 'busy']"
            @click="social(incoming.from, k)"
          >
            {{ messages[k] }}
          </button>
        </div>
        <button
          v-if="incoming.kind === 'coffee'"
          @click="
            act('start', 1);
            incoming = undefined;
          "
        >
          {{ t("Присоединиться · перерыв", "Join the break") }}
        </button>
        <button @click="incoming = undefined">
          {{ t("Закрыть", "Close") }}
        </button>
      </div>
      <button
        class="flash"
        v-if="transmitting || speaker"
        @click="transmitting ? stop() : (page = 'office')"
      >
        {{ transmitting || speaker }}
        {{ transmitting ? t("· Стоп", "· Stop") : "" }}
      </button>
    </Teleport>
  </div>
</template>
<style>
.choices {
  display: grid;
  gap: 12px;
  margin: 20px 0;
}
.choices button {
  text-align: left;
  justify-content: flex-start;
  padding: 20px;
  gap: 16px;
  font-size: 16px;
}
.choices svg {
  color: var(--green);
}
.office .room .option {
  margin: 12px 0;
  font-size: 12px;
}
.office .room small {
  margin-bottom: 8px;
}

.avatar {
  position: relative;
  display: grid;
  place-items: center;
  width: 30px;
  height: 30px;
  border-radius: 50%;
  background: var(--mint);
  color: var(--green);
}
.avatar.present:after {
  content: "";
  position: absolute;
  bottom: 0;
  right: 0;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #32b68b;
  border: 2px solid var(--card);
}
.join input {
  margin-left: auto;
  width: min(100%, 320px);
}
.join small {
  margin: 18px 0;
}
.office details,
.audio {
  margin: 12px 0;
}
.office summary {
  cursor: pointer;
  padding: 9px 0;
  font-weight: 750;
}
.office input {
  max-width: 100%;
}
.moods {
  display: flex;
  flex-wrap: wrap;
  margin-top: 8px;
}
.moods button {
  font-size: 20px;
  padding: 4px;
  border: none;
  background: transparent;
}
.room,
.audio {
  background: var(--card);
  border-radius: 16px;
  padding: 10px 15px;
  border: 1px solid var(--line);
}
.room.here {
  border-color: var(--green);
}
.room button {
  font-size: 12px;
  padding: 7px;
}
.person {
  display: flex;
  width: 100%;
  margin: 7px 0;
  justify-content: start;
  flex-wrap: wrap;
  overflow-wrap: anywhere;
}
.person small {
  margin-left: auto;
}
.flash {
  position: fixed;
  bottom: 15px;
  right: 15px;
  background: var(--card);
  max-width: 90%;
  padding: 14px;
  box-shadow: 0 6px 50px #122c3930;
  border-radius: 16px;
}
.talk {
  user-select: none;
  touch-action: none;
}
.talk svg {
  pointer-events: none;
}
.talk:active {
  background: #ffbc83;
  color: #1b3037;
}
.office {
  overflow-wrap: anywhere;
}

.studio {
  border-radius: 20px;
  overflow: hidden;
  background: var(--card);
  border: 1px solid var(--line);
  margin-top: 5px;
}
.desks {
  display: flex;
  justify-content: safe center;
  gap: 4px;
  overflow-x: auto;
  background:
    url("./studio.svg") center top / 100% 140px no-repeat,
    linear-gradient(#ffe1af 140px, #fff3da 140px);
  padding: 30px 6px 6px;
  scrollbar-width: thin;
  scroll-snap-type: x proximity;
}
.desks button {
  flex: 0 0 143px;
  padding: 0;
  gap: 0;
  flex-direction: column;
  justify-content: flex-start;
  background: none;
  color: #203e40;
  border: 0;
  scroll-snap-align: center;
  outline-offset: -3px;
}
.desks b,
.desks small {
  max-width: 141px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.desks b {
  margin-top: 18px;
  font-size: 14px;
}
.desks small {
  color: #495e5c;
  margin: 1px 0 3px;
  font-size: 12px;
}
.desks i {
  display: inline-block;
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #939b99;
  margin-right: 5px;
}
.desks i.online {
  background: #13885f;
}
.desks i.break {
  background: #ec924a;
}
.desks .onAir i {
  background: #ef623f;
}
.desks .onAir small {
  color: #a03920;
  font-weight: 800;
}
.desks .chosen b,
.desks button:hover b {
  text-decoration: underline;
  text-underline-offset: 3px;
}
.studioBar {
  padding: 7px 15px;
  min-height: 44px;
  font-size: 13px;
}
.studioBar span {
  color: var(--muted);
}
.studioBar b {
  color: var(--ink);
}
.studioBar button {
  font-size: 12px;
  padding: 6px 10px;
}
.studioBar button:first-of-type {
  margin-left: auto;
}
.studioBar .inviteFast {
  background: var(--mint);
  color: var(--green);
  border: 0;
}
@media (prefers-reduced-motion: no-preference) {
  .desks .computer {
    transition: transform 0.18s ease-out;
  }
  .desks button:hover .computer,
  .desks .chosen .computer {
    transform: translateY(-4px);
  }
  .desks .onAir .computer {
    animation: hop 0.32s ease-out;
  }
  @keyframes hop {
    50% {
      transform: translateY(-8px) rotate(3deg);
    }
  }
}
.moodBubble {
  position: absolute;
  top: 3px;
  z-index: 2;
  background: var(--card);
  border-radius: 14px;
  padding: 6px 10px;
  box-shadow: 0 2px 6px #0002;
  max-width: 145px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.desks button {
  position: relative;
}
.moodBubble {
  position: absolute;
  top: 3px;
  z-index: 2;
  background: var(--card);
  border-radius: 14px;
  padding: 6px 10px;
  box-shadow: 0 2px 6px #0002;
  max-width: 145px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.desks button {
  position: relative;
}
.studioControls {
  display: flex;
  gap: 8px;
  align-items: center;
  flex-wrap: wrap;
  margin: 8px 0;
}
.roomSwitch {
  display: flex;
  gap: 5px;
  overflow: auto;
  flex: 1;
}
.roomSwitch button,
.modeButton {
  font-size: 12px;
  padding: 8px 10px;
  white-space: nowrap;
}
.moodTabs,
.moodPalette {
  display: flex;
  gap: 5px;
  flex-wrap: wrap;
  margin: 8px 0;
}
.moodPalette button {
  font-size: 21px;
  padding: 5px;
}
</style>
