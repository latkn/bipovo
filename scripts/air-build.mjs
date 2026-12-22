import {art,effects,sounds} from "./air-assets.mjs";
import fs from "node:fs";
const read=f=>fs.readFileSync(f,"utf8");
export function installAir(dir){
 const patch=(file,changes)=>{
   let s=read(dir+file);
   for(const [a,b] of changes){
     if(!s.includes(a))throw Error(file+": missing "+a);
     s=s.replace(a,()=>b);
   }
   fs.writeFileSync(dir+file,s);
 };
 patch("panel3.js",[
   ["const ids=[...dailyStock()", "const ids=[...(window.airRoom?.()?[199]:[]),...dailyStock()"],
   ["function itemName(id){",'function itemName(id){if(id===199)return "Диктофон";'],
   ["function art(id){","function art(id){if(id===199)return window.tapeArt();"],
   ["isDaily(o.id)||o.id>=100","o.id===199||isDaily(o.id)||o.id>=100"],
   ["if (id === 106) el.onclick = camera;", "if(id===199)el.onclick=()=>window.openRecorder();if (id === 106) el.onclick = camera;"]
 ]);
 patch("panel2.js",[["function start() {","function start() {if(window.airRecording?.())return;"]]);
 const css=read("preview/air.css")+read("src/air.css")+read("preview/air-play.css");
 patch("index.html",[["</style>",css+"</style>"],["</body>",'<script src="air.js"></script></body>']]);
 const play=read("preview/air-play.js").replace(/ let example=0;[\s\S]*?(?= return \{buttons,mine)/,"");
 const files=["src/air-recorder.js","src/air-listeners.js","src/air.js"];
 fs.writeFileSync(dir+"air.js",[art,read("preview/air-detail.js"),sounds,play,effects,...files.map(read)].join("\n;\n"));
}