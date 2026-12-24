// No payloads, exception text, hardware names, room or participant identifiers.
const reasons = {
  voiceApi: ["Нет доступа к аудио API или кодеку Opus", "Audio APIs or Opus unavailable"],
  voiceInit: ["Не удалось запустить голосовую связь", "Voice startup failed"],
  voiceWorklet: ["Не загрузился модуль обработки микрофона", "Microphone processor failed to load"],
  voiceResume: ["Не запустилось воспроизведение звука", "Audio context could not resume"],
  voiceSuspended: ["Приём есть, но воспроизведение приостановлено", "Incoming audio while playback suspended"],
  voiceDevices: ["Не удалось получить список аудиоустройств", "Audio device enumeration failed"],
  voiceSink: ["Недоступно выбранное устройство вывода", "Selected audio output unavailable"],
  voicePlay: ["Воспроизведение заблокировано или прервано", "Playback blocked or interrupted"],
  voiceLink: ["Аудиоканал не подключился или отключился", "Audio channel unavailable or disconnected"],
  voiceShortcut: ["Не назначена клавиша рации", "Voice shortcut unavailable"],
  micDenied: ["Доступ к микрофону запрещён", "Microphone access denied"],
  micMissing: ["Микрофон не найден", "Microphone not found"],
  micDevice: ["Не удалось открыть микрофон", "Microphone could not be opened"],
  micSelection: ["Выбранный микрофон или его настройки недоступны", "Selected microphone or settings unavailable"],
  micLost: ["Поток микрофона прерван или отключён", "Microphone stream interrupted or muted"],
  voiceEncode: ["Сбой кодирования голоса", "Voice encoding failed"],
  voiceSend: ["Сбой передачи в сетевой модуль", "Voice handoff to network failed"],
  voicePacket: ["Неверный формат входящего звука", "Invalid incoming audio packet"],
  voiceDecode: ["Не удалось декодировать входящий звук", "Incoming voice decoding failed"],
  voiceQueue: ["Переполнение очереди аудио", "Audio queue overflow"],
} as const;
type Fault = keyof typeof reasons;
declare global {
  interface Window {
    bipFault?: (code: string) => void;
    voiceFaultLabels?: Record<string, string>;
    voiceReport?: () => Record<string, string | boolean>;
    voiceReady?: () => void;
  }
}
const pending = new Set<Fault>();
const last = new Map<Fault, number>();
export function voiceFault(code: Fault) {
  if (!window.bipFault) { pending.add(code); return; }
  // Avoid reading localStorage on every frame during a persistent fault.
  const now = performance.now();
  if (now - (last.get(code) ?? -Infinity) < 60000) return;
  last.set(code, now);
  window.bipFault(code);
}
export function micFault(reason: unknown): Fault {
  switch ((reason as { name?: unknown } | null)?.name) {
    case "SecurityError":
    case "NotAllowedError": return "micDenied";
    case "NotFoundError": return "micMissing";
    case "OverconstrainedError": return "micSelection";
    default: return "micDevice";
  }
}
// In-memory checkpoints, not a timeline. Reset for each new channel.
export const path = {
  mic: false, encoded: false, sent: false, received: false,
  decoded: false, played: false, zeroGain: false,
};
export function resetVoicePath() {
  path.mic = path.encoded = path.sent = path.received = false;
  path.decoded = path.played = path.zeroGain = false;
}
type Status = {
  connected: boolean; enabled: boolean; allowed: boolean; muted: boolean;
  customMic: boolean; customSink: boolean; zeroVolume: boolean;
  context?: string; local: boolean;
};
export function installVoiceLabels(en: boolean) {
  window.voiceFaultLabels = Object.fromEntries(Object.entries(reasons).map(([k,v])=>[k,v[en?1:0]]));
}
export function installVoiceReport(get: () => Status) {
  window.voiceReady = () => {
    last.clear();
    for (const code of pending) voiceFault(code);
    pending.clear();
  };
  window.voiceReport = () => {
    const s = get();
    const os = /Windows/.test(navigator.userAgent) ? "Windows" :
      /Macintosh/.test(navigator.userAgent) ? "macOS" : /Linux/.test(navigator.userAgent) ? "Linux" : "Other";
    const report: Record<string, string | boolean> = {
      os, online: !!s.connected, allowed: !!s.allowed, enabled: !!s.enabled, muted: !!s.muted,
      customMic: !!s.customMic, customOutput: !!s.customSink, volumeZero: !!s.zeroVolume,
    };
    if (s.local) {
      report.audioContext = ["running","suspended","closed","interrupted"].find(v => v === s.context) ?? "none";
      Object.assign(report, {
        mic: path.mic, encoded: path.encoded, handoff: path.sent, received: path.received,
        decoded: path.decoded, played: path.played, lastGainZero: path.zeroGain,
      });
    }
    return report;
  };
}
