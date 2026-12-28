import { loadStudio } from "./studio";
import { restorePrints } from "./printRefs";
import { PhotoLink } from "./photoLink";
import type { CatVisit, EventFrame, OfficeMessage, Packet, Peer, Scene } from "./officeProtocol";
import { installVoiceReport, path as voicePath, voiceFault } from "./voiceDiagnostics";
import { dom, group, classes } from "./dom";
import "./Office.css";

import { PeerSession, isHost, isPeer } from "./peer";
import { parseInvite, inviteLink } from "./invite";
import { t } from "./state";
import { serverMessage } from "./locale";
import { signal, derived, watch } from "./signals";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { Home, Star, LogOut, Plus, UserPlus, DoorOpen } from "./icons";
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
  radioSample,
  mic,
  audioContextState,
} from "./radio";
import VillageAtlas from "./VillageAtlas";
import { menuMusic } from "./village.js";
import FirstScreen from "./FirstScreen";
import { Welcome, BreakChoice, firstTrip, Crossroads } from "./Welcome";
import { home as homeArt, letter } from "./village.js";
import RadioPanel from "./RadioPanel";
import moods from "./moods.json";
type Account = {
  server: string;
  office: string;
  name: string;
  title: string;
  id: string;
};
const server = signal("http://127.0.0.1:8787"),
  link = signal(""),
  name = signal(""),
  title = signal(""),
  key = signal(""),
  create = signal(false),
  external = signal(false),
  choosing = signal(true),
  online = signal(false);
let expiration = 0;
const hosting = derived(() => isHost(account.value?.server || ""));
const solo = derived(() => account.value?.server === "solo");
const embedded = derived(() => isPeer(account.value?.server || ""));
window.localVoiceAvailable = () => embedded.value;
const profiles = signal<Account[]>(JSON.parse(localStorage.getItem("profiles") || "[]")),
  account = signal<Account>();
const rooms = signal<Record<string, string>>({}),
  roomIcons = signal<Record<string, string>>({}),
  peers = signal<Peer[]>([]),
  me = derived(() => peers.value.find((x) => x.id === account.value?.id)),
  home = signal(""),
  open = signal(true);
const admin = derived(() => !!me.value && me.value.role !== "member");
const status = signal(""),
  invite = signal(""),
  newRoom = signal(""),
  renaming = signal(""),
  selected = signal(""),
  incoming = signal<EventFrame>();
const availability = signal("available"),
  mood = signal(""),
  draft = signal(""),
  ttl = signal(0),
  until = signal(0),
  quiet = signal(localStorage.getItem("quiet") === "true"),
  hall = signal(true);
const statusOpen = signal(false),
  roomIcon = signal("");
const favorites = signal<string[]>(JSON.parse(localStorage.getItem("fav") || "[]"));
const coffee = signal<number>();
const notifications = signal<Record<string, boolean>>(
  JSON.parse(
    localStorage.getItem("notifications") || '{"visit":true,"knock":true,"coffee":true,"gesture":true}',
  ),
);
watch(notifications, () => {
  localStorage.setItem("notifications", JSON.stringify(notifications.value));
  incoming.value = undefined;
  if (!canNudge.value) clearNudge();
  update();
});
const category = (k: string) =>
  ["knock", "yes", "later", "busy"].includes(k)
    ? "knock"
    : k === "coffee"
      ? "coffee"
      : ["👋", "🌙"].includes(k)
        ? "visit"
        : "gesture";
const modes = derived<Record<string, string>>(() => ({
  available: t("Доступен", "Available"),
  focus: t("Концентрация", "Focus"),
  meeting: t("На встрече", "In a meeting"),
  dnd: t("Не беспокоить", "Do not disturb"),
  off: t("Эфир выключен", "Audio off"),
}));
const presence = derived<Record<string, string>>(() => ({
  online: t("За компьютером", "At computer"),
  away: t("Отошёл", "Away"),
  break: t("На перерыве", "On break"),
}));
const messages = derived<Record<string, string>>(() => ({
  knock: t("Тук-тук!", "Knock knock!"),
  coffee: t("Зовёт на кофе", "Coffee?"),
  yes: t("Давай поговорим", "Let’s talk"),
  later: t("Подойду позже", "Later"),
  busy: t("Сейчас занят", "Busy now"),
}));
const current = derived(() =>
  ["dnd", "off", "meeting"].includes(availability.value)
    ? availability.value
    : s.value!.focus
      ? "focus"
      : availability.value,
);
const physical = derived(() => (s.value!.current !== null ? "break" : s.value!.away ? "away" : "online"));
const canNudge = derived(
  () =>
    embedded.value &&
    !solo.value &&
    !quiet.value &&
    notifications.value.knock &&
    physical.value === "online" &&
    current.value === "dnd",
);
let nudge: { from: string; name: string; id: string } | undefined;
function clearNudge() {
  if (!nudge) return;
  nudge = undefined;
  paintStudio();
}
const auto = signal(localStorage.getItem("rejoin") || "");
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
  auto.value = auto.value === identity(account.value!) ? "" : identity(account.value!);
  localStorage.setItem("rejoin", auto.value);
}
let photoLink: PhotoLink | undefined;
function send(op: string, data: object = {}) {
  if (socket?.readyState === WebSocket.OPEN) photoLink?.send({ op, ...data });
}
function update() {
  send("state", {
    badge,
    look,
    availability: current.value,
    presence: physical.value,
    breakIn: s.value?.breakIn || 0,
    quiet: quiet.value,
    canNudge: canNudge.value,
    radio: embedded.value && voice.value && allowed.value,
    hall: hall.value,
    mood: mood.value,
    until: until.value,
  });
}
let clocksSupported = false,
  airSupported = false,
  photoChunks = false,
  supportsBallSpot = false,
  toyEditing = false;
let clockSync = Promise.resolve();
function syncClocks(value: unknown) {
  clockSync = clockSync
    .then(async () => {
      await call("clock-sync", value);
    })
    .catch(() => {});
}
watch(
  () => s.value?.rhythm?.joined,
  (room) => {
    if (clocksSupported && !solo.value) send("alarmMember", { room: room || "" });
  },
);
const newRhythm=signal<"work"|"chat"|undefined>();
const workMinutes=signal("45"), restMinutes=signal("5");
function minuteDial(label:string,minutes:typeof workMinutes,max:number,step:number){
  const shift=(by:number)=>minutes.value=String(Math.max(1,Math.min(max,Math.round(Number(minutes.value)||0)+by)));
  return <div class="minuteDial">
    <label>{label}<input type="number" min="1" max={max} step="1" required={true}
      value={minutes.value} oninput={(event:Event)=>minutes.value=(event.currentTarget as HTMLInputElement).value}/></label>
    <button type="button" aria-label={label+" −"+step} onclick={()=>shift(-step)}>−</button>
    <button type="button" aria-label={label+" +"+step} onclick={()=>shift(step)}>+</button>
  </div>;
}
function initialRhythm(){
  return newRhythm.value || localStorage.getItem("bipovo.defaultRhythm") || (s.value?.cfg.enabled.some(Boolean)?"work":"chat");
}
let createdVillage = false;
const buildingVillage = signal(false);
const disconnected = signal(false);
let reconnect: (() => void) | undefined;
function leave() {
  buildingVillage.value=false;
  createdVillage = false;
  disconnected.value = false;
  reconnect = undefined;
  clearNudge();
  airSupported = false;
  clocksSupported = false;
  syncClocks(null);
  mapOpen.value = false;
  if (embedded.value || solo.value) void call("widget-close");
  scene.value = null;
  look = "";
  badge = "";
  receiveAway.value = false;
  clearTimeout(expiration);
  choosing.value = true;
  online.value = false;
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
  if (document.documentElement.dataset.studio === "office") {
    localStorage.removeItem("rejoin");
    location.reload();
  }
}
function address(raw: string) {
  const u = new URL(raw.trim());
  if (u.protocol !== "https:" && !(u.protocol === "http:" && ["127.0.0.1", "localhost"].includes(u.hostname)))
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
      if (/^(bipovo|efir):/i.test(link.value))
        throw Error(
          t("Приглашение повреждено. Скопируй ссылку целиком.", "Invalid invitation. Copy the full link."),
        );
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
const retryProfile = signal("");
async function login(a: Account) {
  buildingVillage.value=false;
  retryProfile.value = "";
  error.value = "";
  status.value = t("Возвращаемся в деревню…", "Returning to village…");
  try {
    base = isPeer(a.server) ? a.server : address(a.server);
    const secret = await invoke<string>("credential", { account: identity(a) });
    connect({ op: "login", office: a.office, token: secret });
  } catch (reason) {
    void call("session", false);
    status.value = "";
    choosing.value = true;
    retryProfile.value = identity(a);
    error.value =
      String(reason) === "keychain_access"
        ? t(
            "Связка ключей Mac не дала доступ. Повтори вход и разреши доступ для Бипово.",
            "Mac Keychain access failed. Retry and allow access for Bipovo.",
          )
        : String(reason) === "profile_missing"
          ? t(
              "В связке ключей не найден ключ входа. Деревня сохранена.",
              "Login key not found in Keychain. Your village is still saved.",
            )
          : t(
              "Не удалось войти. Профиль сохранён. Попробуй ещё раз.",
              "Could not sign in. Your profile is saved. Try again.",
            );
  }
}
function reorderVillage(from: number, to: number) {
  const next = profiles.value.slice();
  next.splice(to, 0, ...next.splice(from, 1));
  localStorage.setItem("profiles", JSON.stringify(next));
  profiles.value = next;
}
function renameVillage(a: Account, title: string) {
  profiles.value = profiles.value.map((profile) =>
    identity(profile) === identity(a) ? { ...profile, title } : profile,
  );
  localStorage.setItem("profiles", JSON.stringify(profiles.value));
}
async function forget(a: Account) {
  try {
    await invoke("credential", { account: identity(a), secret: "" });
  } catch {}
  localStorage.removeItem("bipovo.rhythm."+identity(a));
  localStorage.removeItem("bipovo.rhythm."+identity(a)+".off");
  localStorage.removeItem("bipovo.rhythm."+identity(a)+".intervals");
  profiles.value = profiles.value.filter((x) => identity(x) !== identity(a));
  localStorage.setItem("profiles", JSON.stringify(profiles.value));
  if (auto.value === identity(a)) {
    auto.value = "";
    localStorage.removeItem("rejoin");
  }
}
let ballState: unknown = null,
  partyState: unknown = null;
let catVisit: CatVisit | null = null;
function receiveCat(v?: CatVisit | null) {
  const t = Date.now();
  if (!v) {
    catVisit = null;
    return;
  }
  const start = t + v.start * 1000;
  if (catVisit?.room === v.room && Math.abs(start - catVisit.start) < 1500) {
    catVisit.rise = Math.min(catVisit.rise, t + v.rise * 1000);
    return;
  }
  catVisit = { room: v.room, start, rise: t + v.rise * 1000 };
}
function villageSound(kind: "arrive" | "room" | "back" | "meow") {
  if (
    quiet.value ||
    current.value !== "available" ||
    physical.value !== "online" ||
    transmitting.value ||
    speaking.value.length
  )
    return;
  const frame = panel() as (Window & { playVillageCue?: (key: string) => void }) | null;
  frame?.playVillageCue?.(kind);
}
function connect(auth: object) {
  buildingVillage.value="op" in auth && auth.op==="create";
  clearTimeout(retry);
  reconnect = undefined;
  disconnected.value = false;
  auth = { ...auth, photoRefs: true, photoChunks: true };
  // A fresh snapshot establishes a baseline, so a reconnect cannot replay the room.
  let baseline = false;
  const resting = new Set<string>();
  function presenceCue(next: Peer[]) {
    const own = next.find((p) => p.id === account.value?.id);
    if (!own) return;
    const before = new Map(peers.value.map((p) => [p.id, p]));
    let cue: "arrive" | "room" | "back" | undefined;
    for (const peer of next) {
      if (peer.id === own.id) continue;
      const prev = before.get(peer.id);
      if (peer.presence === "break") resting.add(peer.id);
      const back = peer.presence === "online" && resting.delete(peer.id);
      if (!baseline) continue;
      if (!prev) cue = "arrive";
      else if (peer.room === own.room && peer.room !== prev.room) cue ??= "room";
      else if (back && peer.room === own.room) cue ??= "back";
    }
    const ids = new Set(next.map((p) => p.id));
    for (const id of resting) if (!ids.has(id)) resting.delete(id);
    baseline = true;
    if (cue) villageSound(cue);
  }
  void call("session", true);
  status.value = buildingVillage.value ? t("Ставим первую избу…", "Building the first cabin…") : t("Подключение…", "Connecting…");
  const ws = isPeer(base) ? new PeerSession(base, auth) : new WebSocket(base.replace(/^http/, "ws") + "/ws");
  socket = ws;
  // Tauri channels already carry objects. Only the WebSocket needs JSON text.
  const transfer = new PhotoLink(packet => {
    if (ws instanceof PeerSession) ws.send(packet);
    else ws.send(JSON.stringify(packet));
  });
  photoLink = transfer;
  last = Date.now();
  heartbeat = window.setInterval(() => {
    if (Date.now() - last > 35000) ws.close();
    else if (embedded.value && scene.value === undefined) send("studioGet");
    else send("ping");
  }, 10000);
  if (ws instanceof WebSocket)
    ws.onopen = () => {
      if (ws === socket) ws.send(JSON.stringify(auth));
    };
  ws.onclose = () => {
    if (ws !== socket) return;
    // The first table snapshot can be interrupted while the scene is inert.
    document.querySelector<HTMLDialogElement>("#bipGuide")?.close();
    if (document.documentElement.dataset.loadingTable) {
      delete document.documentElement.dataset.loadingTable;
      document.body.inert = false;
      document.body.style.visibility = "visible";
    }
    if (panel()) document.querySelector<HTMLDialogElement>("#popup")?.close();
    photoLink = undefined;
    clearNudge();
    clearInterval(heartbeat);
    closeRadio();
    peers.value = [];
    incoming.value = undefined;
    if (token && account.value) {
      status.value = t("Связь прервалась. Повтор через 5 секунд…", "Connection lost. Retrying in 5 seconds…");
      reconnect = () => connect({ op: "login", office: account.value?.office, token });
      retry = window.setTimeout(reconnect, 5000);
    } else {
      leave();
      status.value =
        (ws instanceof PeerSession && ws.message) ||
        t(
          "Сервер недоступен. Проверь адрес и подключение.",
          "Server unavailable. Check the address and connection.",
        );
      if ("op" in auth && auth.op === "login") reconnect = () => connect(auth);
    }
    disconnected.value = true;
  };
  const handlePacket = async (packet: Packet | string) => {
    if (ws !== socket) return;
    last = Date.now();
    let m: OfficeMessage | null;
    try {
      const frame = typeof packet === "string" ? JSON.parse(packet) : packet;
      m = transfer.receive(frame) as OfficeMessage | null;
    } catch {
      ws.close();
      return;
    }
    if (!m) return;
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
        if (panel() && (m.op === "studioSave" || m.msg === "Неверный формат оформления")) {
          notifyPanel("sceneFailure", m.code ?? "sceneFormat");
          break;
        }
        error.value = serverMessage(m.msg);
        if (voice.value && m.msg.includes("LiveKit")) closeRadio();
        break;
      case "welcome": {
        createdVillage = "op" in auth && auth.op === "create" && isPeer(base);
        airSupported = m.air === true;
        toyEditing = m.toyEditing === true;
        supportsBallSpot = m.ballSpot === true;
        photoChunks = m.photoChunks === true;
        status.value = "";
        key.value = "";
        link.value = "";
        token = m.token;
        home.value = m.home;
        const old = profiles.value.find((x) => x.server === base && x.id === m.id);
        const a = {
          server: base,
          office: m.office,
          title: m.title,
          id: m.id,
          name: old?.name || name.value,
        };
        if (old && a.title !== old.title) renameVillage(old, a.title);
        if ("op" in auth && auth.op==="create") {
          const localKey="bipovo.rhythm."+identity(a);
          localStorage.setItem(localKey,initialRhythm());
          if(initialRhythm()==="work")saveIntervals(localKey,+workMinutes.value,+restMinutes.value);
          workMinutes.value="45";
          restMinutes.value="5";
          newRhythm.value=undefined;
        }
        account.value = a;
        if (embedded.value) {
          scene.value = undefined;
          if (m.initialTable !== true) send("studioGet");
        }
        if (isHost(base) && !old) send("invite");
        update();
        if (!old)
          try {
            await invoke("credential", { account: identity(a), secret: token });
            profiles.value = [...profiles.value, a];
            localStorage.setItem("profiles", JSON.stringify(profiles.value));
          } catch {
            error.value = t(
              "Не удалось сохранить вход. Профиль доступен до отключения.",
              "Could not save login. The profile is available until disconnected.",
            );
          }
        if (embedded.value && profiles.value.some((p) => identity(p) === identity(a)) && socket === ws) {
          auto.value = identity(a);
          localStorage.setItem("rejoin", auto.value);
        }
        break;
      }
      case "listener":
      case "tapes":
      case "tapeData":
      case "tapeSaved":
      case "reaction":
        if (airSupported && m.room === me.value?.room) notifyPanel("air", m);
        break;
      case "music":
        notifyPanel("music", m);
        break;
      case "pong":
        if (m.nudgeActive === false) clearNudge();
        // Recover a missed broadcast without waiting for a conflicting edit.
        if (embedded.value && m.tableRev !== undefined && Number.isSafeInteger(m.tableRev) && m.tableRev > (scene.value?.rev ?? 0))
          send("studioGet");
        break;
      case "studio":
        if ((m.data?.rev ?? 0) < (scene.value?.rev ?? 0)) break;
        if (m.photoBase !== undefined) {
          if (m.data?.rev === scene.value?.rev) break;
          if (!restorePrints(m, scene.value)) {
            send("studioGet");
            break;
          }
        }
        scene.value = m.data ?? null;
        if (m.conflict) notifyPanel("sceneFailure", "sceneConflict");
        break;
      case "catVisit":
        receiveCat(m.visit);
        paintStudio();
        break;
      case "meow":
        if (me.value && m.room === me.value.room) villageSound("meow");
        break;
      case "toy":
        notifyPanel("toy", m);
        break;
      case "ball":
        ballState = m.ball;
        paintStudio();
        break;
      case "party":
        partyState = m;
        paintStudio();
        break;
      case "snapshot":
        clocksSupported = Number.isSafeInteger(m.serverNow);
        if (clocksSupported) {
          syncClocks({ serverNow: m.serverNow, alarms: m.alarms || {} });
          const mine = m.peers.find(p => p.id === account.value?.id);
          const joined = s.value?.rhythm?.joined;
          if (joined && m.alarms?.[joined] && mine && mine.rhythm !== joined)
            send("alarmMember", { room: joined });
        }
        if (account.value && typeof m.title === "string" && m.title && account.value.title !== m.title) {
          account.value = { ...account.value, title: m.title };
          if (scene.value) scene.value = { ...scene.value, title: m.title };
          renameVillage(account.value, m.title);
        }
        ballState = m.ball || null;
        partyState = m.party || null;
        receiveCat(m.cat);
        presenceCue(m.peers);
        // Use the host clock only for the difference, even across time zones.
        for (const peer of m.peers) {
          if (peer.breakAt == null || m.serverNow == null) continue;
          const left = peer.breakAt - m.serverNow;
          if (left > 0 && left <= 10) peer.breakDeadline = Date.now() + left * 1000;
        }
        peers.value = m.peers;
        rooms.value = m.rooms;
        roomIcons.value = m.roomIcons || {};
        open.value = m.open;
        break;
      case "invite":
        clearTimeout(expiration);
        expiration = window.setTimeout(() => (invite.value = ""), 86400000);
        invite.value = inviteLink(base, account.value!.office, m.code);
        break;
      case "ok":
        if (m.op === "nudge") notifyPanel("notice", t("Позвали без звука", "Silent nudge sent"));
        if (m.op === "revoke") invite.value = "";
        break;
      case "home":
        home.value = m.room;
        break;
      case "nudge": {
        const sender = peers.value.find((p) => p.id === m.from && p.room === me.value?.room);
        if (canNudge.value && sender && sender !== me.value && typeof m.id === "string") {
          nudge = { from: sender.id, name: sender.name, id: m.id };
          paintStudio();
        }
        break;
      }
      case "social":
        if (
          notifications.value[category(m.kind)] &&
          !quiet.value &&
          current.value === "available" &&
          m.expires * 1000 > Date.now()
        ) {
          if (m.kind === "👋") notifyPanel("wave", m.from);
          incoming.value = m;
          if (document.hidden) void call("ping");
          clearTimeout(eventTimeout);
          eventTimeout = window.setTimeout(
            () => (incoming.value = undefined),
            Math.min(25000, m.expires * 1000 - Date.now()),
          );
        }
        break;
      case "rtp": {
        if (!(ws instanceof PeerSession) || !voice.value || !allowed.value) return;
        const p = peers.value.find((x) => x.id === m.from);
        if (!p || p.id === me.value?.id || p.room !== m.room) return;
        if (m.scope === "room" ? m.room === me.value?.room : m.scope === "hall" && corridor.value)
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
        if (current.value === "available" && !quiet.value && physical.value === "online") {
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
  if (ws instanceof PeerSession) ws.onpacket = handlePacket;
  else ws.onmessage = event => handlePacket(event.data);
}
const allowed = derived(
  () =>
    physical.value !== "break" &&
    (physical.value !== "away" || receiveAway.value) &&
    ["available", "focus"].includes(current.value),
);
const corridor = derived(() => hall.value && current.value === "available");
const muted = signal(localStorage.getItem("home-muted") === "yes");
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
  () => embedded.value && me.value?.radio !== undefined && allowed.value && me.value?.room,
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
        if (!allowed.value || !me.value) return;
        if (socket?.readyState !== WebSocket.OPEN) return voiceFault("voiceSend");
        send("rtp", { scope, room: me.value.room, data, repair });
        voicePath.sent = true;
      });
    } catch (x) {
      voiceFault("voiceInit");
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
    if (hall.value && current.value === "available") send("voice", { scope: "hall" });
  } catch (x) {
    error.value = String(x);
    closeRadio();
  }
}
watch(
  () => !!s.value?.breakIn,
  () => update(),
);
watch([current, physical, quiet, hall], (_, prev) => {
  if (!canNudge.value) clearNudge();
  if (!embedded.value) closeRadio();
  else if (prev[0] !== current.value || prev[3] !== hall.value) resetHome(corridor.value);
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
      : Math.floor((ttl.value < 0 ? end.getTime() : Date.now() + ttl.value * 60000) / 1000);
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
const pick = signal(""),
  moodTab = signal(0);
const moodGroups = derived(() => [
  [
    t("🎧 В потоке", "🎧 In the flow"),
    t("🍕 Обедаю", "🍕 Having lunch"),
    t("✨ Рисую", "✨ Drawing"),
    t("🚀 Запускаю", "🚀 Launching"),
    t("💭 Задумался", "💭 Thinking"),
    t("🌿 На паузе", "🌿 Paused"),
    t("☕ Пью кофе", "☕ Having coffee"),
    t("💻 Работаю", "💻 Working"),
    t("📞 На телефоне", "📞 On the phone"),
    t("🫠 Плавлюсь", "🫠 Melting"),
    t("🔥 Тушу пожар", "🔥 Putting out a fire"),
    t("💡 Есть идея", "💡 Have an idea"),
    t("🪫 Устал", "🪫 Tired"),
    t("🐈 Глажу кота", "🐈 Petting a cat"),
    t("👋 Всем привет", "👋 Hello everyone"),
    t("🪄 Вайбкодинг", "🪄 Vibe coding"),
  ],
  [
    t("😊 Всё хорошо", "😊 All good"),
    t("😁 Радуюсь", "😁 Happy"),
    t("⚡ Полон сил", "⚡ Full of energy"),
    t("🫠 Плавлюсь", "🫠 Melting"),
    t("😡 Злой", "😡 Angry"),
    t("😢 Грущу", "😢 Sad"),
    t("🪫 Устал", "🪫 Tired"),
    t("🥱 Не выспался", "🥱 Sleep deprived"),
    t("🤯 В шоке", "🤯 Shocked"),
    t("😕 В замешательстве", "😕 Confused"),
    t("😎 На чилле", "😎 Chilling"),
    t("🦥 Сегодня медленно", "🦥 Taking it slow today"),
    t("❤️ Влюблён", "❤️ In love"),
    t("🥳 Праздную", "🥳 Celebrating"),
    t("🫥 Нет настроения", "🫥 No mood"),
    t("😴 Засыпаю", "😴 Falling asleep"),
  ],
  [
    t("💻 Работаю", "💻 Working"),
    t("🤔 Думаю", "🤔 Thinking"),
    t("🪄 Вайбкодинг", "🪄 Vibe coding"),
    t("🎨 Творю", "🎨 Creating"),
    t("🔥 Тушу пожар", "🔥 Putting out a fire"),
    t("🎵 Слушаю музыку", "🎵 Listening to music"),
    t("📚 Изучаю", "📚 Learning"),
    t("📞 На телефоне", "📞 On the phone"),
    t("🎮 Играю", "🎮 Playing"),
    t("🔍 Ищу", "🔍 Searching"),
    t("🧠 Мозг компилируется", "🧠 Brain compiling"),
    t("🧪 Экспериментирую", "🧪 Experimenting"),
    t("🧹 Разбираю завалы", "🧹 Clearing a backlog"),
    t("🧩 Собираю пазл", "🧩 Doing a puzzle"),
    t("🐙 Всё сразу", "🐙 Everything at once"),
    t("🦉 Работаю допоздна", "🦉 Working late"),
  ],
  [
    t("☕ Пью кофе", "☕ Having coffee"),
    t("🍔 Кушаю", "🍔 Eating"),
    t("🍵 Пью чай", "🍵 Having tea"),
    t("🚬 На перекуре", "🚬 Taking a smoke break"),
    t("🚶 Гуляю", "🚶 Walking"),
    t("🚽 Уединился", "🚽 Taking some time alone"),
    t("🐈 Глажу кота", "🐈 Petting a cat"),
    t("🤒 Болею", "🤒 Feeling sick"),
    t("🌴 Мысленно в отпуске", "🌴 Mentally on vacation"),
    t("🛋️ Отдыхаю", "🛋️ Resting"),
    t("🚗 В пути", "🚗 On the move"),
    t("🍺 Расслабляюсь", "🍺 Relaxing"),
    t("💤 Сплю", "💤 Sleeping"),
    t("🏖️ Выходные", "🏖️ Weekend"),
    t("🍕 Обедаю", "🍕 Having lunch"),
    t("🪴 Расту потихоньку", "🪴 Growing slowly"),
  ],
  [
    t("💬 Хочу поболтать", "💬 Up for a chat"),
    t("🛟 Нужна помощь", "🛟 Need help"),
    t("💡 Есть идея", "💡 Have an idea"),
    t("🎉 Есть повод", "🎉 Something to celebrate"),
    t("👂 Готов выслушать", "👂 Happy to listen"),
    t("👋 Всем привет", "👋 Hello everyone"),
    t("🌙 До завтра", "🌙 See you tomorrow"),
    t("📻 Открыт для эфира", "📻 Open to broadcasting"),
    t("🐝 Скучно одному", "🐝 Lonely"),
    t("🤝 Давайте вместе", "🤝 Let’s team up"),
    t("🛰️ На связи", "🛰️ Online"),
    t("💌 Читаю почту", "💌 Reading email"),
    t("🫶 Обнимаю", "🫶 Hugging"),
    t("🎙️ У микрофона", "🎙️ At the microphone"),
    t("🤫 Тихий час", "🤫 Quiet hour"),
    t("📝 На планёрке", "📝 At the stand-up"),
  ],
]);
function chooseMood(v: string) {
  draft.value = v;
}
const picked = derived(() => peers.value.find((p) => p.id === pick.value));
function talking(p: Peer) {
  return p.id === me.value?.id ? !!transmitting.value : speaking.value.includes(p.id);
}
watch(peers, () => {
  if (!picked.value) pick.value = "";
});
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
  if (embedded.value) send("home", { room });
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
const host = derived(() => {
  try {
    const v = parseInvite(link.value);
    if (v) return t("Компьютер владельца · ", "Host computer · ") + v.base.slice(7, 19) + "…";
    return address(link.value);
  } catch {
    return "";
  }
});
function leaveForAtlas() {
  auto.value = "";
  localStorage.removeItem("rejoin");
  leave();
}
async function restoreSession() {
  await listen<string>("village-stopping", ({ payload }) => {
    if (account.value?.server === payload || (!account.value && base === payload)) leaveForAtlas();
  });
  void listen("toggle-radio", () => (panel() ? notifyPanel("mute") : toggleHome(!muted.value)));
  bindKeys();
  if (auto.value === "solo") {
    enterSolo();
    return;
  }
  const a = profiles.value.find((a) => identity(a) === auto.value);
  if (a) {
    void call("session", true);
    login(a);
  }
}
import { press, release, volume, roomShortcut, sink } from "./radio";
Object.assign(window, { bipovoAutostart: (enabled?: boolean) => call<boolean>("auto", enabled) });
const mapOpen = signal(false);
const tuneHost = signal<HTMLElement>();
const choosingVillage = derived(
  () => page.value === "office" && !status.value && !account.value && choosing.value,
);
watch(tuneHost, (host, _, cleanup) => {
  if (host) cleanup(menuMusic(host));
});
const scene = signal<Scene | null>(),
  receiveAway = signal(false);
watch(
  () => !!(me.value && (embedded.value || solo.value)),
  async (active, _, cleanup) => {
    if (!active) return;
    let activeView = true;
    let observer: MutationObserver | undefined;
    cleanup(() => {
      activeView = false;
      observer?.disconnect();
    });
    try {
      installVoiceReport(() => ({
        connected: online.value, enabled: voice.value, allowed: allowed.value,
        muted: embedded.value && muted.value, customMic: !!mic.value, customSink: !!sink.value,
        zeroVolume: volume.value === 0, context: audioContextState(), local: embedded.value,
      }));
      await loadStudio("office");
      if (!activeView) return;
      const town = document.getElementById("town");
      if (town) {
        const sync = () => {
          mapOpen.value = !town.hidden;
        };
        observer = new MutationObserver(sync);
        observer.observe(town, { attributeFilter: ["hidden"] });
        sync();
      }
      paintStudio();
    } catch (e) {
      error.value = String(e);
    }
  },
);
let look = "",
  badge = "";
function panel() {
  if (document.documentElement.dataset.studio !== "office") return null;
  return window;
}
function notifyPanel(op: string, value?: unknown) {
  panel()?.efirNotify?.(op, value);
}

function enterSolo() {
  let local;
  try {
    local = JSON.parse(localStorage.getItem("bipovo.solo") || "null");
  } catch {}
  account.value = { id: "solo", name: "Я", server: "solo", office: "solo", title: t("Моя изба", "My cabin") };
  rooms.value = local?.rooms || { home: t("Изба", "Cabin") };
  roomIcons.value = local?.icons || {};
  scene.value = local?.scene;
  peers.value = [
    {
      id: "solo",
      name: "Я",
      room: local?.room || "home",
      role: "owner",
      presence: physical.value,
      availability: "available",
      mood: "",
    },
  ];
  auto.value = "solo";
  localStorage.setItem("rejoin", "solo");
}
watch(physical, (value) => {
  if (solo.value && me.value) {
    peers.value = peers.value.map((p) => (p.id === me.value?.id ? { ...p, presence: value } : p));
  }
});
function saveSolo() {
  try {
    localStorage.setItem(
      "bipovo.solo",
      JSON.stringify({
        rooms: rooms.value,
        icons: roomIcons.value,
        room: me.value?.room,
        scene: scene.value,
      }),
    );
  } catch {
    notifyPanel("error", t("Недостаточно места для сохранения", "Insufficient storage space"));
  }
}
function paintStudio() {
  const view = panel();
  const self = me.value;
  const accountInfo = account.value;
  if (!view?.efirUpdate || !self || !accountInfo) return;
  if (nudge && !peers.value.some((p) => p.id === nudge?.from && p.room === self.room)) nudge = undefined;

  const personal = solo.value;
  // The scene is a read-only snapshot, replaced on receipt. The editor makes
  // its own working copy on revision changes. Don't copy photos on every
  // speaker, roster, or ball update.
  const snapshot = scene.value;
  const live = structuredClone({
    nudge,
    toyEditing,
    supportsBallSpot: personal || supportsBallSpot,
    photoChunks,
    airSupported: airSupported && !personal,
    clocksSupported,
    ball: personal ? null : ballState,
    party: personal ? null : partyState,
    catVisit: personal ? null : catVisit,
    solo: personal,
    id: self.id,
    peers: peers.value,
    rooms: rooms.value,
    icons: roomIcons.value,
    voice: voice.value,
    title: snapshot?.title || accountInfo.title,
    admin: admin.value,
    createdVillage,
    villageMode: villageMode(),
    canCreate: personal || admin.value || open.value,
    online: online.value,
    speaking: speaking.value,
    transmitting: transmitting.value,
    key: roomShortcut.value,
    scenePending: embedded.value && !personal && snapshot === undefined,
    invite: invite.value,
    engine: s.value,
  });
  view.efirUpdate({ ...live, scene: snapshot });
}
watch([peers, rooms, roomIcons, voice, online, speaking, transmitting, invite, scene], paintStudio);
watch(s, (e) => {
  panel()?.efirNotify?.("tick", structuredClone(e));
});
watch(
  radioSample,
  (sample) => {
    if (sample) notifyPanel("level", sample);
  },
  { flush: "sync" },
);
watch(error, (v) => {
  if (v) notifyPanel("error", v);
});
// Store only the personal preference. Never put it in a scene or send it to peers.
const rhythmKey = () => "bipovo.rhythm." + identity(account.value!);
const localDay = () => new Date().toDateString();
function villageMode() {
  const key = rhythmKey();
  const mode = localStorage.getItem(key) || localStorage.getItem("bipovo.defaultRhythm");
  if (mode === "work" && localStorage.getItem(key+".off") === localDay()) return "today";
  return mode;
}
function saveIntervals(key:string,minutes:number,rest:number){
  localStorage.setItem(key+".intervals",minutes+","+rest);
}
function applyVillageMode() {
  if (!account.value || !s.value) return;
  const cfg = s.value.cfg;
  if (!localStorage.getItem("bipovo.defaultRhythm"))
    localStorage.setItem("bipovo.defaultRhythm",cfg.enabled.some(Boolean)?"work":"chat");
  const mode = villageMode();
  const key=rhythmKey();
  const defaults="bipovo.default";
  if(!localStorage.getItem(defaults+".intervals"))saveIntervals(defaults,cfg.every[1]/60,cfg.duration[1]/60);
  const pair=localStorage.getItem(key+".intervals") || localStorage.getItem(defaults+".intervals")!;
  const [minutes,rest]=pair.split(",").map(Number);
  const changed=minutes*60!==cfg.every[1] || rest*60!==cfg.duration[1];
  if (mode === "work" && (!cfg.enabled.some(Boolean)||changed))
    return rhythm({mode:"normal",minutes,rest,restore:true});
  if (mode !== "work" && (cfg.enabled.some(Boolean)||cfg.mode!=="quiet")) return rhythm({mode:"quiet",restore:true});
}
watch(()=>s.value && localDay(),()=>{if(me.value && panel()?.efirUpdate)void applyVillageMode()});
type RhythmChange = {
  mode?: "quiet" | "normal" | "paused";
  minutes?: number;
  rest?: number;
  idle?: number;
  idle_reset?: number;
  restore?: boolean;
  untilTomorrow?: boolean;
};
async function rhythm(v: RhythmChange) {
  const cfg = structuredClone(s.value!.cfg);
  if (v.mode === "quiet") cfg.enabled = [false, false, false];
  else if (v.mode === "normal" || cfg.enabled.some(Boolean)) cfg.enabled = [false, true, false];
  cfg.warn = 10;
  if (v.mode) cfg.mode = v.mode === "normal" ? "studio" : v.mode;
  if (v.minutes) cfg.every[1] = 60 * v.minutes;
  if (v.rest) cfg.duration[1] = 60 * v.rest;
  if (v.idle) cfg.idle = v.idle;
  if (v.idle_reset != null) cfg.idle_reset = v.idle_reset;
  const key=account.value && rhythmKey();
  if(key && v.mode==="normal" && !v.restore){
    const pair=localStorage.getItem(key+".intervals")||localStorage.getItem("bipovo.default.intervals");
    if(pair){
      const [minutes,rest]=pair.split(",").map(Number);
      cfg.every[1]=minutes*60;
      cfg.duration[1]=rest*60;
    }
  }
  const saved=await act("config", cfg);
  if(saved && key && (v.minutes || v.rest))saveIntervals(key,cfg.every[1]/60,cfg.duration[1]/60);
  if(saved && key && !v.restore && (v.mode==="quiet" || v.mode==="normal")){
    localStorage.setItem(key,v.untilTomorrow || v.mode==="normal"?"work":"chat");
    if(v.untilTomorrow)localStorage.setItem(key+".off",localDay());
    else localStorage.removeItem(key+".off");
    paintStudio();
  }
  return saved;
}
// Only editor actions use room indices. Audio frames already carry a room ID.
function roomIdAt(index: number) {
  return Object.keys(rooms.value)[index];
}
window.addEventListener("efir-studio", async (event) => {
  if (!panel() || (!embedded.value && !solo.value) || !me.value) return;
  const { op, value: v } = (event as CustomEvent).detail;
  if (op === "air") {
    if (
      airSupported &&
      !solo.value &&
      v?.room === me.value.room &&
      ["tapePut", "tapeGet", "tapeList", "listener", "reaction"].includes(v.op)
    )
      send(v.op, v);
    return;
  }
  if (op === "alarm" || op === "clock-select") {
    if (!clocksSupported || solo.value) return;
    await clockSync;
    if (op === "alarm")
      send("alarm", {
        room: v.room,
        slot: v.slot,
        minutes: v.minutes,
        edit: v.edit,
        table: v.table,
        draft: v.draft,
        relocate: v.relocate,
        remove: v.remove,
      });
    else await act("clock-select", v);
    return;
  }
  if (op === "meeting") {
    await act("meeting", !!v);
    return;
  }

  if (op === "resumeTimer") {
    const e = s.value;
    if (!e) return;
    if (e.pause) await act("pause", { seconds: 0 });
    if (e.meeting) await act("meeting", false);
    if (e.cfg.mode === "paused") await rhythm({ mode: v === "quiet" ? "quiet" : "normal" });
    return;
  }
  if (op === "catLeave") {
    if (!solo.value) send("catLeave");
    return;
  }
  if (op === "meow") {
    villageSound("meow");
    if (!solo.value) send("meow");
    return;
  }
  if (solo.value) {
    switch (op) {
      case "invite":
      case "press":
      case "deckSend":
      case "unmute":
        notifyPanel(
          "error",
          t(
            "Ты в личной избе. Для общения создай деревню.",
            "You are in a personal cabin. Create a village to communicate.",
          ),
        );
        return;
      case "move": {
        const room = roomIdAt(v);
        if (room) {
          peers.value = peers.value.map((p) => (p.id === me.value?.id ? { ...p, room } : p));
          saveSolo();
        }
        return;
      }
      case "roomSave": {
        const id = roomIdAt(v.index) || crypto.randomUUID();
        rooms.value = { ...rooms.value, [id]: v.name };
        roomIcons.value = { ...roomIcons.value, [id]: v.emoji };
        saveSolo();
        return;
      }
      case "scene":
        // The local editor can mutate its objects after dispatch.
        scene.value = { ...structuredClone(v.data), rev: (scene.value?.rev || 0) + 1 };
        saveSolo();
        return;
      case "import":
        notifyPanel("error", t("Импорт доступен в общей деревне", "Import is available in a shared village"));
        return;
      case "badge":
      case "profile":
      case "release":
      case "wave":
        return;
    }
  }
  switch (op) {
    case "ready":
      await applyVillageMode();
      paintStudio();
      if (
        !["studio", "quiet", "paused"].includes(s.value!.cfg.mode) &&
        !localStorage.getItem("efir.previousRhythm")
      ) {
        localStorage.setItem("efir.previousRhythm", JSON.stringify(s.value!.cfg));
        await rhythm({ mode: "normal" });
      }
      break;
    case "unmute":
      toggleHome(false);
      break;
    case "badge":
      badge = v;
      update();
      break;
    case "profile":
      badge = "";
      receiveAway.value = !!v.receiveAway;
      availability.value = v.mode === "open" ? "available" : v.mode;
      mood.value = v.text || "";
      until.value = 0;
      look = [v.color, v.emoji, v.pack, +receiveAway.value].join("|");
      if (muted.value && allowed.value && v.unmute) toggleHome(false);
      update();
      break;
    case "press":
      void press(v === "hall" ? "hall" : "room", "studio");
      break;
    case "release":
      release("studio");
      break;
    case "wave":
      social(v, "👋");
      break;
    case "nudge":
      send("nudge", { target: v });
      break;
    case "dismissNudge":
      if (nudge?.id === v) clearNudge();
      break;
    case "move": {
      const room = roomIdAt(v);
      if (room) move(room);
      break;
    }
    case "output":
      if (typeof v === "string") sink.value = v;
      break;
    case "peerVolume":
      if (typeof v.id === "string" && Number.isFinite(v.level))
        levels.value = { ...levels.value, [v.id]: Math.max(0, Math.min(v.level, 200)) };
      break;
    case "volume":
      volume.value = v;
      localStorage.setItem("studio.volume", String(v));
      break;
    case "toy":
    case "party":
    case "kick":
      send(op, v);
      break;
    case "scene":
      send("studioSave", v);
      break;
    case "import":
      send("studioImport", { data: v });
      break;
    case "deckSend":
      if (["dj", "music"].includes(v.op)) send(v.op, { ...v, room: me.value.room });
      break;

    case "roomSave":
      renaming.value = roomIdAt(v.index) || "";
      newRoom.value = v.name;
      roomIcon.value = v.emoji;
      roomSave();
      break;
    case "invite":
      send("invite");
      break;
    case "desktop":
      page.value = "settings";
      void call("widget-close");
      break;
    case "office":
      void call("office");
      break;
    case "leave":
      leaveForAtlas();
      break;
    case "rest":
      void act("start", 1);
      break;
    case "rhythm":
      await rhythm(v);
      break;
    case "widget":
      void call("widget", localStorage.getItem("efir.widgetSize") || "normal");
      break;
    case "size":
      void call("widget-size", v);
      break;
    case "key":
      try {
        if (voice.value) await invoke("shortcuts", { keys: [v] });
        roomShortcut.value = v;
        localStorage.setItem("keys", JSON.stringify([v]));
      } catch {
        notifyPanel("error", t("Сочетание занято", "Shortcut already in use"));
      }
  }
});
void restoreSession();
export default function Office() {
  const self = me.value,
    invitation = incoming.value;
  const askBreaks = !!s.value?.cfg.choose_breaks;
  const welcome = choosingVillage.value && (askBreaks || (firstTrip.value && !profiles.value.length));
  return (
    <>
      <div class="office">
        {choosingVillage.value || (mapOpen.value && self && !status.value && page.value === "office") ? (
          <div ref={tuneHost} style="position:fixed;inset:0 0 auto auto;z-index:24001" />
        ) : null}
        {status.value || !account.value || !self ? (
          <FirstScreen
            welcome={welcome}
            crossroads={welcome && !askBreaks}
            villageCount={profiles.value.length}
            atlas={!!profiles.value.length && choosing.value && !account.value && !status.value}
            menu={choosingVillage.value}
          >
            {status.value || (account.value && !self) ? (
              <section class="signalCard" role="status">
                <div aria-hidden="true" art={`<svg width="192" height="72" viewBox="0 0 64 24" shape-rendering="crispEdges">
                  <path fill="#17142f" d="M1 21h23v2H1zm39 0h23v2H40z"/>
                  <path fill="#e1a56f" d="M9 16h6v4h5v2H4v-2h5zm40 0h6v4h5v2H44v-2h5z"/>
                  <path fill="#ffe5ab" d="M2 3h20v14H2zm40 0h20v14H42z"/>
                  <path fill="#241d3c" d="M4 5h16v10H4zm40 0h16v10H44z"/>
                  <path fill="#77ebcf" d="M7 8h2v3H7zm8 0h2v3h-2zm-5 4h4v1h-4z"/>
                  <path fill="#afa0c9" d="M47 9h3v1h-3zm7 0h3v1h-3zm-4 3h4v1h-4z"/>
                  <path fill="#ffb469" d="M22 10h5v2h-5zm15 0h5v2h-5z"/>
                  <path class="spark" fill="#ffe783" d="M32 3h4l-4 6h4l-7 10 2-8h-3z"/>
                </svg>`} />
                <strong>{disconnected.value ? t("Деревня не отвечает", "Village offline") : buildingVillage.value ? t("Строим деревню…", "Building your village…") : t("Ищем деревню…", "Finding the village…")}</strong>
                <p>{status.value || t("Расставляем компьютеры…", "Setting up computers…")}</p>
                {disconnected.value && reconnect ? <button class="mainKey" onclick={() => reconnect?.()}>{t("Повторить сейчас", "Retry now")}</button> : null}
                <button class="signalBack" onclick={() => leave()}>
                  {disconnected.value ? t("К деревням", "Back to villages") : t("Отмена", "Cancel")}
                </button>
              </section>
            ) : !account.value ? (
              <>
                {choosing.value ? (
                  <>
                    {askBreaks ? <><Welcome askBreaks={true}/><BreakChoice /></> : welcome ?
                      <Crossroads go={path=>{
                        if(path==="solo"){enterSolo();return}
                        create.value=path==="host";
                        external.value=false;
                        choosing.value=false;
                      }}/> : <>
                    {profiles.value.length ? (
                      <VillageAtlas
                        onreorder={reorderVillage}
                        profiles={profiles.value}
                        retryProfile={retryProfile.value}
                        onenter={login}
                        onforget={forget}
                        onrename={renameVillage}
                      />
                    ) : null}
                    <div class="startButtons villageKeys">
                      <button
                        class="mainKey"
                        aria-label={t("Создать деревню", "Create village")}
                        onclick={() => {
                          create.value = true;
                          external.value = false;
                          choosing.value = false;
                        }}
                      >
                        <span art={homeArt} />
                        {t("Создать деревню", "Create village")}
                      </button>
                      <button
                        class="aquaKey"
                        onclick={() => {
                          create.value = false;
                          choosing.value = false;
                        }}
                      >
                        <span art={letter} />
                        {t("Меня пригласили", "Join by invite")}
                      </button>
                    </div>
                    <button
                      class="bareKey"
                      onclick={() => {
                        enterSolo();
                      }}
                    >
                      {t("Побыть одному", "Use on my own")}
                    </button>
                    </>}
                  </>
                ) : (
                  <form
                    class="join quest"
                    onsubmit={(event) => {
                      event.preventDefault();
                      start();
                    }}
                  >
                    <header>
                      <button
                        type="button"
                        class="backKey"
                        aria-label={t("Назад", "Back")}
                        onclick={() => {
                          choosing.value = true;
                        }}
                      >
                        {" ← "}
                      </button>
                      <h2>
                        {create.value
                          ? t("Создать деревню", "Create village")
                          : t("Войти по приглашению", "Join by invite")}
                      </h2>
                      <i />
                    </header>
                    <div class="questBody">
                      <label>
                        {t("Твоё имя", "Your name")}
                        <input
                          required={true}
                          maxlength="45"
                          value={name.value}
                          oninput={(event) => {
                            name.value = (event.currentTarget as HTMLInputElement).value.trim();
                          }}
                        />
                      </label>
                      {create.value ? (
                        <>
                          <label>
                            {t("Название деревни", "Village name")}
                            <input
                              required={true}
                              maxlength="64"
                              value={title.value}
                              oninput={(event) => {
                                title.value = (event.currentTarget as HTMLInputElement).value.trim();
                              }}
                            />
                          </label>
                          <fieldset class="personalChoice">
                            <legend>{t("Мой ритм в этой деревне","My rhythm in this village")}</legend>
                            <button type="button" aria-pressed={String(initialRhythm()==="chat")} onclick={()=>newRhythm.value="chat"}>{t("Общаюсь","Just chatting")}</button>
                            <button type="button" aria-pressed={String(initialRhythm()==="work")} onclick={()=>newRhythm.value="work"}>{t("Работаю","Working")}</button>
                          </fieldset>
                          {initialRhythm()==="work"?<div class="minutePair">
                            {minuteDial(t("Работа, мин","Work, min"),workMinutes,180,5)}
                            {minuteDial(t("Отдых, мин","Rest, min"),restMinutes,120,1)}
                          </div>:null}
                          <label>
                            {t("Размещение", "Location")}
                            <select
                              value={external.value}
                              oninput={(event) => {
                                external.value = (event.currentTarget as HTMLSelectElement).value === "true";
                              }}
                            >
                              <option value={false}>{t("На этом компьютере", "On this computer")}</option>
                              <option value={true}>{t("Свой сервер", "Dedicated server")}</option>
                            </select>
                          </label>
                          {external.value ? (
                            <>
                              <label>
                                {t("Адрес сервера", "Server address")}
                                <input
                                  required={true}
                                  type="url"
                                  value={server.value}
                                  oninput={(event) => {
                                    server.value = (event.currentTarget as HTMLInputElement).value;
                                  }}
                                />
                              </label>
                              <label>
                                {t("Ключ создания", "Creation key")}
                                <input
                                  type="password"
                                  value={key.value}
                                  autocomplete="off"
                                  oninput={(event) => {
                                    key.value = (event.currentTarget as HTMLInputElement).value;
                                  }}
                                />
                              </label>
                            </>
                          ) : null}
                        </>
                      ) : (
                        <label>
                          {t("Приглашение", "Invitation")}
                          <input
                            required={true}
                            type="text"
                            value={link.value}
                            placeholder="bipovo://join/#…"
                            oninput={(event) => {
                              link.value = (event.currentTarget as HTMLInputElement).value.trim();
                            }}
                          />
                        </label>
                      )}
                      {host.value && !create.value ? <small>{host.value}</small> : null}
                      {(create.value && !external.value) || (!create.value && parseInvite(link.value)) ? (
                        <div class="villageRules">
                          <small>{create.value?t("Гости могут зайти, пока Бипово работает на твоём компьютере.","Guests can join while your computer is awake and your village is open."):t("Доверяй только знакомым. При прямой связи участники могут видеть твой IP.","Only join people you trust. Direct connections may reveal your IP.")}</small>
                          <small class="radioPromise">{t("При входе микрофон выключен. Для разговора зажми «В эфир». Отпустишь — микрофон выключится.","Your mic is off when you join. Hold Talk to speak. Release to switch the mic off.")}</small>
                          <details>
                            <summary>{t("Как работает Бипово?","How does Bipovo work?")}</summary>
                            {create.value?<p><b>{t("Кто держит деревню открытой","Hosting")}</b>{t("Закроешь окно — деревня останется в трее. Если компьютер уснёт, гости потеряют связь.","Closing the window keeps the village in the tray. Sleep disconnects guests.")}</p>:null}
                            <p><b>{t("Деревня и избы","Villages and cabins")}</b>{t("Деревня объединяет твою компанию. В каждой избе свой разговор. Можно зайти в гости или выйти в эфир на всю деревню.","A village brings your group together. Each cabin has its own conversation. Drop in or broadcast to the village.")}</p>
                            <p><b>{t("Рация","Radio")}</b>{t("Ты слышишь тех, кто вышел в эфир. Рация включает микрофон только пока ты держишь кнопку или горячие клавиши. Голос проходит через компьютер владельца деревни.","You hear people who press Talk. The radio only uses your mic while you hold Talk or a shortcut. Voice passes through the village host.")}</p>
                            <p><b>{t("Связь","Connection")}</b>{t("Бипово использует ретрансляторы Iroh и пробует соединиться напрямую. Тогда участники могут видеть IP друг друга. Делись ссылкой только со знакомыми.","Bipovo uses Iroh relays and tries a direct connection. Direct peers may see each other’s IP addresses. Only invite people you trust.")}</p>
                            <p><b>{t("Что видно другим","What others see")}</b>{t("Имя, избу, присутствие и статус. Ритм работы выбираешь только для себя.","Your name, cabin, presence and status. Your break settings are private.")}</p>
                          </details>
                        </div>
                      ) : !create.value ? <small>{t("Участники увидят имя, избу, присутствие и статус.","Members see your name, room, presence and status.")}</small>:null}
                      <button class="primary mainKey">
                        {create.value
                          ? t("Создать и войти", "Create and enter")
                          : t("Доверяю владельцу, войти", "Trust host and join")}
                      </button>
                    </div>
                  </form>
                )}
              </>
            ) : null}
          </FirstScreen>
        ) : self && (embedded.value || solo.value) ? (
          <></>
        ) : self ? (
          <>
            <div class="between">
              <h2>{account.value.title}</h2>
              <button
                onclick={() => {
                  leave();
                }}
              >
                <LogOut />
                {hosting.value ? t("Остановить офис", "Stop office") : t("Выйти", "Leave")}
              </button>
            </div>
            {!embedded.value ? (
              <button
                class="selfStatus"
                onclick={() => {
                  draft.value = mood.value;
                  statusOpen.value = true;
                }}
              >
                <span class={classes("selfStatusDot", physical.value)} />
                <span>
                  <b>{self.name}</b>
                  <small>
                    {embedded.value && transmitting.value
                      ? t("В эфире", "On air")
                      : presence.value[physical.value]}
                    {" · "}
                    {modes.value[current.value]}
                    {" · "}
                    {mood.value || t("Добавить статус", "Set a status")}
                  </small>
                </span>
                <span>{"⌄"}</span>
              </button>
            ) : null}
            <nav class="roomSwitch" aria-label={t("Избы", "Cabins")}>
              {Object.entries(rooms.value).map(([r, n]) => (
                <button
                  key={r}
                  class={classes({ selected: self.room === r })}
                  aria-pressed={self.room === r}
                  onclick={() => {
                    self.room !== r && move(String(r));
                  }}
                >
                  {roomIcons.value[r] || "⌂"} {n}{" "}
                  <small>{peers.value.filter((p) => p.room === r).length}</small>
                </button>
              ))}
            </nav>
            <RadioPanel onstart={sound} />
            <details>
              <summary>{mood.value || t("Выбрать X-статус", "Set X-status")}</summary>
              <div class="moodTabs">
                {moodGroups.value.map((g, i) => (
                  <button
                    class={classes({ selected: moodTab.value === i })}
                    onclick={() => {
                      moodTab.value = i;
                    }}
                  >
                    {
                      [
                        t("Частые", "Quick"),
                        t("Настроение", "Mood"),
                        t("Дела", "Work"),
                        t("Отдых", "Break"),
                        t("Общение", "Social"),
                      ][i]
                    }
                  </button>
                ))}
              </div>
              <div class="moodPalette">
                {moodGroups.value[moodTab.value].map((v) => (
                  <button
                    title={v}
                    onclick={() => {
                      chooseMood(v);
                    }}
                  >
                    {v.split(" ")[0]}
                  </button>
                ))}
              </div>
              <div class="row wrap">
                <input
                  value={draft.value}
                  maxlength="80"
                  placeholder={t("Как ты?", "How are you?")}
                  oninput={(event) => {
                    draft.value = (event.currentTarget as HTMLInputElement).value;
                  }}
                />
                <button
                  class={classes({ selected: favorites.value.includes(draft.value) })}
                  onclick={() => {
                    favorite();
                  }}
                >
                  <Star />
                </button>
                <select
                  value={ttl.value}
                  oninput={(event) => {
                    ttl.value = Number((event.currentTarget as HTMLSelectElement).value);
                  }}
                >
                  <option value={0}>{t("Бессрочно", "Until cleared")}</option>
                  {[15, 30, 60].map((v) => (
                    <option value={v}>
                      {v} {t("мин", "min")}
                    </option>
                  ))}
                  <option value={-1}>{t("До конца дня", "End of day")}</option>
                </select>
                <button
                  class="primary"
                  onclick={() => {
                    saveMood();
                  }}
                >
                  {t("Готово", "Done")}
                </button>
                <button
                  onclick={() => {
                    draft.value = "";
                    saveMood();
                  }}
                >
                  {t("Очистить", "Clear")}
                </button>
              </div>
              <div class="row wrap">
                {favorites.value.map((v) => (
                  <button
                    onclick={() => {
                      draft.value = v;
                    }}
                  >
                    {v}
                  </button>
                ))}
              </div>
              <div class="moods">
                {moods.map((v) => (
                  <button
                    title={v}
                    onclick={() => {
                      draft.value = v;
                    }}
                  >
                    {v.split(" ")[0]}
                  </button>
                ))}
              </div>
            </details>
            {coffee.value ? (
              <div class="row wrap">
                <button
                  onclick={() => {
                    act("start", 1);
                    coffee.value = undefined;
                  }}
                >
                  {t("Начать свой перерыв", "Start my break")}
                </button>
                <button
                  onclick={() => {
                    coffee.value = undefined;
                  }}
                >
                  {t("Позже", "Later")}
                </button>
              </div>
            ) : null}
            <details class="roomManagement">
              <summary>
                {t("Управление офисом", "Office management")}
                {" · "}
                {rooms.value[self.room]}
              </summary>
              <div class="between">
                <h2>{t("Избы", "Cabins")}</h2>
                {self.room !== home.value ? (
                  <button
                    onclick={() => {
                      move(home.value);
                    }}
                  >
                    <Home />
                    {t("Домой", "Home")}
                  </button>
                ) : null}
              </div>
              {Object.entries(rooms.value).map(([r, n]) => (
                <details key={r} open={true} class={classes("room", { here: self.room === r })}>
                  <summary>
                    {n} {home.value === r ? "⌂" : ""}
                    {" · "}
                    {peers.value.filter((p) => p.room === r).length}
                  </summary>
                  <div class="row wrap">
                    {self.room !== r ? (
                      <button
                        onclick={() => {
                          move(String(r));
                        }}
                      >
                        <DoorOpen />
                        {t("Войти", "Enter")}
                      </button>
                    ) : null}
                    {home.value !== r ? (
                      <button
                        onclick={(event) => {
                          send("home", { room: r });
                        }}
                      >
                        {t("Сделать домашним", "Set home")}
                      </button>
                    ) : null}
                    {admin.value ? (
                      <button
                        onclick={() => {
                          renaming.value = String(r);
                          newRoom.value = n;
                        }}
                      >
                        {t("Переименовать", "Rename")}
                      </button>
                    ) : null}
                  </div>
                  {peers.value
                    .filter((x) => x.room === r)
                    .map((p) => (
                      <>
                        <button
                          class="person"
                          id={"person-" + p.id}
                          disabled={self.id === p.id}
                          onclick={() => {
                            p.presence === "online" && p.availability === "available" && !p.quiet
                              ? social(p.id, "👋")
                              : (selected.value = selected.value === p.id ? "" : p.id);
                          }}
                        >
                          <span class={classes("avatar", { present: p.presence === "online" })}>
                            {p.name.slice(0, 1).toUpperCase()}
                          </span>
                          {p.name} {p.mood}
                          <small>
                            {embedded.value && talking(p)
                              ? t("В эфире", "On air")
                              : presence.value[p.presence]}
                            {" · "}
                            {modes.value[p.availability]}
                          </small>
                        </button>
                        {selected.value === p.id ? (
                          <div class="row wrap">
                            <button
                              onclick={() => {
                                social(p.id, "knock");
                              }}
                            >
                              {t("Тук-тук", "Knock")}
                            </button>
                            {["👋", "🙌", "🫂", "☕", "❤️", "👏", "🎉", "🛟", "😄", "✨", "🌙"].map((g) => (
                              <button
                                onclick={() => {
                                  social(p.id, g);
                                }}
                              >
                                {g}
                              </button>
                            ))}
                            <label>
                              {t("Громкость", "Volume")} {p.name}
                              <input
                                type="range"
                                min="0"
                                max="100"
                                value={levels.value[p.id] ?? 100}
                                oninput={(event) => {
                                  levels.value = {
                                    ...levels.value,
                                    [p.id]: Number((event.target as HTMLInputElement).value),
                                  };
                                }}
                              />
                            </label>
                            {self.role === "owner" ? (
                              <button
                                onclick={(event) => {
                                  send("role", { target: p.id });
                                }}
                              >
                                {p.role === "admin"
                                  ? t("Снять права", "Remove admin")
                                  : t("Назначить администратором", "Make admin")}
                              </button>
                            ) : null}
                          </div>
                        ) : null}
                      </>
                    ))}
                </details>
              ))}
              {admin.value || open.value ? (
                <details>
                  <summary>{t("Добавить или настроить избу", "Add or edit a cabin")}</summary>
                  <form
                    class="row wrap"
                    onsubmit={(event) => {
                      event.preventDefault();
                      roomSave();
                    }}
                  >
                    <input
                      required={true}
                      value={newRoom.value}
                      maxlength="50"
                      placeholder={t("Название избы", "Cabin name")}
                      oninput={(event) => {
                        newRoom.value = (event.currentTarget as HTMLInputElement).value.trim();
                      }}
                    />
                    <input
                      value={roomIcon.value}
                      maxlength="32"
                      placeholder={t("Эмодзи избы · Win + точка", "Cabin icon · Win + period")}
                      aria-label={t("Эмодзи избы", "Cabin icon")}
                      oninput={(event) => {
                        roomIcon.value = (event.currentTarget as HTMLInputElement).value.trim();
                      }}
                    />
                    {renaming.value ? (
                      <input
                        required={true}
                        value={newRoom.value}
                        maxlength="50"
                        placeholder={t("Название избы", "Cabin name")}
                        oninput={(event) => {
                          newRoom.value = (event.currentTarget as HTMLInputElement).value.trim();
                        }}
                      />
                    ) : null}
                    <button>
                      <Plus />
                      {renaming.value ? t("Сохранить", "Save") : t("Добавить", "Add")}
                    </button>
                    {renaming.value ? (
                      <button
                        type="button"
                        onclick={() => {
                          renaming.value = "";
                          newRoom.value = "";
                        }}
                      >
                        {t("Отмена", "Cancel")}
                      </button>
                    ) : null}
                  </form>
                </details>
              ) : null}
            </details>
            {admin.value ? (
              <details>
                <summary>{t("Управление офисом", "Office settings")}</summary>
                {!embedded.value ? (
                  <div class="row wrap">
                    <button
                      onclick={() => {
                        send("invite");
                      }}
                    >
                      <UserPlus />
                      {t("Пригласить на 24 ч", "Invite for 24 hours")}
                    </button>
                    <button
                      onclick={() => {
                        send("revoke");
                      }}
                    >
                      {t("Отозвать все ссылки", "Revoke all links")}
                    </button>
                  </div>
                ) : null}
                {invite.value && !embedded.value ? (
                  <input
                    class="option"
                    readonly={true}
                    value={invite.value}
                    onfocus={(event) => {
                      (event.target as HTMLInputElement).select();
                    }}
                  />
                ) : null}
                <label>
                  <input
                    type="checkbox"
                    checked={open.value}
                    onchange={() => {
                      send("policy");
                    }}
                  />
                  {t("Разрешить участникам создавать избы", "Allow members to create cabins")}
                </label>
              </details>
            ) : null}
            {statusOpen.value ? (
              <div
                class="statusBackdrop"
                onclick={(event) => {
                  if (event.target !== event.currentTarget) return;
                  statusOpen.value = false;
                }}
              >
                <section
                  class="statusDialog"
                  role="dialog"
                  aria-modal="true"
                  aria-label={t("Мой статус", "My status")}
                >
                  <div class="between">
                    <h2>{t("Мой статус", "My status")}</h2>
                    <button
                      onclick={() => {
                        statusOpen.value = false;
                      }}
                    >
                      {"×"}
                    </button>
                  </div>
                  <div class="row wrap">
                    <b>{presence.value[physical.value]}</b>
                    <small>{t("Определяется приложением", "Detected by the app")}</small>
                  </div>
                  <div class="moodTabs">
                    {moodGroups.value.map((g, i) => (
                      <button
                        class={classes({ selected: moodTab.value === i })}
                        onclick={() => {
                          moodTab.value = i;
                        }}
                      >
                        {
                          [
                            t("Частые", "Quick"),
                            t("Настроение", "Mood"),
                            t("Дела", "Work"),
                            t("Отдых", "Break"),
                            t("Общение", "Social"),
                          ][i]
                        }
                      </button>
                    ))}
                  </div>
                  <div class="moodPalette">
                    {moodGroups.value[moodTab.value].map((v) => (
                      <button
                        title={v}
                        onclick={() => {
                          draft.value = v;
                        }}
                      >
                        {v.split(" ")[0]}
                      </button>
                    ))}
                  </div>
                  <div class="row wrap">
                    <input
                      value={draft.value}
                      maxlength="80"
                      placeholder={t("Текст статуса", "Status text")}
                      oninput={(event) => {
                        draft.value = (event.currentTarget as HTMLInputElement).value;
                      }}
                    />
                    <button
                      onclick={() => {
                        saveMood();
                        statusOpen.value = false;
                      }}
                    >
                      {t("Сохранить", "Save")}
                    </button>
                    <button
                      onclick={() => {
                        draft.value = "";
                        saveMood();
                        statusOpen.value = false;
                      }}
                    >
                      {t("Очистить", "Clear")}
                    </button>
                  </div>
                  <h3>{t("Как со мной связаться", "Availability")}</h3>
                  <div class="moodTabs">
                    {Object.entries(modes.value).map(([k, n]) => (
                      <button
                        class={classes({ selected: availability.value === k })}
                        onclick={() => {
                          availability.value = k;
                        }}
                      >
                        {n}
                      </button>
                    ))}
                  </div>
                  <small>
                    {
                      {
                        available: t(
                          "Слышу свою избу и общий эфир.",
                          "I hear my cabin and village broadcasts.",
                        ),
                        focus: t(
                          "Слышу только свою избу.",
                          "I hear only my cabin.",
                        ),
                        meeting: t(
                          "Рация выключена. Таймер на паузе до смены статуса.",
                          "Radio off. Timer paused until you change status.",
                        ),
                        dnd: t(
                          "Рация выключена. Если включён «Тук-тук», меня можно тихо позвать.",
                          "Radio off. With Knock enabled, colleagues can nudge me silently.",
                        ),
                        off: t("Входящий эфир выключен.", "Incoming audio is off."),
                      }[current.value]
                    }{" "}
                    {t("Все реакции для меня видны на мини-виджете.", "All reactions sent to me appear on the mini widget.")}
                  </small>
                </section>
              </div>
            ) : null}
            <label>
              <input
                type="checkbox"
                checked={auto.value === identity(account.value)}
                onchange={() => {
                  bookmark();
                }}
              />
              {t("Входить при запуске", "Join on startup")}
            </label>
            <label>
              <input
                type="checkbox"
                checked={quiet.value}
                oninput={(event) => {
                  quiet.value = (event.currentTarget as HTMLInputElement).checked;
                }}
              />
              {t("Отключить жесты и приглашения", "Mute gestures and invites")}
            </label>
            {!quiet.value ? (
              <details>
                <summary>{t("Какие уведомления показывать", "Notification preferences")}</summary>
                {Object.entries({
                  visit: t("Приветствия и прощания", "Greetings and farewells"),
                  knock: t("Тук-тук и ответы", "Knocks and replies"),
                  coffee: t("Приглашения на кофе", "Coffee invites"),
                  gesture: t("Жесты и реакции", "Gestures and reactions"),
                }).map(([k, n]) => (
                  <label>
                    <input
                      type="checkbox"
                      checked={notifications.value[k]}
                      oninput={(event) => {
                        notifications.value = {
                          ...notifications.value,
                          [k]: (event.currentTarget as HTMLInputElement).checked,
                        };
                      }}
                    />
                    {n}
                  </label>
                ))}
              </details>
            ) : null}
            <label>
              <input
                type="checkbox"
                checked={hall.value}
                oninput={(event) => {
                  hall.value = (event.currentTarget as HTMLInputElement).checked;
                }}
              />
              {t("Слушать коридор при подключении звука", "Listen to village broadcasts when joining audio")}
            </label>
          </>
        ) : null}
        <>
          {invitation ? (
            <div class="flash">
              <b>
                {invitation.name}
                {" · "}
                {messages.value[invitation.kind] || invitation.kind}
              </b>
              {invitation.kind === "knock" ? (
                <div class="row wrap">
                  {["yes", "later", "busy"].map((k) => (
                    <button
                      onclick={() => {
                        social(invitation.from, k);
                      }}
                    >
                      {messages.value[k]}
                    </button>
                  ))}
                </div>
              ) : null}
              {invitation.kind === "coffee" ? (
                <button
                  onclick={() => {
                    act("start", 1);
                    incoming.value = undefined;
                  }}
                >
                  {t("Присоединиться · перерыв", "Join the break")}
                </button>
              ) : null}
              <button
                onclick={() => {
                  incoming.value = undefined;
                }}
              >
                {t("Закрыть", "Close")}
              </button>
            </div>
          ) : null}
        </>
      </div>
    </>
  );
}
