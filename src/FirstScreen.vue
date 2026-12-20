<script setup lang="ts">
import { lang, setLanguage } from "./locale";
import {brand,atlasTitle,subtitle,starsSVG,landSVG} from "./village.js"
import logo from "../preview/bipovo.svg"
import "../preview/start.css";
const props=defineProps<{menu:boolean; atlas?:boolean}>();
</script>
<template>
<div id="prologue" :data-stage="atlas?'atlas':menu?'menu':'form'">
<button v-if="menu" class="change-language" @click="setLanguage(lang==='ru'?'en':'ru')">{{lang==='ru'?'English':'Русский'}}</button>
<div v-html="starsSVG"></div>
<div class="gameStage">
<template v-if="menu">
<h1><img :src="logo" alt=""/><span v-html="atlas?atlasTitle:brand"/></h1>
<p v-if="!atlas" class="tagline" v-html="subtitle"/>
</template>
<div v-if="!atlas" :class="menu?'townArt':'farTown'" v-html="landSVG"></div>
<slot/>
</div>
</div>
</template>
<style>
#prologue .change-language{position:absolute;top:14px;left:14px;z-index:12;padding:6px 10px;color:#ffe9b7;background:#30284b;border:2px solid #705673;border-radius:4px;font-size:13px;cursor:pointer}
#prologue {--card:#fff8df;--line:#b96c45;--muted:#533b4e;--ink:#392039;--green:#513a52; color-scheme:light}
#prologue .gameStage h1 span{display:flex}
#prologue .gameStage h1 img{height:auto}
#prologue svg:not(.stampIcon,.bitmap,.sky,.land){max-width:100%}
#prologue .gameStage .townArt svg,#prologue .gameStage .farTown svg{height:auto}
#prologue .join{display:block;text-align:left;max-width:100%;margin:auto}
#prologue .questBody{display:grid;gap:10px;padding:16px}
#prologue .questBody :is(input,select){width:100%;border:2px solid #9a5c4d;border-radius:4px;padding:8px;background:#fff9e8;color:#382344}
#prologue .quest p{font-size:13px;margin:0}
#prologue .quest h2{margin:auto;font-size:17px}
#prologue .gameStage .loadingTown{color:#ffebbb;text-align:center;background:#322849;padding:20px}
#prologue .loadingTown button{margin-left:10px}
#menuTune{color:#ffdf92;background:#373259}
#menuTune svg{width:100%;height:auto}
/* Keep the action row on screen even when the village list grows. */
#prologue[data-stage] .gameStage {
  min-height: 100dvh;
  padding: clamp(14px, 3vh, 32px) clamp(12px, 3vw, 32px);
}
#prologue[data-stage] .gameStage h1 svg.bitmap {
  width: min(60vw, clamp(184px, 44vh, 370px));
}
#prologue[data-stage=menu] .gameStage .townArt {
  width: min(980px, 100%, 112vh);
  margin: clamp(-34px, -3vw, -4px) auto 0;
}
#prologue[data-stage=atlas] .islands {
  margin: clamp(14px, 4vh, 40px) auto;
  max-height: max(172px, calc(100dvh - 322px));
  overflow: auto;
  overscroll-behavior: contain;
  scrollbar-width: thin;
  align-content: flex-start;
  padding: 10px 6px;
  row-gap: 22px;
}
#prologue[data-stage=atlas] .island {
  width: min(335px, 100%, max(215px, 43vw));
  min-width: 0;
}
#prologue[data-stage=atlas] .travel small { overflow-wrap: anywhere }
#prologue .gameStage .join.quest {
  width: min(540px,100%);
  min-width: 0;
  padding: 0;
}
#prologue .join .questBody { padding: 16px 21px 21px; gap: 11px }
#prologue .join .questBody > * { min-width: 0; margin: 0 }
#prologue .join .questBody :is(input, select) { margin: 0; min-width: 0 }
#prologue .join .questBody small { font-size: 13px; overflow-wrap: anywhere }
#prologue .join .questBody .mainKey { margin: 2px 0 0; min-height: 44px }
@media (max-height: 620px) {
  #prologue[data-stage=atlas] .islands { max-height: max(172px, calc(100dvh - 253px)); margin-block: 12px }
  #prologue[data-stage=atlas] .island { width: min(220px,100%) }
  #prologue[data-stage=atlas] .hamlet { margin: 0 }
  #prologue[data-stage=atlas] .travel b { padding: 5px 8px; font-size: 15px }
  #prologue[data-stage=atlas] .island .neighbors { height: 22px; margin-top: 8px; font-size: 13px }
  #prologue[data-stage=atlas] .island .vEdit { bottom: 30px; padding-block: 5px }
  #prologue .join.quest header { padding-block: 6px }
  #prologue .join .questBody { padding: 10px 14px 15px; gap: 7px }
  #prologue .join .questBody :is(input, select) { padding: 5px 8px }
  #prologue .gameStage .startButtons { gap: 12px }
  #prologue .gameStage .startButtons button { min-height: 44px; padding-block: 4px }
  #prologue .gameStage .bareKey { margin-top: 12px }
  #prologue[data-stage=menu] .gameStage .townArt { width: min(96vw, 95vh) }
}
@media (max-width: 600px) {
  #prologue[data-stage=atlas] .islands { max-height: max(156px, calc(100dvh - 334px)) }
  #prologue[data-stage] .gameStage h1 svg.bitmap { width: min(49vw,230px) }
  #prologue[data-stage] .gameStage h1 { gap: 7px }
  #menuTune { width: 32px; height: 32px; padding: 5px; inset: 9px 9px auto auto }
  #prologue[data-stage=form] .gameStage { justify-content: flex-start }
  #prologue[data-stage=form] .join.quest { margin: auto }
}
@media (max-height: 620px) and (min-width: 590px) {
  #prologue .gameStage .join.quest { width: min(680px,100%) }
  #prologue .join .questBody { grid-template-columns: repeat(2, minmax(0,1fr)); column-gap: 16px }
  #prologue .join .questBody > :is(p,small,button,label:last-of-type:nth-of-type(odd)) { grid-column: 1 / -1 }
}
</style>
