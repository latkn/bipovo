<script setup lang="ts">
import {ref,onMounted,onUnmounted} from "vue";
import {invoke} from "@tauri-apps/api/core";
import {landSVG} from "./village.js";
import {isHost} from "./peer";
import "../preview/atlas.css";
type Profile={server:string;office:string;name:string;title:string;id:string};
type Presence={rooms:string[][];title:string};
const props=defineProps<{profiles:Profile[]}>();
const emit=defineEmits<{enter:[p:Profile];forget:[p:Profile];rename:[p:Profile,name:string]}>();
const presence=ref<Record<string,Presence|null>>({});
const editing=ref<Profile>(), box=ref<HTMLDialogElement>(), title=ref(""), removing=ref(false), busy=ref(false), message=ref("");
const key=(a:Profile)=>[a.server,a.office,a.id].join("|");
const params=(a:Profile)=>({server:a.server,office:a.office,member:a.id});
let ended=false, timer=0;
async function refresh(){
  if(!document.hidden){
    const pending=props.profiles.filter(a=>a.server.startsWith("efir://"));
    async function worker(){
      while(!ended && pending.length){
        const a=pending.shift()!;
        try{
          const r=await invoke<Presence>("village_roster",params(a));
          if(!Array.isArray(r.rooms)||!r.rooms.every(group=>Array.isArray(group)&&group.every(n=>typeof n==="string"))||typeof r.title!=="string")throw Error();
          presence.value[key(a)]=r;
        }catch{presence.value[key(a)]=null}
      }
    }
    await Promise.all([worker(),worker(),worker()]);
  }
  if(!ended)timer=window.setTimeout(refresh,20000);
}
onMounted(refresh);
onUnmounted(()=>{ended=true;clearTimeout(timer)});
function neighbors(a:Profile){
  if(isHost(a.server))return "Запустить здесь";
  if(!a.server.startsWith("efir://"))return "Внешний сервер";
  const v=presence.value[key(a)];
  if(v===undefined)return "Проверяем связь…";
  if(!v)return "Нет данных о соседях";
  return v.rooms.flat().join(" · ")||"Никого онлайн";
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
  if(!a||busy.value)return;
  busy.value=true;
  try{
    if(isHost(a.server))await invoke("village_edit",{...params(a),action:removing.value?"delete":"rename",title:title.value.trim()});
    if(removing.value)emit("forget",a);
    else emit("rename",a,title.value.trim());
    box.value?.close();
  }catch(e){message.value=String(e)}
  finally{busy.value=false}
}
</script>
<template>
<div class="islands">
  <div class="island" v-for="(a,i) in profiles" :key="key(a)">
    <button class="travel" @click="emit('enter',a)">
      <small>{{isHost(a.server)?"Своя деревня":"В гостях"}} · {{a.name}}</small>
      <div class="hamlet" :class="'tone'+i%3" v-html="scene(a)"/>
      <b>{{presence[key(a)]?.title || a.title}}</b>
    </button>
    <button class="vEdit" :aria-label="'Управление · '+a.title" @click="edit(a)">•••</button>
    <span class="neighbors"><i v-if="presence[key(a)]?.rooms.some(g=>g.length)"/>{{neighbors(a)}}</span>
  </div>
</div>
<dialog ref="box" class="quest atlasEdit" @cancel="busy && $event.preventDefault()">
  <form v-if="editing" @submit.prevent="save">
    <header><h2>{{editing.title}}</h2></header>
    <div class="questBody">
      <template v-if="removing">
        <p>{{isHost(editing.server)?"Удалить деревню вместе с комнатами и приглашениями с этого компьютера? Это нельзя отменить.":"Убрать деревню из списка? Для нового входа понадобится приглашение."}}</p>
        <button class="mainKey" :disabled="busy">{{isHost(editing.server)?"Удалить деревню":"Убрать из списка"}}</button>
      </template>
      <template v-else>
        <template v-if="isHost(editing.server)">
          <label>Название деревни<input required maxlength="30" v-model="title"/></label>
          <button class="mainKey" :disabled="!title.trim()||busy">Сохранить</button>
        </template>
        <button type="button" class="danger" @click="removing=true">{{isHost(editing.server)?"Удалить деревню":"Убрать из списка"}}</button>
      </template>
      <p role="alert" v-if="message">{{message}}</p>
      <button type="button" :disabled="busy" @click="box?.close()">Отмена</button>
    </div>
  </form>
</dialog>
</template>
<style>
#prologue .atlasEdit{padding:0;max-width:min(440px,93vw);margin:auto}
#prologue .atlasEdit:not([open]){display:none}
#prologue .atlasEdit header{display:block;padding:18px;overflow-wrap:anywhere}
#prologue .atlasEdit button:not(.mainKey){background:#ffdf99;color:#492436;border:2px solid #92483b;justify-content:center}
#prologue .atlasEdit .danger{color:#8f2f28!important}
#prologue .atlasEdit::backdrop{background:#12122daa}
#prologue .island .neighbors{height:36px;overflow:auto;scrollbar-width:thin}
#prologue .island .vEdit{bottom:52px}
</style>
