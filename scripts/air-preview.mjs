import fs from "node:fs";
const read = f=>fs.readFileSync(f,"utf8");
const out="release/preview/";
import {art,effects as base,sounds} from "./air-assets.mjs";
const effects=base.replace("return function fly(", "window.resetExample=()=>{for(const effect of effects)effect.room=-1};return function fly(");
const html=read(out+"Bipovo.html")
  .replace("if(location.hash==='#music')","if(true)")
  .replace("bipMap.select(new URLSearchParams(location.search).has('rest')","bipMap.select(true")
  .replaceAll("bipovo.rooms.v1","bipovo.air.rooms")
  .replaceAll("bipovo.lastDoor.v1","bipovo.air.door")
  .replace("const live = p === me && tx;",'const live = p === me ? tx : p===window.demoSpeaker && !tx;')
  .replace('p===me?"__microphone":esc(p.id||"")','p===me?"__microphone":"demoSpeaker"')
  .replace("const ids=[...dailyStock()", "const ids=[199,...dailyStock()")
  .replace("function itemName(id){",'function itemName(id){if(id===199)return "Диктофон";')
  .replace("function art(id){","function art(id){if(id===199)return window.tapeArt();")
  .replace("if (id === 106) el.onclick = camera;", "if(id===199)el.onclick=()=>window.openRecorder();if (id === 106) el.onclick = camera;")
  .replace("function mixMusic(){","window.musicHostHere=()=>hostRoom===me.room;function mixMusic(){")
  .replace("if($(\"streamSource\"))sourceDial", "window.showAudience?.();if($(\"streamSource\"))sourceDial")
  .replace("</head>",()=>"<style>"+read("preview/air.css")+read("preview/air-play.css")+"</style><script>"+art+"\n"+read("preview/air-detail.js")+"</script></head>")
  .replace("</body>",()=>"<script>"+sounds+"\n"+read("preview/air-play.js")+"\n"+effects+"\n"+read("preview/air.js")+"</script></body>");
fs.writeFileSync(out+"Bipovo-air.html",html);

fs.writeFileSync(out+"Bipovo-dj.html",html.replace("renderDecor();talk();tick();","renderDecor();window.startDemoMusic();tick();").replace("window.musicHostHere=", "window.startDemoMusic=()=>{hostRoom=me.room;liveSource=sources[kind][0];mixMusic()};window.musicHostHere="));

fs.writeFileSync(out+"Bipovo-reactions.html",html.replace("function installThrows(", "window.throwDemo=true;function installThrows(").replace("renderDecor();talk();tick();","renderDecor();talk();tick();if(mini.hidden)run('mini');"));
