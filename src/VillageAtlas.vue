<script setup lang="ts">
import {t} from "./locale";
import {ref,onMounted,onUnmounted} from "vue";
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
const props=defineProps<{profiles:Profile[]}>();
const emit=defineEmits<{enter:[p:Profile];forget:[p:Profile];rename:[p:Profile,name:string]}>();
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
const scenes=Array.from({length:8},(_,mask)=>{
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
  return svg.body.innerHTML;
});
function scene(a:Profile){
  return scenes[presence.value[key(a)]?.rooms.reduce((m,g,i)=>g.length?m|(1<<(i%3)):m,0)??0];
}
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
<div class="islands">
  <div class="island" v-for="(a,i) in profiles" :key="key(a)">
    <button class="travel" @click="emit('enter',a)">
      <small>{{isHost(a.server)?(local(a)?.running?t("● Сервер работает", "● Server running"):t("Своя деревня", "Your village")):t("В гостях", "Visiting")}} · {{a.name}}</small>
      <div class="hamlet" :class="'tone'+i%3" v-html="scene(a)"/>
      <b>{{presence[key(a)]?.title || a.title}}</b>
    </button>
    <button class="vEdit" :aria-label="t('Управление · ', 'Manage · ')+a.title" @click="edit(a)">•••</button>
    <span class="neighbors"><i v-if="presence[key(a)]?.rooms.some(g=>g.length)"/>{{neighbors(a)}}</span>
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
#prologue .island .neighbors{height:36px;overflow:auto;scrollbar-width:thin}
#prologue .island .vEdit{bottom:52px}
</style>
