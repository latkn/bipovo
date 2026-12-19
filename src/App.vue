<script setup lang="ts">
import { computed, ref, onMounted, watch } from "vue";
import {
  Sun,
  Building2,
  ChartNoAxesColumn,
  Settings2,
  Pause,
  Play,
  Coffee,
  Leaf,
  Trees,
  Focus,
  PanelsTopLeft,
  ChevronRight,
  X,
  Power,
  ArrowUpRight,
  Timer,
  CalendarClock,
  PanelLeftClose,
  PanelLeftOpen,
  VolumeX,
  Volume2,
} from "lucide-vue-next";
import { release } from "./radio";
import { listen } from "@tauri-apps/api/event";
import {
  state as s,
  cfg,
  page,
  names,
  en,
  t,
  clock,
  span,
  remaining,
  next,
  upcoming,
  act,
  init,
  call,
  label,
  error,
  win,
} from "./state";
import UpdateNotice from './UpdateNotice.vue';
import Landscape from "./Landscape.vue";
import Settings from "./Settings.vue";
import Stats from "./Stats.vue";
import Office from "./Office.vue";
import Station from "./Station.vue";
const miniWindow = label==="widget" && location.search==="?widget";
const studioRest = computed(()=>label.startsWith("rest-") && ["studio","quiet","paused"].includes(s.value?.cfg.mode||""));
const panel=ref<HTMLIFrameElement>();
if(miniWindow)document.documentElement.classList.add("miniWindow");
function syncRest(){
  if(!studioRest.value||s.value?.current==null)return;
  const target=panel.value?.contentWindow as (Window & {efirRest?:(engine:unknown)=>void}) | null;
  target?.efirRest?.(s.value);
}
watch(s,syncRest);
if(label.startsWith("rest-"))window.addEventListener("efir-studio",event=>{
  const op=(event as CustomEvent).detail.op;
  if(studioRest.value && (op==="resume" || op==="hold-rest"))void act(op);
});
function panelLoaded(){
  syncRest();
  if(!miniWindow)return;
  const box=panel.value?.contentDocument?.getElementById("mini");
  if(!box)return;

  let dragId=0;
  let offset={x:0,y:0};
  let moving=false;
  const windows=/Windows/.test(navigator.userAgent);
  function moveWidget(){
    if(!windows || moving || !box?.classList.contains("dragging"))return;
    moving=true;
    void call("widget-move",offset)
      .catch(()=>{})
      .finally(()=>{moving=false;});
  }
  new MutationObserver(()=>{
    if(!box.classList.contains("dragging"))return;
    if(windows)moveWidget();
    else {
      box.dispatchEvent(new PointerEvent("pointercancel",{bubbles:true,pointerId:dragId}));
      void win.startDragging();
    }
  }).observe(box,{attributeFilter:["class"]});
  box.addEventListener("pointerdown",e=>{
    dragId=e.pointerId;
    offset={x:e.clientX,y:e.clientY};
  },true);
  box.addEventListener("pointermove",e=>{
    if(e.pointerId===dragId && e.buttons===1)moveWidget();
  });
}

if(label==="main"){
  void listen("widget-release",()=>release("studio"));
  const syncWidget=()=>void call("widget-sync").catch(()=>{});
  window.addEventListener("efir-studio",event=>{
    if((event as CustomEvent).detail.op!=="ready")return;
    // Keep both a solo room and a connected room alive while minimized.
    void call("session",true);
    void call("widget-ready",localStorage.getItem("efir.widgetSize")||"normal");
  });
  document.addEventListener("visibilitychange",syncWidget);
  window.addEventListener("focus",syncWidget);
}
const compact = ref(innerWidth < 600);
window.addEventListener("resize", () => (compact.value = innerWidth < 600));
const dialog = ref<HTMLDialogElement>(),
  choice = ref(""),
  idx = ref(0);
const nav = computed(() => [
  { id: "day", icon: Sun, title: t("Мой день", "My day") },
  { id: "office", icon: Building2, title: t("Офис", "Office") },
  {
    id: "stats",
    icon: ChartNoAxesColumn,
    title: t("Статистика", "Statistics"),
  },
  { id: "settings", icon: Settings2, title: t("Настройки", "Settings") },
]);
const title = computed(() => nav.value.find((x) => x.id === page.value)?.title);
const icons = [Leaf, Coffee, Trees];
const status = computed(() =>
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
const counter = computed(() =>
  s.value!.current !== null
    ? clock(s.value!.left)
    : s.value!.pause
      ? clock(s.value!.pause)
      : next.value < 0
        ? "—"
        : clock(remaining(next.value)),
);
function choose(type: string, i = 0) {
  choice.value = type;
  idx.value = i;
  dialog.value?.showModal();
}
function run(op: string, value?: unknown) {
  dialog.value?.close();
  act(op, value);
}
const reasons = computed(() => [
  t("Пауза", "Pause"),
  t("Встреча", "Meeting"),
  t("Презентация", "Presentation"),
]);
const reason = ref(0);
const soundMuted = ref(true), radioPending = ref(false);
const officeStatus = ref("");
const widgetStatus = computed(() => officeStatus.value || status.value);
async function toggleRadio() {
  if (radioPending.value) return;
  radioPending.value = true;
  try { await call("toggle-radio"); } catch (x) { error.value = String(x); }
  finally { radioPending.value = false; }
}
watch(page, () => {
  dialog.value?.close();
  document.querySelector("main")?.scrollTo(0, 0);
});
onMounted(() => {
  void listen<boolean>("radio-state", ({ payload }) => { soundMuted.value = payload; });
  void listen<string>("office-status", ({ payload }) => { officeStatus.value = payload; });
  void call<string>("get-office-status").then((status) => { officeStatus.value = status; }).catch(() => {});
  void call<boolean>("radio-state").then((muted) => { soundMuted.value = muted; }).catch(() => {});
  init().catch((x) => (error.value = String(x)));
  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && s.value?.current != null) act("escape");
  });
});
</script>
<template>
  <UpdateNotice v-if="label==='main'" />
  <button class="error" v-if="error" @click="error = ''">{{ error }} ×</button>
  <template v-if="s">
    <iframe v-if="miniWindow || studioRest" ref="panel" @load="panelLoaded"
      :src="miniWindow?'/studio/index.html?widget':'/studio/index.html?rest'"
      :title="miniWindow?'Бипово':'Перерыв'" style="position:fixed;inset:0;width:100%;height:100%;border:0;background:transparent" />
    <div
      v-else-if="label === 'widget'"
      class="widget"
      @mousedown.self="win.startDragging()"
    >
      <Station identity="widget" :live="false" :level="0"
        :presence="s.current !== null ? 'break' : s.away ? 'away' : 'online'"
        :mode="s.focus ? 'focus' : 'available'" />
      <div class="widget-info" @mousedown="win.startDragging()">
        <b>{{ widgetStatus }}</b><strong>{{ counter }}</strong>
      </div>
      <button class="widget-mute" :disabled="radioPending" @click="toggleRadio"
        :title="soundMuted ? t('Включить звук', 'Enable sound') : t('Выключить звук', 'Mute sound')">
        <VolumeX v-if="soundMuted" /><Volume2 v-else />
      </button><button @click="call('open')"><ArrowUpRight /></button
      ><button @click="call('widget')"><X /></button>
    </div>
    <div v-else-if="label === 'ping'" class="notice">
      <b>Бипово</b>
      <h2>{{ t("Коллега на связи", "A teammate is here") }}</h2>
      <button @click="call('office')">
        {{ t("Открыть офис", "Open office") }}
      </button>
    </div>
    <div v-else-if="label === 'notice'" class="notice">
      <b
        >Бипово ·
        {{
          s.outside && s.current === null
            ? t("Рабочий день окончен", "Workday over")
            : names[s.current ?? upcoming]
        }}</b
      >
      <h2>
        {{
          s.outside && s.current === null
            ? t("До завтра!", "See you tomorrow!")
            : counter
        }}
      </h2>
      <div class="row" v-if="s.current !== null">
        <button @click="act('later')">
          {{ t("Отложить", "Later") }}</button><button @click="act('skip')">
          {{ t("Пропустить", "Skip") }}
        </button>
      </div>
      <small v-else-if="!s.outside">{{
        t(
          "Скоро перерыв. Заверши текущее дело.",
          "Break soon. Wrap up your task.",
        )
      }}</small>
    </div>
    <div v-else-if="label.startsWith('rest-')" class="rest">
      <Landscape />
      <div v-if="s.current !== null">
        <h2>{{ names[s.current] }}</h2>
        <strong>{{ counter }}</strong>
        <p v-if="cfg.tips">
          {{
            [
              t("Посмотри вдаль", "Look into the distance"),
              t("Выдохни. Ты не сервер.", "Breathe. You’re not a server."),
              t("Самое время прогуляться", "Time for a walk"),
            ][s.current]
          }}
        </p>
        <div class="row" v-if="cfg.mode !== 'strict'">
          <button @click="act('later')">
            {{ t("Отложить", "Later") }}</button><button @click="act('skip')">
            {{ t("Пропустить", "Skip") }}
          </button>
        </div>
        <button v-else @click="act('escape')">
          {{ t("Аварийный выход", "Emergency exit") }} · Esc
        </button>
      </div>
    </div>
    <div v-else class="shell" :class="{villageActive:page==='office'}">
      <aside>
        <div class="brand"><img width="36" src="../preview/bipovo.svg" />Бипово</div>
        <nav>
          <button
            v-for="item in nav"
            :class="{ selected: page === item.id }"
            @click="page = item.id"
          >
            <component :is="item.icon" />{{ item.title }}
          </button>
        </nav>
        <footer>
          <button @click="call('widget')">
            <PanelsTopLeft />{{ t("Мини-виджет", "Mini widget") }}</button
          ><button @click="call('quit')">
            <Power />{{ t("Завершить", "Quit") }}
          </button>
        </footer>
      </aside>
      <main>
        <header>
          <h1 class="grow">{{ title }}</h1>
          <button
            @click="call('compact', !compact)"
            :title="
              compact
                ? t('Развернуть', 'Expand')
                : t('Быстрая панель', 'Quick panel')
            "
          >
            <PanelLeftOpen v-if="compact" /><PanelLeftClose v-else />
          </button>
          <button :class="{ selected: s.focus }" @click="act('focus')">
            <Focus />{{
              s.focus ? t("В фокусе", "Focusing") : t("Фокус", "Focus")
            }}
          </button>
        </header>
        <template v-if="page === 'day'">
          <section class="hero">
            <Landscape />
            <div class="content">
              <div class="row">
                <i class="dot"></i>{{ s.pause ? s.reason || status : status }}
              </div>
              <strong>{{ counter }}</strong>
              <div>
                {{
                  s.current !== null
                    ? names[s.current]
                    : s.pause
                      ? t("До продолжения", "Until resume")
                      : next < 0
                        ? t("Таймеры выключены", "Timers off")
                        : t("Далее · ", "Next · ") + names[upcoming]
                }}
              </div>
              <div class="row actions" v-if="s.current === null">
                <button
                  class="primary"
                  @click="choose('start', upcoming < 0 ? 0 : upcoming)"
                >
                  <Coffee />{{ t("Отдохнуть", "Take a break") }}
                </button>
                <button v-if="!s.pause" @click="choose('pause')">
                  <Pause />{{ t("Пауза", "Pause") }}
                </button>
                <button v-else @click="act('pause', { seconds: 0 })">
                  <Play />{{ t("Продолжить", "Resume") }}
                </button>
              </div>
              <div v-else class="row actions">
                <button @click="act('escape')">
                  {{
                    cfg.mode === "strict"
                      ? t("Аварийный выход", "Emergency exit")
                      : t("Пропустить", "Skip")
                  }}
                </button>
              </div>
            </div>
          </section>
          <p v-if="s.unsupported">
            {{
              t(
                "ОС не сообщает о бездействии. Ставь таймер на паузу вручную.",
                "Idle time unavailable. Pause manually.",
              )
            }}
          </p>
          <div class="between">
            <h2>{{ t("Ритм дня", "Daily rhythm") }}</h2>
            <button class="link" @click="page = 'settings'">
              <Settings2 />{{ t("Настроить", "Edit") }}
            </button>
          </div>
          <div class="cycles">
            <button v-for="(n, i) in names" @click="choose('start', i)">
              <span class="icon"><component :is="icons[i]" /></span>
              <div class="grow">
                {{ n
                }}<small
                  >{{ span(cfg.duration[i]) }} {{ t("через каждые", "every") }}
                  {{ span(cfg.every[i]) }}</small
                >
              </div>
              <progress
                v-if="cfg.enabled[i]"
                :max="cfg.every[i]"
                :value="s.used[i]"
              />
              <b>{{
                cfg.enabled[i] ? clock(remaining(i)) : t("Выкл", "Off")
              }}</b><ChevronRight />
            </button>
          </div>
          <button class="summary" @click="page = 'stats'" v-if="cfg.stats">
            <Timer />{{ t("Активность", "Active") }} {{ span(s.day.active) }}
            <span>·</span> {{ t("Перерывы", "Breaks") }} {{ s.day.done
            }}<ChevronRight />
          </button>
        </template>
        <Settings v-if="page === 'settings'" /><Stats
          v-if="page === 'stats'"
        /><button
          v-if="page === 'office' && compact"
          class="link"
          @click="page = 'day'"
        >
          <Timer />{{ counter }} · {{ status }}</button
        ><Office v-show="page === 'office'" />
        <dialog ref="dialog">
          <div class="between">
            <h2>
              {{
                choice === "start"
                  ? t("Начать перерыв", "Take a break")
                  : t("Пауза таймеров", "Pause timers")
              }}
            </h2>
            <button @click="dialog?.close()"><X /></button>
          </div>
          <template v-if="choice === 'start'"
            ><button
              class="option"
              v-for="(n, i) in names"
              :class="{ selected: i === idx }"
              @click="idx = i"
            >
              <component :is="icons[i]" />{{ n }}
              <span>{{ span(cfg.duration[i]) }}</span>
            </button>
            <button class="primary option" @click="run('start', idx)">
              <Play />{{ t("Начать", "Start") }}
            </button></template
          >
          <template v-else
            ><select v-model="reason">
              <option v-for="(n, i) in reasons" :value="i">
                {{ n }}
              </option></select
            ><button
              class="option"
              v-for="v in [5, 15, 30, 60, 120]"
              @click="
                run('pause', { seconds: v * 60, reason: reasons[reason] })
              "
            >
              <CalendarClock />{{ span(v * 60) }}
            </button></template
          >
        </dialog>
      </main>
    </div>
  </template>
</template>

<style>
html.miniWindow,html.miniWindow body,html.miniWindow #app{background:transparent!important;overflow:hidden}
</style>

