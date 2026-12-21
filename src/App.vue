<script setup lang="ts">
import { lang } from "./locale";
import { computed, ref, onMounted, watch } from "vue";
import {
  X,
  ArrowUpRight,
  VolumeX,
  Volume2,
} from "lucide-vue-next";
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
  init,
  call,
  label,
  error,
  win,
} from "./state";
import UpdateNotice from './UpdateNotice.vue';
import Landscape from "./Landscape.vue";
import Settings from "./Settings.vue";
import Office from "./Office.vue";
import Station from "./Station.vue";
const miniWindow = label==="widget" && location.search==="?widget";
const restWindow=label.startsWith("rest-");
const restFallback=ref(false);
const studioRest = computed(()=>restWindow && !restFallback.value && ["studio","quiet","paused"].includes(s.value?.cfg.mode||""));
const panel=ref<HTMLIFrameElement>();
if(miniWindow)document.documentElement.classList.add("miniWindow");
let showingRest=false;
let fallbackTimer:number|undefined;
function syncRest(){
  if(!restWindow || s.value?.current==null)return;
  if(studioRest.value){
    if(!showingRest && fallbackTimer===undefined){
      fallbackTimer=window.setTimeout(()=>{restFallback.value=true},4000);
    }
    const target=panel.value?.contentWindow as (Window & {efirRest?:(engine:unknown)=>void}) | null;
    if(!target?.efirRest)return;
    try {
      target.efirRest(s.value);
      if(!target.document.querySelector("#popup[open] #restTime svg")?.getBoundingClientRect().width)return;
    } catch {
      restFallback.value=true;
      return;
    }
  } else if(!document.querySelector(".rest strong")?.getBoundingClientRect().width)return;
  if(showingRest)return;
  window.clearTimeout(fallbackTimer);
  showingRest=true;
  void invoke("rest_ready").catch(()=>{showingRest=false;});
}
if(restWindow)watch([s,studioRest],syncRest,{flush:"post"});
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
const soundMuted = ref(true), radioPending = ref(false);
const officeStatus = ref("");
const widgetStatus = computed(() => officeStatus.value || status.value);
async function toggleRadio() {
  if (radioPending.value) return;
  radioPending.value = true;
  try { await call("toggle-radio"); } catch (x) { error.value = String(x); }
  finally { radioPending.value = false; }
}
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
      :src="(lang==='en'?'/studio/en/':'/studio/')+'index.html?'+(miniWindow?'widget':'rest')"
      :title="miniWindow?t('Бипово','Bipovo'):t('Перерыв','Break')" style="position:fixed;inset:0;width:100%;height:100%;border:0;background:transparent" />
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
      <b>{{t("Бипово","Bipovo")}}</b>
      <h2>{{ t("Коллега на связи", "A teammate is here") }}</h2>
      <button @click="call('office')">
        {{ t("Открыть офис", "Open office") }}
      </button>
    </div>
    <div v-else-if="label === 'notice'" class="notice">
      <b
        >{{t("Бипово","Bipovo")}} ·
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
    <div v-else class="shell villageActive">
      <main>
        <Office />
        <Settings v-if="page === 'settings'" />
      </main>
    </div>
  </template>
</template>

<style>
html.miniWindow,html.miniWindow body,html.miniWindow #app{background:transparent!important;overflow:hidden}
</style>

