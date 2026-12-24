import fs from "node:fs";
const read=p=>fs.readFileSync(p,"utf8");
export function workshop(base){
const out="release/preview/";
const original=read("src/studio.svg");
const clean=original.replace(/<path d="M0 0h18[^>]+>/,'').split('<g stroke="#224f43"')[0]+"</svg>";
const data=s=>Buffer.from(s).toString("base64");
let html=base.replaceAll(data(original),data(clean));
if(!html.includes(data(clean)))throw Error("studio background missing");
const js=(read("src/game/cabin.js")+"\n"+read("preview/workshop.js").replace("function customToy(){",()=>read("preview/print-view.js")+"\n"+read("preview/printer.js")+"\nfunction customToy(){")).replace(/\r\n/g,"\n");
html=html.replace('roomScene(i) + "<strong>" + esc(symbols[i]===["🏡","🚀","🍕"][i]?rooms[i]:roomLabel(i))','"<strong>" + esc(rooms[i])').replace('</style>',()=>read("preview/workshop.css")+read("preview/printer.css")+read("preview/print-view.css")+'</style>')
.replace('</body>',()=>'<script>'+js+'</script></body>')
.replace('case "room":','case "room":\n      if(+n===me.room)break;')
.replace('    manage();\n  };','    saveRooms(); manage();\n  };')
.replace('case "manage":','case "furnish": if(!$("chestBox"))window.playCabinEffect?.("chest"); furnish(); break;\n    case "deck": window.playCabinEffect?.("cassette"); deck(); break;\n    case "archive": archiveMenu(); break;\n    case "manage":')
.replace('action("invite", "people",','action("furnish","paint","Обустроить кабинет",esc(rooms[me.room])) + action("archive","downloadGrid","Копия офиса","Сохранить или восстановить оформление") + action("invite", "people",')
.replace('Изменения в макете действуют до перезагрузки страницы.','Оформление сохраняется на этом устройстве.')
.replace('tx = true;\n  document','tx = true;\n  mixMusic();\n  document')
.replace('  miniEvent = { kind, name: p.name };','  miniEvent = { kind, name: p.name };mixMusic();')
.replaceAll('miniEvent = null;', 'miniEvent = null; if(window.workshopReady)mixMusic();')
.replace('    "<h3>Офис</h3>" +','    "<h3>Офис</h3>" + action("furnish","paint","Обустроить кабинет",esc(rooms[me.room])) +')
.replace('"<h3>Офис</h3>" +\n      action(', '"<h3>Офис</h3>" + action("furnish","paint","Обустроить кабинет",esc(rooms[me.room])) +\n      action(')
.replace('  $("popup").classList.remove("personal");','  $("popup").classList.remove("personal","atelier");');
return html;
}
if(!process.env.EFIR_DESKTOP_BUILD)fs.writeFileSync("release/preview/EFIR-workshop.html",workshop(read("release/preview/EFIR-simple.html")));
