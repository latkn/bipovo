import { lang } from "./locale";
import { installVoiceLabels } from "./voiceDiagnostics";

declare global {
  interface Window {
    efirUpdate?: (model: unknown) => void;
    efirNotify?: (op: string, value: unknown) => void;
    efirRest?: (engine: unknown) => void;
    airRecording?: () => boolean;
    showVoiceGap?: (id: string) => void;
    micTestActive?: () => boolean;
    micTestInput?: () => string;
    localVoiceAvailable?: () => boolean;
    micTestBusy?: () => boolean;
    micTestFailure?: (reason: unknown) => void;
  }
}
type Mode = "office" | "widget" | "rest";
let cancelled = false;
export function cancelRestScene() {
  cancelled = true;
  document.querySelector<HTMLDialogElement>("#popup")?.close();
  document.querySelectorAll("link[data-scene]").forEach((node) => node.remove());
  delete document.documentElement.dataset.studio;
  document.body.classList.remove("nativeRest");
  document.body.style.visibility = "visible";
  document.querySelectorAll("[data-scene-root]").forEach((node) => node.remove());
}
let loading: Promise<void> | undefined;
export function loadStudio(mode: Mode) {
  return (loading ??= install(mode));
}

async function install(mode: Mode) {
  // Widget and break windows share the same local diagnostic journal.
  installVoiceLabels(lang === "en");
  const base = lang === "en" ? "/studio/en/" : "/studio/";
  const response = await fetch(base + "index.html" + (mode === "office" ? "" : "?" + mode));
  if (!response.ok) throw new Error("Studio: " + response.status);
  const page = new DOMParser().parseFromString(await response.text(), "text/html");
  const scripts = Array.from(page.scripts, (script) => script.getAttribute("src") || "");
  if (!page.querySelector("main") || !scripts.length || scripts.some((s) => !/^[a-z0-9-]+\.js$/.test(s)))
    throw new Error("Invalid studio assets");
  if (cancelled) return;
  page.querySelectorAll("script").forEach((script) => script.remove());
  const stylesheet = document.createElement("link");
  stylesheet.rel = "stylesheet";
  stylesheet.href = base + "scene.css";
  stylesheet.dataset.scene = mode;
  await new Promise<void>((resolve, reject) => {
    stylesheet.onload = () => resolve();
    stylesheet.onerror = () => reject(new Error("Studio: " + stylesheet.href));
    document.head.append(stylesheet);
  });
  if (cancelled) return;
  document.documentElement.dataset.studio = mode;
  for (const node of page.body.children) node.setAttribute("data-scene-root", mode);
  document.body.prepend(...page.body.childNodes);
  if (mode === "office") scripts.push("cabin-pixi.js");
  // The local studio scripts share a classic script scope and must execute in order.
  await Promise.all(
    scripts.map(
      (src) =>
        new Promise<void>((resolve, reject) => {
          const script = document.createElement("script");
          script.async = false;
          const renderer = src === "cabin-pixi.js";
          script.src = (renderer ? "/studio/" : base) + src;
          script.onload = () => resolve();
          script.onerror = () => {
            if (!renderer) return reject(new Error("Studio: " + src));
            console.warn("PixiJS unavailable, using DOM objects");
            resolve();
          };
          document.head.append(script);
        }),
    ),
  );
}
