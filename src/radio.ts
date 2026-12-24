import { path, voiceFault, micFault, resetVoicePath } from "./voiceDiagnostics";
import { HomeAudio } from "./homeAudio";
import { signal, watch } from "./signals";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { call, error, state, t } from "./state";
import type { Room } from "livekit-client";
type Scope = "room" | "hall" | "private";
const macRadio = /Macintosh/.test(navigator.userAgent);
function micDenied() {
  return t(
    "Разреши Бипово доступ в Системных настройках → Конфиденциальность и безопасность → Микрофон.",
    "Allow Bipovo in System Settings → Privacy & Security → Microphone.",
  );
}
export const voice = signal(false),
  transmitting = signal(""),
  speaker = signal(""),
  connected = signal<string[]>([]),
  volume = signal(80),
  mic = signal(""),
  sink = signal(localStorage.getItem("bipovo.output")||""),
  devices = signal<MediaDeviceInfo[]>([]),
  privateName = signal("");
function savedShortcut(): string {
  try {
    const saved = JSON.parse(localStorage.getItem("keys") || "[]");
    if (Array.isArray(saved) && typeof saved[0] === "string" && saved[0]) return saved[0];
  } catch {}
  return "Ctrl+Shift+Space";
}
export const roomShortcut = signal(savedShortcut());
export const levels = signal<Record<string, number>>({});
export const waveLevels = signal<Record<string, number>>({});
export const microphoneLevel = signal(0);
export const radioSample = signal<{id:string;value:number}>();
const meterTimes = new Map<string, number>();
function meter(id: string, value: number) {
  if (value === 0) meterTimes.delete(id);
  const now = performance.now();
  if (value !== 0 && now - (meterTimes.get(id) ?? 0) < 55) return;
  if (value !== 0) meterTimes.set(id, now);
  radioSample.value = {id,value};
  if (id === "__microphone") microphoneLevel.value = value;
  else waveLevels.value = { ...waveLevels.value, [id]: value };
}
function level(id: string) {
  return (volume.value * (levels.value[id] ?? Math.max(0,Math.min(200,Number(localStorage.getItem("bipovo.voice."+id)??100))))) / 10000;
}
const rooms = new Map<Scope, Room>(),
  audios = new Map<HTMLMediaElement, string>();
const names = {
  get room() {
    return t("Домик", "Room");
  },
  get hall() {
    return t("Коридор", "Hallway");
  },
  get private() {
    return t("Лично", "Private");
  },
};
let home: HomeAudio | undefined;
export const audioContextState = () => home?.state;
let forward: ((scope: string, data: string, repair?: string) => void) | undefined;
export const speaking = signal<string[]>([]);
const talkers = new Map<string, string>();
function setActive(id: string, on: boolean) {
  if (!on) talkers.delete(id);
  speaking.value = [...talkers.keys()];
  speaker.value = [...talkers.values()].join(", ");
}
export function receive(
  id: string,
  name: string,
  scope: "room" | "hall",
  data: string,
  repair?: string,
) {
  if (!home || !connected.value.includes(scope)) return;
  talkers.set(id, names[scope] + " · " + name);
  try {
    home.receive(id, data, repair);
  } catch {
    voiceFault("voiceDecode");
    talkers.delete(id);
  }
}
export function resetHome(hall: boolean) {
  resetVoicePath();
  stop();
  home?.reset();
  if (home) connected.value = hall ? ["room", "hall"] : ["room"];
}
export async function activateHome(
  hall: boolean,
  send: (scope: string, data: string, repair?: string) => void,
) {
  if (
    !window.AudioEncoder ||
    !window.AudioDecoder ||
    !navigator.mediaDevices?.getUserMedia
  ) {
    voiceFault("voiceApi");
    throw Error(macRadio
      ? t("Для рации нужен доступ к аудио в WebKit. Проверь обновления macOS.", "Voice requires WebKit audio support. Check for macOS updates.")
      : t("Для рации обнови WebView2", "Update WebView2 for voice"));
  }
  const instance = new HomeAudio(level, setActive, meter, () => {
    if (home === instance) {
      closeRadio();
      error.value = t("Не удалось запустить звук", "Audio unavailable");
    }
  });
  home = instance;
  forward = send;
  resetHome(hall);
  void instance.resume().catch(() => { if (home === instance) voiceFault("voiceResume"); });
  if (sink.value)
    void instance.output(sink.value).catch(() => {
      voiceFault("voiceSink");
      error.value = t("Устройство вывода недоступно", "Output device unavailable");
    });
  await shortcuts();
}
let generation = 0,
  held = "",
  track: MediaStreamTrack | undefined,
  stopRenewal: (() => void) | undefined;
export function stop() {
  generation++;
  home?.stop();
  meter("__microphone", 0);
  stopRenewal?.();
  stopRenewal = undefined;
  held = "";
  transmitting.value = "";
  const old = track;
  track = undefined;
  if (old) {
    old.enabled = false;
    old.stop();
    for (const r of rooms.values()) {
      if (r.localParticipant.audioTrackPublications.size)
        void r.localParticipant.unpublishTrack(old).catch(() => {});
    }
  }
}
export function release(source: string) {
  if (source === held) stop();
}
export function closeRadio() {
  voice.value = false;
  stop();
  home?.close();
  home = undefined;
  forward = undefined;
  talkers.clear();
  waveLevels.value = {};
  meterTimes.clear();
  speaking.value = [];
  privateName.value = "";
  speaker.value = "";
  for (const room of rooms.values()) void room.disconnect();
  rooms.clear();
  connected.value = [];
  for (const el of audios.keys()) {
    el.pause();
    el.srcObject = null;
    el.remove();
  }
  audios.clear();
  void invoke("shortcuts", { keys: [] }).catch(() => {});
}
export async function activate() {
  const ticket = generation;
  if (
    !window.RTCPeerConnection ||
    !navigator.mediaDevices?.getUserMedia ||
    !isSecureContext
  )
    throw Error(t("WebRTC недоступен в этом WebView", "WebRTC is unavailable in this WebView"));
  const { isBrowserSupported } = await import("livekit-client");
  if (ticket !== generation) return;
  if (!isBrowserSupported())
    throw Error(t("LiveKit не поддерживает этот WebView", "LiveKit does not support this WebView"));
  await shortcuts();
}
async function shortcuts() {
  voice.value = true;
  try {
    await invoke("shortcuts", { keys: [roomShortcut.value] });
    localStorage.setItem("keys", JSON.stringify([roomShortcut.value]));
  } catch (x) {
    voiceFault("voiceShortcut");
    error.value = t("Клавиши не назначены. ", "Could not assign shortcuts. ") + x;
  }
  if (!voice.value) await invoke("shortcuts", { keys: [] });
}
export async function refreshDevices() {
  try {
    devices.value = await navigator.mediaDevices.enumerateDevices();
  } catch {
    voiceFault("voiceDevices");
    error.value = t("Устройства недоступны", "Devices unavailable");
  }
}
watch(
  [volume, levels],
  () => {
    home?.adjust();
    for (const [a, id] of audios) a.volume = Math.min(1,level(id));
  },

);
watch(sink, async () => {
  try {
    await home?.output(sink.value);
    for (const a of audios.keys()) await a.setSinkId(sink.value);
  } catch {
    voiceFault("voiceSink");
    error.value = t("Устройство вывода недоступно", "Output device unavailable");
  }
});
export async function connectRadio(
  scope: Scope,
  grant: { url: string; token: string },
) {
  const { Room, RoomEvent } = await import("livekit-client");
  if (!voice.value || rooms.has(scope)) return;
  if (!grant.url.startsWith("wss://") && grant.url !== "ws://127.0.0.1:7880") {
    closeRadio();
    error.value = t("Небезопасный адрес аудиосервера", "Unsafe audio server address");
    return;
  }
  const r = new Room();
  rooms.set(scope, r);
  r.on(RoomEvent.TrackSubscribed, (tr, _, p) => {
    if (tr.kind !== "audio" || rooms.get(scope) !== r) return;
    const a = tr.attach();
    a.volume = Math.min(1,level(p.identity));
    audios.set(a, p.identity);
    if (sink.value && a.setSinkId) void a.setSinkId(sink.value).catch(() => voiceFault("voiceSink"));
    a.play().catch(
      () => { voiceFault("voicePlay"); error.value = t("Нажми «Включить звук» для воспроизведения", "Press Enable audio to play sound"); },
    );
  })
    .on(RoomEvent.TrackUnsubscribed, (tr) => {
      for (const a of tr.detach()) {
        audios.delete(a);
        a.remove();
      }
    })
    .on(RoomEvent.ActiveSpeakersChanged, (people) => {
      if (rooms.get(scope) === r)
        speaker.value = people.length
          ? names[scope] + " · " + people.map((p) => p.name).join(", ")
          : "";
    });
  const lost = () => {
    if (voice.value && rooms.get(scope) === r) {
      voiceFault("voiceLink");
      closeRadio();
      error.value = t("Связь с аудиоканалом прервана", "Audio channel disconnected");
    }
  };
  r.on(RoomEvent.Disconnected, lost).on(RoomEvent.Reconnecting, lost);
  try {
    await r.connect(grant.url, grant.token);
    if (rooms.get(scope) !== r) {
      await r.disconnect();
      return;
    }
    connected.value=[...connected.value,scope];
  } catch {
    lost();
  }
}
export async function resumeAudio() {
  await home?.resume();
  for (const r of rooms.values()) await r.startAudio();
}
window.micTestInput = () => mic.value;
window.micTestBusy = () => !!held;
window.micTestFailure = reason => voiceFault(micFault(reason));
export async function press(scope: Scope, source: string) {
  if (window.airRecording?.() || window.micTestActive?.()) return;
  if (privateName.value && scope === "room") scope = "private";
  const r = rooms.get(scope);
  if (held || !voice.value || (!home && !r) || !connected.value.includes(scope))
    return;
  const g = ++generation;
  path.mic = path.encoded = path.sent = false;
  held = source;
  transmitting.value = names[scope] + t(" · подключение", " · connecting");
  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      video: false,
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        deviceId: mic.value ? { exact: mic.value } : undefined,
      },
    });
    const audio = stream.getAudioTracks()[0];
    if (g !== generation || !voice.value || rooms.get(scope) !== r) {
      stream.getTracks().forEach((x) => x.stop());
      return;
    }
    if (!audio || audio.readyState !== "live" || audio.muted) {
      stream.getTracks().forEach(x => x.stop());
      throw new Error("Microphone unavailable");
    }
    track = audio;
    path.mic = true;
    audio.onended = audio.onmute = () => {
      if (g === generation) { voiceFault("micLost"); release(source); }
    };
    transmitting.value =
      names[scope] + t(" · микрофон включён", " · microphone on");
    // Renew the native watchdog only while this press is still live.
    let nextPulse = performance.now() + 4000;
    const renew = () => {
      const now = performance.now();
      if (now < nextPulse || g !== generation || held !== source) return;
      if (audio.readyState !== "live" || !audio.enabled || audio.muted) return stop();
      nextPulse = now + 4000;
      void call("signal", "🔴 " + transmitting.value);
    };
    if (home) {
      await home.start(
        stream,
        (data, repair) => {
          renew();
          if (g === generation) forward?.(scope, data, repair);
        },
        () => g === generation && voice.value,
        "__microphone",
      );
      return;
    }
    if (!r) {
      stop();
      return;
    }
    await r.localParticipant.publishTrack(audio, {
      source: (await import("livekit-client")).Track.Source.Microphone,
    });
    if (g !== generation) {
      audio.stop();
      await r.localParticipant.unpublishTrack(audio);
    } else {
      // LiveKit owns the frames. Use the existing Rust tick while published.
      stopRenewal = watch(state, renew);
    }
  } catch (reason) {
    if (g === generation) {
      stop();
      voiceFault(path.mic ? (home ? "voiceEncode" : "voiceLink") : micFault(reason));
      error.value = macRadio && reason instanceof DOMException && reason.name === "NotAllowedError"
        ? micDenied() :
        t("Не удалось включить микрофон. Проверь разрешения и устройство.", "Could not enable microphone. Check permissions and your device.");
    }
  }
}
window.addEventListener("blur", stop);
window.addEventListener("pagehide", closeRadio);
window.addEventListener("offline", closeRadio);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) stop();
});
window.addEventListener("pointerup", () => release("pointer"));
window.addEventListener("pointercancel", stop);
export function bindKeys() {
  watch(
    [transmitting, speaker],
    () =>
      void call(
        "signal",
        transmitting.value ? "🔴 " + transmitting.value : speaker.value,
      ),
    { flush: "sync" },
  );
  void listen("mute", stop);
  void listen("mute-all", () => {
    if (home) window.dispatchEvent(new Event("efir:mute-home"));
    else closeRadio();
  });
  return listen<boolean>("ptt", ({ payload: down }) => {
    if (!down) release("roomShortcut");
    else if (!privateName.value) void press("room", "roomShortcut");
  });
}
