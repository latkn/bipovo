import { loadStudio, cancelRestScene } from "./studio";
import { dom, group, type Child } from "./dom";
import "./App.css";

import { derived, signal, watch } from "./signals";
import { X, ArrowUpRight, VolumeX, Volume2 } from "./icons";
import { release } from "./radio";
import { listen } from "@tauri-apps/api/event";
import { invoke } from "@tauri-apps/api/core";
import {
  state as s,
  cfg,
  page,
  names,
  t,
  clock,
  remaining,
  next,
  upcoming,
  act,
  call,
  label,
  error,
  win,
} from "./state";
import UpdateNotice from "./UpdateNotice";
import Landscape from "./Landscape";
import Settings from "./Settings";
import Station from "./Station";
const miniWindow = label === "widget" && location.search === "?widget";
const restWindow = label.startsWith("rest-");
const restFallback = signal(false);
const studioRest = derived(
  () => restWindow && !restFallback.value && ["studio", "quiet", "paused"].includes(s.value?.cfg.mode || ""),
);
if (miniWindow) document.documentElement.classList.add("miniWindow");
function showFallback() {
  window.clearTimeout(fallbackTimer);
  cancelRestScene();
  restFallback.value = true;
}
let showingRest = false;
let fallbackTimer: number | undefined;
function syncRest() {
  if (!restWindow || s.value?.current == null) return;
  if (studioRest.value) {
    if (!showingRest && fallbackTimer === undefined) {
      fallbackTimer = window.setTimeout(showFallback, 4000);
    }
    if (!window.efirRest) return;
    try {
      window.efirRest(s.value);
      if (!document.querySelector("#popup[open] #restTime svg")?.getBoundingClientRect().width) return;
    } catch {
      showFallback();
      return;
    }
  } else if (!document.querySelector(".rest strong")?.getBoundingClientRect().width) return;
  if (showingRest) return;
  window.clearTimeout(fallbackTimer);
  showingRest = true;
  void invoke("rest_ready").catch(() => {
    showingRest = false;
  });
}
if (restWindow) watch([s, studioRest], () => queueMicrotask(syncRest));
if (restWindow)
  window.addEventListener("efir-studio", (event) => {
    const op = (event as CustomEvent).detail.op;
    if (studioRest.value && (op === "resume" || op === "hold-rest")) void act(op);
  });
function panelLoaded() {
  syncRest();
  if (!miniWindow) return;
  const box = document.getElementById("mini");
  if (!box) return;

  let dragId = 0;
  let offset = { x: 0, y: 0 };
  let moving = false;
  const windows = /Windows/.test(navigator.userAgent);
  function moveWidget() {
    if (!windows || moving || !box?.classList.contains("dragging")) return;
    moving = true;
    void call("widget-move", offset)
      .catch(() => {})
      .finally(() => {
        moving = false;
      });
  }
  new MutationObserver(() => {
    if (!box.classList.contains("dragging")) return;
    if (windows) moveWidget();
    else {
      box.dispatchEvent(new PointerEvent("pointercancel", { bubbles: true, pointerId: dragId }));
      void win.startDragging();
    }
  }).observe(box, { attributeFilter: ["class"] });
  box.addEventListener(
    "pointerdown",
    (e) => {
      dragId = e.pointerId;
      offset = { x: e.clientX, y: e.clientY };
    },
    true,
  );
  box.addEventListener("pointermove", (e) => {
    if (e.pointerId === dragId && e.buttons === 1) moveWidget();
  });
}

if (label === "main") {
  void listen<boolean>("scene-paused", ({payload}) => {
    document.documentElement.classList.toggle("scene-paused", payload);
  });
  void listen("widget-release", () => release("studio"));
  const syncWidget = () => void call("widget-sync").catch(() => {});
  window.addEventListener("efir-studio", (event) => {
    if ((event as CustomEvent).detail.op !== "ready") return;
    // Keep both a solo room and a connected room alive while minimized.
    void call("session", true);
    void call("widget-ready", localStorage.getItem("efir.widgetSize") || "normal");
  });
  document.addEventListener("visibilitychange", syncWidget);
  window.addEventListener("focus", syncWidget);
}
const status = derived(() =>
  s.value!.current !== null
    ? t("Перерыв", "On break")
    : s.value!.pause
      ? t("На паузе", "Paused")
      : s.value!.outside
        ? t("Вне расписания", "Off hours")
        : s.value!.away
          ? t("Отошёл", "Away")
          : t("За компьютером", "At computer"),
);
const counter = derived(() =>
  s.value!.current !== null
    ? clock(s.value!.left)
    : s.value!.pause
      ? clock(s.value!.pause)
      : s.value!.overrun != null
        ? "−" + clock(s.value!.overrun)
        : next.value < 0
          ? "—"
          : clock(remaining(next.value)),
);
const soundMuted = signal(true),
  radioPending = signal(false);
const officeStatus = signal("");
const widgetStatus = derived(() => officeStatus.value || status.value);
async function toggleRadio() {
  if (radioPending.value) return;
  radioPending.value = true;
  try {
    await call("toggle-radio");
  } catch (x) {
    error.value = String(x);
  } finally {
    radioPending.value = false;
  }
}
if (label === "widget" && !miniWindow) {
  void listen<boolean>("radio-state", ({ payload }) => {
    soundMuted.value = payload;
  });
  void listen<string>("office-status", ({ payload }) => {
    officeStatus.value = payload;
  });
  void call<string>("get-office-status")
    .then((status) => {
      officeStatus.value = status;
    })
    .catch(() => {});
  void call<boolean>("radio-state")
    .then((muted) => {
      soundMuted.value = muted;
    })
    .catch(() => {});
}
if (restWindow) {
  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && s.value?.current != null) act("escape");
  });
}
if (miniWindow || studioRest.value) {
  syncRest();
  void loadStudio(miniWindow ? "widget" : "rest")
    .then(panelLoaded)
    .catch((x) => {
      if (restWindow) showFallback();
      else error.value = String(x);
    });
} else if (restWindow) queueMicrotask(() => requestAnimationFrame(syncRest));

export default function App({ Office }: { Office: () => Child }) {
  return (
    <>
      {label === "main" ? <UpdateNotice /> : null}
      {error.value ? (
        <button
          class="error"
          onclick={() => {
            error.value = "";
          }}
        >
          {error.value}
          {" ×"}
        </button>
      ) : null}
      {s.value ? (
        <>
          {miniWindow || studioRest.value ? (
            <></>
          ) : label === "widget" ? (
            <div
              class="widget"
              onmousedown={(event) => {
                if (event.target !== event.currentTarget) return;
                win.startDragging();
              }}
            >
              <Station
                identity="widget"
                live={false}
                level={0}
                presence={s.value.current !== null ? "break" : s.value.away ? "away" : "online"}
                mode={s.value.focus ? "focus" : "available"}
              />
              <div
                class="widget-info"
                onmousedown={() => {
                  win.startDragging();
                }}
              >
                <b>{widgetStatus.value}</b>
                <strong>{counter.value}</strong>
              </div>
              <button
                class="widget-mute"
                disabled={radioPending.value}
                title={
                  soundMuted.value ? t("Включить звук", "Enable sound") : t("Выключить звук", "Mute sound")
                }
                onclick={() => {
                  toggleRadio();
                }}
              >
                {soundMuted.value ? <VolumeX /> : <Volume2 />}
              </button>
              <button
                onclick={() => {
                  call("open");
                }}
              >
                <ArrowUpRight />
              </button>
              <button
                onclick={() => {
                  call("widget");
                }}
              >
                <X />
              </button>
            </div>
          ) : label === "ping" ? (
            <div class="notice">
              <b>{t("Бипово", "Bipovo")}</b>
              <h2>{t("Коллега на связи", "A teammate is here")}</h2>
              <button
                onclick={() => {
                  call("office");
                }}
              >
                {t("Открыть офис", "Open office")}
              </button>
            </div>
          ) : label === "notice" ? (
            <div class="notice">
              <b>
                {t("Бипово", "Bipovo")}
                {" · "}
                {s.value.outside && s.value.current === null
                  ? t("Рабочий день окончен", "Workday over")
                  : names.value[s.value.current ?? upcoming.value]}
              </b>
              <h2>
                {s.value.outside && s.value.current === null
                  ? t("До завтра!", "See you tomorrow!")
                  : counter.value}
              </h2>
              {s.value.current !== null ? (
                <div class="row">
                  <button
                    onclick={() => {
                      act("later");
                    }}
                  >
                    {t("Отложить", "Later")}
                  </button>
                  <button
                    onclick={() => {
                      act("skip");
                    }}
                  >
                    {t("Пропустить", "Skip")}
                  </button>
                </div>
              ) : !s.value.outside ? (
                s.value.overrun != null ? (
                  <button onclick={() => act("start", upcoming.value)}>
                    {t("Начать перерыв", "Start break")}
                  </button>
                ) : <small>{t("Скоро перерыв. Заверши текущее дело.", "Break soon. Wrap up your task.")}</small>
              ) : null}
            </div>
          ) : label.startsWith("rest-") ? (
            <div class="rest">
              <Landscape />
              {s.value.current !== null ? (
                <div>
                  <h2>{names.value[s.value.current]}</h2>
                  <strong>{counter.value}</strong>
                  {cfg.value.tips ? (
                    <p>
                      {
                        [
                          t("Посмотри вдаль", "Look into the distance"),
                          t("Выдохни. Ты не сервер.", "Breathe. You’re not a server."),
                          t("Самое время прогуляться", "Time for a walk"),
                        ][s.value.current]
                      }
                    </p>
                  ) : null}
                  {cfg.value.mode !== "strict" ? (
                    <div class="row">
                      <button
                        onclick={() => {
                          act("later");
                        }}
                      >
                        {t("Отложить", "Later")}
                      </button>
                      <button
                        onclick={() => {
                          act("skip");
                        }}
                      >
                        {t("Пропустить", "Skip")}
                      </button>
                    </div>
                  ) : (
                    <button
                      onclick={() => {
                        act("escape");
                      }}
                    >
                      {t("Аварийный выход", "Emergency exit")}
                      {" · Esc "}
                    </button>
                  )}
                </div>
              ) : null}
            </div>
          ) : (
            <div class="shell villageActive">
              <div class="shellContent">
                <Office />
                {page.value === "settings" ? <Settings /> : null}
              </div>
            </div>
          )}
        </>
      ) : null}
    </>
  );
}
