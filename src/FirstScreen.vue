<script setup lang="ts">
import {ref,watchPostEffect} from "vue";
import {brand,subtitle,starsSVG,landSVG,menuMusic} from "./village.js"
import logo from "../preview/bipovo.svg"
import "../preview/start.css";
const props=defineProps<{menu:boolean}>();
const panel=ref<HTMLElement>();
watchPostEffect(dispose=>{
 if(panel.value && props.menu){
   const el=panel.value;
   const stop=menuMusic(el);
   dispose(()=>{stop();el.querySelector("#menuTune")?.remove()})
 }
})
</script>
<template>
<div ref="panel" id="prologue" :data-stage="menu?'menu':'form'">
<div v-html="starsSVG"></div>
<div class="gameStage">
<template v-if="menu">
<h1><img :src="logo" alt=""/><span v-html="brand"/></h1>
<p class="tagline" v-html="subtitle"/>
</template>
<div :class="menu?'townArt':'farTown'" v-html="landSVG"></div>
<slot/>
</div>
</div>
</template>
<style>
#prologue {--card:#fff8df;--line:#b96c45;--muted:#533b4e;--ink:#392039;--green:#513a52; color-scheme:light}
#prologue .gameStage h1 span{display:flex}
#prologue .gameStage h1 img{height:auto}
#prologue svg:not(.stampIcon,.bitmap,.sky,.land){max-width:100%}
#prologue .gameStage .townArt svg,#prologue .gameStage .farTown svg{height:auto}
#prologue .savedOffice {display:flex;gap:8px;max-width:100%;margin:12px auto}
#prologue .savedOffice button{background:#463f6c;border:2px solid #8576a8;border-radius:4px;padding:8px 14px;overflow-wrap:anywhere;display:block}
#prologue .savedOffice small{color:#dcd6f6}
#prologue .join{display:block;text-align:left;max-width:100%;margin:auto}
#prologue .questBody{display:grid;gap:10px;padding:16px}
#prologue .questBody :is(input,select){width:100%;border:2px solid #9a5c4d;border-radius:4px;padding:8px;background:#fff9e8;color:#382344}
#prologue .quest p{font-size:13px;margin:0}
#prologue .quest h2{margin:auto;font-size:17px}
#prologue .gameStage .loadingTown{color:#ffebbb;text-align:center;background:#322849;padding:20px}
#prologue .loadingTown button{margin-left:10px}
#prologue #menuTune{color:#ffdf92;background:#373259}
#prologue #menuTune svg{width:100%;height:auto}
</style>
