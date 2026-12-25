import { signal, derived } from "./signals";
import { invoke } from "@tauri-apps/api/core";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { listen } from "@tauri-apps/api/event";
export const win = getCurrentWindow(),
  label = win.label;
export type Config = {
  choose_breaks?: boolean;
  every: number[];
  duration: number[];
  enabled: boolean[];
  mode: string;
  theme: string;
  palette: string;
  stats: boolean;
  schedule: boolean;
  start: number;
  end: number;
  idle: number;
  idle_reset: number;
  warn: number;
  lang: string;
  tips: boolean;
};
export type Day = {
  active: number;
  rest: number;
  done: number;
  skipped: number;
  longest: number;
};
export type State = {
  overrun?: number | null;
  breakIn?: number;
  rhythm?: {joined:string|null; pending:string|null};
  day: Day;
  cfg: Config;
  used: number[];
  current: number | null;
  left: number;
  pause: number;
  meeting: boolean;
  reason: string;
  away: boolean;
  outside: boolean;
  unsupported: boolean;
  focus: boolean;
};
type Data = { breakIn?: number; e: State; error: boolean };
export const state = signal<State>(),
  error = signal(""),
  page = signal<string>(
    (window as Window & { __EFIR_PAGE__?: string }).__EFIR_PAGE__ === "settings" ? "settings" : "office",
  ),
  visible = signal(!document.hidden);
document.addEventListener(
  "visibilitychange",
  () => (visible.value = !document.hidden),
);
export const cfg = derived(() => state.value!.cfg);
export { t } from "./locale";
import { t, lang } from "./locale";
export const en = derived(() => lang === "en");
export const names = derived(() =>
  en.value
    ? ["Microbreak", "Regular break", "Long break"]
    : ["Микроперерыв", "Основной перерыв", "Длительный перерыв"],
);
export const remaining = (i: number) =>
  Math.max(0, cfg.value.every[i] - state.value!.used[i]);
export const next = derived(
  () =>
    [0, 1, 2]
      .filter((i) => cfg.value.enabled[i])
      .sort(
        (a, b) =>
          remaining(a) - remaining(b) ||
          cfg.value.duration[b] - cfg.value.duration[a],
      )[0] ?? -1,
);
export const upcoming = derived(
  () =>
    [0, 1, 2]
      .filter(
        (i) =>
          cfg.value.enabled[i] && remaining(i) <= remaining(next.value) + 60,
      )
      .sort(
        (a, b) =>
          cfg.value.duration[b] - cfg.value.duration[a] ||
          remaining(a) - remaining(b),
      )[0] ?? -1,
);
export function clock(n: number) {
  return [Math.floor(n / 3600), Math.floor(n / 60) % 60, n % 60]
    .slice(n < 3600 ? 1 : 0)
    .map((x) => String(x).padStart(2, "0"))
    .join(":");
}
export function span(n: number) {
  return [
    n >= 3600 ? Math.floor(n / 3600) + t(" ч", " h") : "",
    n % 3600 >= 60 ? Math.floor((n % 3600) / 60) + t(" мин", " min") : "",
    n < 60 ? n + t(" с", " s") : "",
  ]
    .filter(Boolean)
    .join(" ");
}
export const call = <T = unknown>(op: string, value?: unknown) =>
  invoke<T>("control", { op, value });
function update(d: Data) {
  state.value = { ...d.e, breakIn: d.breakIn };
  document.documentElement.dataset.theme = d.e.cfg.theme;
  document.documentElement.dataset.palette = d.e.cfg.palette || "jade";
  if (d.error) error.value = "Не удалось сохранить данные на диске";
}
export async function act(op: string, value?: unknown) {
  try {
    update(await call<Data>(op, value));
    return true;
  } catch (x) {
    error.value = String(x);
    return false;
  }
}
export async function init() {
  await listen<Data>("tick", ({ payload }) => {
    update(payload);
  });
  await listen<string>("page", ({ payload }) => {
    page.value = payload === "day" ? "office" : payload;
    act("get");
  });
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) act("get");
  });
  await act("get");
}
