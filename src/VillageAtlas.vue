<script setup lang="ts">
import {t} from "./locale";
import {ref,nextTick,onMounted,onUnmounted} from "vue";
import {invoke} from "@tauri-apps/api/core";
import {listen,type UnlistenFn} from "@tauri-apps/api/event";
import {landSVG} from "./village.js";
import {isHost} from "./peer";
import "../preview/atlas.css";
type Profile={server:string;office:string;name:string;title:string;id:string};
type Presence={rooms:string[][];title:string};
type Host={server:string;title:string;running:boolean;active:boolean;online:boolean;guests:number};
const hosts=ref<Host[]>([]);
const local=(a:Profile)=>hosts.value.find(h=>h.server===a.server);
const props=defineProps<{profiles:Profile[];retryProfile?:string}>();
const emit=defineEmits<{reorder:[from:number,to:number];enter:[p:Profile];forget:[p:Profile];rename:[p:Profile,name:string]}>();
const presence=ref<Record<string,Presence|null>>({});
const editing=ref<Profile>(), box=ref<HTMLDialogElement>(), title=ref(""), removing=ref(false), busy=ref(false), message=ref("");
const key=(a:Profile)=>[a.server,a.office,a.id].join("|");
const params=(a:Profile)=>({server:a.server,office:a.office,member:a.id});
let ended=false, timer=0, revision=0, unlisten:UnlistenFn|undefined;
async function localRefresh(){
  const rev=++revision;
  const rows=await invoke<Host[]>("village_hosts").catch(()=>[]);
  if(ended || rev!==revision || !Array.isArray(rows))return;
  hosts.value=rows;
  for(const a of props.profiles.filter(p=>isHost(p.server))){
    const host=local(a);
    if(!host?.running){delete presence.value[key(a)];continue}
    const data=await invoke<Presence>("village_roster",params(a)).catch(()=>null);
    if(ended || rev!==revision)return;
    presence.value[key(a)]=data;
  }
}
async function toggleServer(a:Profile){
  if(busy.value)return;
  busy.value=true;
  message.value="";
  try{
    await invoke("village_host",{server:a.server,running:!local(a)?.running});
    await localRefresh();
    box.value?.close();
  }catch(e){message.value=String(e)}
  finally{busy.value=false}
}
async function refresh(){
  if(!document.hidden){
    void localRefresh();
    const pending=props.profiles.filter(a=>a.server.startsWith("efir://"));
    async function worker(){
      while(!ended && pending.length){
        const a=pending.shift()!;
        try{
          const r=await invoke<Presence>("village_roster",params(a));
          if(!Array.isArray(r.rooms)||!r.rooms.every(group=>Array.isArray(group)&&group.every(n=>typeof n==="string"))||typeof r.title!=="string")throw Error();
          presence.value[key(a)]=r;
          if(r.title && r.title!==a.title)emit("rename",a,r.title);
        }catch{presence.value[key(a)]=null}
      }
    }
    await Promise.all([worker(),worker(),worker()]);
  }
  if(!ended)timer=window.setTimeout(refresh,20000);
}
onMounted(async()=>{
  refresh();
  const off=await listen("village-hosts",()=>void localRefresh());
  if(ended)off();else unlisten=off;
});
onUnmounted(()=>{ended=true;clearTimeout(timer);unlisten?.()});
function rosterLabel(names:string[]){
  return names.length ? t("Онлайн · ","Online · ")+names.length+" — "+names.join(" · ") : "";
}
function neighbors(a:Profile){
  if(props.retryProfile===key(a))return t("↻ Попробовать снова","↻ Try again");
  if(isHost(a.server)){
    const host=local(a);
    if(!host?.running)return t("Сервер остановлен", "Server stopped");
    return rosterLabel(presence.value[key(a)]?.rooms.flat()||[]) || (host.guests?t("Гостей · ", "Guests · ")+host.guests:t("Никого онлайн", "Nobody online"));
  }
  if(!a.server.startsWith("efir://"))return t("Внешний сервер", "External server");
  const v=presence.value[key(a)];
  if(v===undefined)return t("Проверяем связь…", "Checking connection…");
  if(!v)return t("Нет данных о соседях", "No presence data");
  return rosterLabel(v.rooms.flat())||t("Никого онлайн", "Nobody online");
}
const scenes=new Map<number,string>();
function illustration(mask:number){
  const cached=scenes.get(mask);if(cached)return cached;
  // Only the bundled artwork is parsed. Remote names are rendered as text.
  const svg=new DOMParser().parseFromString(landSVG,"text/html");
  const groups=[...svg.querySelectorAll("g")].filter(g=>g.querySelector('rect[y="81"][width="18"]'));
  groups.forEach((g,i)=>{
    const on=mask&(1<<i);
    for(const pane of g.querySelectorAll('rect[y="83"][width="14"],rect[y="84"][width="14"]')){
      pane.setAttribute("fill",on?(pane.getAttribute("y")==="84"?"#fffac2":"#ffba53"):"#303152");
      if(on)pane.classList.add("warmPane");
    }
  });
  const url="data:image/svg+xml;charset=utf-8,"+encodeURIComponent(new XMLSerializer().serializeToString(svg.querySelector("svg")!));
  scenes.set(mask,url);return url;
}
function scene(a:Profile){
  return illustration(presence.value[key(a)]?.rooms.reduce((m,g,i)=>g.length?m|(1<<(i%3)):m,0)??0);
}
const list=ref<HTMLElement>(), moving=ref(-1), over=ref(-1);
let frame=0, pointerY=0;
function reorder(from:number,to:number){
  if(from<0||to<0||from===to||to>=props.profiles.length)return;
  emit("reorder",from,to);
  nextTick(()=>list.value?.children[to]?.scrollIntoView({block:"nearest"}));
}
function track(){
  const root=list.value;
  if(!root||moving.value<0)return;
  const r=root.getBoundingClientRect();
  const speed=pointerY<r.top+20?-7:pointerY>r.bottom-20?7:0;
  if(speed)root.scrollTop+=speed;
  const rows=Array.from(root.children);
  over.value=rows.findIndex(row=>pointerY<row.getBoundingClientRect().bottom+4);
  if(over.value<0)over.value=rows.length-1;
  frame=speed?requestAnimationFrame(track):0;
}
function startDrag(e:PointerEvent,index:number){
  if(e.button||!e.isPrimary||moving.value>=0)return;
  (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  moving.value=over.value=index;
}
function moveDrag(e:PointerEvent){
  if(moving.value<0||!e.isPrimary)return;
  pointerY=e.clientY;
  if(!frame)frame=requestAnimationFrame(track);
}
function stopDrag(e?:PointerEvent){
  if(e&&moving.value>=0){pointerY=e.clientY;cancelAnimationFrame(frame);track();reorder(moving.value,over.value)}
  cancelAnimationFrame(frame);frame=0;moving.value=over.value=-1;
}
onUnmounted(()=>stopDrag());
function edit(a:Profile){
  editing.value=a;title.value=a.title;removing.value=false;message.value="";box.value?.showModal();
}
async function save(){
  const a=editing.value;
  if(!a||busy.value||removing.value&&local(a)?.running)return;
  const next=title.value.trim();
  if(!removing.value && (!isHost(a.server)||!next||next===a.title))return;
  busy.value=true;
  try{
    if(isHost(a.server))await invoke("village_edit",{...params(a),action:removing.value?"delete":"rename",title:next});
    if(removing.value)emit("forget",a);
    else {
      const current=presence.value[key(a)];
      if(current)current.title=next;
      emit("rename",a,next);
      void localRefresh();
    }
    box.value?.close();
  }catch(e){message.value=String(e)}
  finally{busy.value=false}
}
</script>
<template>
<div class="islands villageRows" ref="list">
  <div class="island" v-for="(a,i) in profiles" :key="key(a)" :class="{lifted:moving===i,before:over===i&&moving>i,after:over===i&&moving<i}">
    <button v-if="profiles.length>1" class="handle" :aria-label="t('Переместить · ','Move · ')+a.title"
      @pointerdown="startDrag($event,i)" @pointermove="moveDrag" @pointerup="stopDrag($event)"
      @lostpointercapture="stopDrag()" @keydown.up.prevent="reorder(i,i-1)" @keydown.down.prevent="reorder(i,i+1)">
      <svg width="12" height="20" viewBox="0 0 12 20" fill="currentColor" aria-hidden="true"><path d="M1 1h3v3H1zM8 1h3v3H8zM1 8h3v3H1zM8 8h3v3H8zM1 15h3v3H1zM8 15h3v3H8z"/></svg>
    </button>
    <button class="travel" :class="{retryLogin:retryProfile===key(a)}" @click="emit('enter',a)">
      <small>{{isHost(a.server)?(local(a)?.running?t("● Сервер работает", "● Server running"):t("Своя деревня", "Your village")):t("В гостях", "Visiting")}} · {{a.name}}</small>
      <img class="hamlet" :src="scene(a)" alt="" draggable="false" />
      <b>{{presence[key(a)]?.title || a.title}}</b>
      <span class="neighbors"><i v-if="presence[key(a)]?.rooms.some(g=>g.length)"/>{{neighbors(a)}}</span>
    </button>
    <button class="vEdit" :aria-label="t('Управление · ', 'Manage · ')+a.title" @click="edit(a)"><svg width="20" height="4" viewBox="0 0 20 4" fill="currentColor" aria-hidden="true"><path d="M0 0h4v4H0zM8 0h4v4H8zM16 0h4v4h-4z"/></svg></button>

  </div>
</div>
<dialog ref="box" class="quest atlasEdit" aria-labelledby="village-title" @cancel="busy && $event.preventDefault()">
  <form v-if="editing" @submit.prevent="save">
    <header><h2 id="village-title">{{editing.title}}</h2></header>
    <div class="questBody">
      <template v-if="removing">
        <p>{{isHost(editing.server)?t("Удалить деревню вместе с избами и приглашениями с этого компьютера? Это нельзя отменить.", "Delete this village, its cabins and invitations from this computer? This cannot be undone."):t("Убрать деревню из списка? Для нового входа понадобится приглашение.", "Remove this village from the list? You will need an invitation to rejoin.")}}</p>
        <button class="mainKey" :disabled="busy">{{isHost(editing.server)?t("Удалить деревню", "Delete village"):t("Убрать из списка", "Remove from list")}}</button>
      </template>
      <template v-else>
        <template v-if="isHost(editing.server)">
          <label>{{t("Название деревни", "Village name")}}<input required maxlength="30" :disabled="busy" v-model="title"/></label>
          <button class="mainKey" :disabled="!title.trim()||title.trim()===editing.title||busy">{{t("Переименовать", "Rename")}}</button>
          <button v-if="local(editing)?.running" type="button" class="danger" :disabled="busy" @click="toggleServer(editing)">{{t("Остановить сервер", "Stop server")}}</button>
          <button v-else type="button" class="aquaKey" :disabled="busy" @click="toggleServer(editing)">{{t("Запустить без входа", "Start without joining")}}</button>
        </template>
        <button v-if="!local(editing)?.running" type="button" class="danger" :disabled="busy" @click="removing=true">{{isHost(editing.server)?t("Удалить деревню", "Delete village"):t("Убрать из списка", "Remove from list")}}</button>
      </template>
      <p role="alert" v-if="message">{{message}}</p>
      <button type="button" :disabled="busy" @click="box?.close()">{{t("Отмена", "Cancel")}}</button>
    </div>
  </form>
</dialog>
</template>
<style>
#prologue .atlasEdit{padding:0;max-width:min(440px,93vw);margin:auto}
#prologue .atlasEdit:not([open]){display:none}
#prologue .quest.atlasEdit header{display:block;padding:18px;overflow-wrap:anywhere}
#prologue .atlasEdit #village-title{display:block;text-align:center;line-height:1.25}
#prologue .atlasEdit button:not(.mainKey){background:#ffdf99;color:#492436;border:2px solid #92483b;justify-content:center}
#prologue .atlasEdit .danger{color:#8f2f28!important}
#prologue .atlasEdit::backdrop{background:#12122daa}
#prologue[data-stage=atlas] .gameStage{height:100dvh;min-height:0;padding:clamp(12px,4vh,40px) 16px}
#prologue[data-stage=atlas] .gameStage h1 svg.bitmap{width:min(46vw,34vh,295px)}
#prologue[data-stage=atlas] .islands.villageRows{
  width:min(660px,100%);display:flex;flex-flow:column nowrap;justify-content:flex-start;
  flex:0 1 auto;min-height:0;max-height:none;overflow:auto;gap:10px;padding:5px 6px 9px;
  margin:clamp(10px,3vh,28px) auto;scrollbar-width:none;overscroll-behavior:contain;
}
#prologue .villageRows::-webkit-scrollbar{display:none}
#prologue[data-stage=atlas] .villageRows .island{
  width:100%;flex:none;flex-wrap:nowrap;gap:4px;padding:6px 10px 6px 4px;
  background:#30294b;border:2px solid #625477;border-radius:6px;
  box-shadow:inset 0 2px #43395f,0 3px #15152e;box-sizing:border-box;
}
#prologue .villageRows .island:has(.travel:hover,.travel:focus-visible){background:#403458;border-color:#ffc879}
#prologue .villageRows .island.lifted{opacity:.55}
#prologue .villageRows .before:before,#prologue .villageRows .after:after{content:"";position:absolute;inset:-7px 0 auto;height:3px;background:#ffe8a3}
#prologue .villageRows .after:after{inset:auto 0 -7px}
#prologue .villageRows .travel{flex:1;min-width:0;display:grid;grid-template-columns:clamp(90px,18vw,164px) minmax(0,1fr);align-items:center;text-align:left;gap:3px 18px;padding:5px 0}
#prologue .villageRows .travel img.hamlet{grid-area:1/1/4/2;width:100%;aspect-ratio:8/3;image-rendering:pixelated;margin:0;mask-image:none}
#prologue .villageRows .travel b,#prologue .villageRows .travel small,#prologue .villageRows .travel .neighbors{grid-column:2;display:block;margin:0;padding:0;max-width:100%;width:100%;height:auto;overflow-wrap:anywhere;line-height:1.28}
#prologue .villageRows .travel b{grid-row:1;color:#ffe0a2;background:none;box-shadow:none;border:0;font-size:19px}
#prologue .villageRows .travel small{grid-row:2;font-size:12px;color:#beb6d9}
#prologue .villageRows .travel .neighbors{grid-row:3;font-size:14px;color:#ccc7e1;overflow:visible}
#prologue .villageRows .travel .neighbors:has(i){color:#9df2cf}
#prologue .villageRows .island .vEdit,#prologue .villageRows .handle{position:static;flex:none;width:36px;padding:0;min-width:0;height:36px;min-height:0;display:grid;place-items:center}
#prologue .villageRows .handle{width:26px;height:60px;background:none;border:0;box-shadow:none;color:#a89cbe;cursor:grab;touch-action:none}
#prologue .villageRows .handle:active{cursor:grabbing;color:#ffdc81}
@media(max-width:500px){
 #prologue .villageRows .travel{grid-template-columns:minmax(0,1fr);gap:3px}
 #prologue .villageRows .travel img.hamlet{display:none}
 #prologue .villageRows .travel :is(b,small,.neighbors){grid-column:1!important}
}
</style>
