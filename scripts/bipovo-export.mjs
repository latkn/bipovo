import {tableFeatures,toyClips} from "./table-build.mjs";
import fs from "node:fs";
process.env.EFIR_DESKTOP_BUILD = "1";
const { html } = await import("./preview-export.mjs");
const { workshop } = await import("./workshop-export.mjs");
const read = (f) => fs.readFileSync("preview/" + f, "utf8");
const out = "release/preview/";
fs.mkdirSync(out, { recursive: true });
const icon = read("bipovo.svg");
import { villagePage } from "./village-build.mjs";
import { simplifySettings } from "./village-settings.mjs";
const page = simplifySettings(villagePage(workshop(html)).replaceAll("\r\n","\n"))
  .replace(
    /case "invite":[\s\S]*?case "policy":/,
    'case "invite":close();window.openBipPost();break;case "policy":',
  )
  .replace(
    "function guest(){return me.room===1",
    'function guest(){return team.some(p=>p.name==="Матвей"&&p!==me)&&me.room===1',
  )
  .replace(
    "const dj=i===1",
    'const dj=team.some(p=>p.name==="Матвей"&&p!==me)&&i===1',
  )
  .replace('"Отошёл · слушает"', '"Нет за ПК · слушает"')
  .replace('"Отошёл"', '"Нет за ПК"')
  .replace(
    /Это интерактивный макет\.[^<]+/,
    "В макете микрофон работает только при выборе живой волны и удержании кнопки.",
  )

  .replace(
    /  const listeners = team\.filter\(listening\);\s+const names = listeners\.map.*?;\n/,
    "",
  )
  .replace(
    /        : names\s+\? ""[\s\S]*?\$\("ptt"\)\.disabled = silent\(me\) \|\| !!me\.away \|\| !names;/,
    '        : "";\n  $("ptt").disabled = silent(me) || !!me.away;',
  )
  .replace(/: !names\s+\? "Передача недоступна"\s+: hall/, ": hall")
  .replaceAll(
    'action("furnish","paint","Обустроить кабинет",esc(rooms[me.room])) +',
    "",
  )
  .replaceAll("Копия офиса", "Копия деревни")
  .replaceAll("Восстановить офис", "Восстановить деревню")
  .replaceAll("Карта Бипово", "Деревня Бипово")
  .replaceAll("Весь офис", "Вся деревня")
  .replaceAll("Всему офису", "Всей деревне")
  .replaceAll("<h3>Офис</h3>", "<h3>Деревня</h3>")
  .replaceAll("Управление офисом", "Управление деревней")
  .replace(
    "</style>",
    () =>
      read("mixer.css") +
      fs.readFileSync("src/house-icons.css", "utf8") +
      read("controls.css") +
      read("cat.css") +
      read("pocket.css") +
      read("greeting.css") +
      read("output.css") +
      read("holiday.css") + read("resume.css") + read("atlas.css") +
      "</style>",
  )
  .replace(
    /tool\("mute", silent\(me\).*?\+\s+tool\("mini"(?=, "widget")/,
    'tool("quickAudio", silent(me) ? "mute" : "audio", "Настройки звука") + tool("mini"',
  )
  .replace(
    'case "sound":',
    'case "quickAudio": window.openQuickAudio();break;case "sound":',
  )
  .replace(
    /'<label class="field">Громкость<input id="vol"[\s\S]*?<div class="keySettings">/,
    'window.gameVoice() + \'<div class="keySettings">',
  )
  .replace(
    /\$\("vol"\).oninput = \(e\) => \{[\s\S]*?\n  \};/,
    "window.bindGameVoice();",
  )
  .replace(
    "function mixMusic(){",
    () => read("mixer.js") + "\nfunction mixMusic(){",
  )
  .replace(
    "playing===me.room&&!silent(me)&&(!me.away||awayReceiver(me))",
    "playing===me.room&&!mutedHere&&!stopped(me)",
  )
  .replace(
    'document.body.classList.toggle("deckBeat",audible&&volumeLevel>0||hostRoom===me.room)',
    'document.body.classList.toggle("deckBeat",guest()||hostRoom===me.room)',
  )
  .replace(
    /  mixMusic\(\);\s*}\s*const chestOpen/,
    "  mixMusic();attachLamp();\n}\nconst chestOpen",
  )
  .replace('if($("deckPanel"))deck();', "")
  .replace(
    'if($("deckPanel"))$("deckHint").textContent',
    'if($("deckHint"))$("deckHint").textContent',
  )
  .replace(
    /    controls=\(connected\?[\s\S]*?  \}else if\(hosting\)/,
    "    controls=musicControls();\n  }else if(hosting)",
  )
  .replace(
    /  if\(\$\("musicLevel"\)\)\$\("musicLevel"\).oninput=.*?;\r?\n/,
    '  if($("musicLevel")){bindLevel($("musicLevel"),true);syncLamp()}\n',
  )
  .replace(
    "Коллеги подключаются сами. В макете захвата звука нет.",
    "В макете захвата звука нет.",
  )
  .replace(
    'if($("streamSource"))$("streamSource").onchange=e=>selected[kind]=e.target.selectedIndex;',
    'if($("streamSource"))sourceDial($("streamSource"));',
  )
  .replace(
    'const inventoryKey="efir.workshop.rooms.v1";',
    'const goldDemo=new URLSearchParams(location.search).has("gold"),inventoryKey=new URLSearchParams(location.search).has("post")?"bipovo.post.preview.v1":new URLSearchParams(location.search).has("games")?"bipovo.games.preview.v1":new URLSearchParams(location.search).has("magic")?"bipovo.magic.preview.v1":new URLSearchParams(location.search).has("play")?"bipovo.play.preview.v1":goldDemo?"bipovo.gold.preview.v1":"bipovo.rooms.v1";',
  )
  .replace(
    "</body>",
    () =>
      "<script>" +
      read("bipovo.js") +
      ";" +
      read("cabin.js").replaceAll("Карта", "Деревня") +
      ";" +
      read("inventory.js") +
      ";" +
      read("start.js").replace("  function remember() {", () => read("atlas.js") + "\n  function remember() {").replace(
        'location.hash === "#map" ||',
        'location.hash === "#music" || location.hash === "#map" ||',
      ) +
      ";" +
      read("shelves.js") +
      ";" +
      fs.readFileSync("src/house-icons.js", "utf8") +
      ";" +
      fs
        .readFileSync("src/village-sounds.js", "utf8")
        .replace('$("toneAnchor")', '$("receiveAway")?.closest("label")')
        .replace('block.open = true;', 'block.open = false;')
        .replace("widgetOnly || restOnly || ", "")
        .replace('bridge("meow")', "window.petVillageCat()")
        .replace("!settings.meow || performance.now()", "performance.now()") +
      ";" +
      fs.readFileSync("src/no-tooltips.js", "utf8") +
      ";" +
      read("controls.js") +
      ";" +
      read("cat.js") +
      ";" +
      read("holiday.js") +
      ";" +
      read("greeting.js") + ";" + read("visits.js") +
      ";if(location.hash==='#music'){ $('prologue').hidden=true; $('town').inert=false; bipMap.home();bipMap.select(new URLSearchParams(location.search).has('rest')||new URLSearchParams(location.search).has('play')||new URLSearchParams(location.search).has('games')?0:1);bipMap.enter(false);if(new URLSearchParams(location.search).has('widget')){const opt=new URLSearchParams(location.search);sizeMode=['tiny','small'].includes(opt.get('widget'))?opt.get('widget'):'normal';mini.hidden=false;renderMini();if(opt.has('pause')){restMode='normal';syncMode();startDue(10);}}}" +
      "</script><template>" +
      fs
        .readFileSync(
          "node_modules/@fontsource-variable/manrope/LICENSE",
          "utf8",
        )
        .replaceAll("<", "&lt;") +
      "</template></body>",
  )
  // Согласуем названия после вставки всех экранов макета.
  .replace(
    'd.classList.toggle("restFull",full);',
    'd.classList.remove("personal");d.classList.toggle("restFull",full);',
  )
  .replace(
    "d.showModal();\n  d.scrollTop=0;",
    "window.breakView(active);d.showModal();\n  d.scrollTop=0;",
  )
  .replace(
    "nextNotice=missed?Date.now()+120000:0;",
    "let warned=missed;nextNotice=missed?Date.now()+120000:0;",
  )
  .replace(
    '    placeNotice();\n    if(restMode==="normal"&&left<=0',
    'if(!warned&&left>0&&left<=10){warned=true;window.breakBell("prepare")}    placeNotice();\n    if(restMode==="normal"&&left<=0',
  )
  .replace(
    "function miniSignal(kind, p) {",
    'function miniSignal(kind,p){if(kind==="wave")return window.showVillageWave(p.name);',
  )
  .replace('me.mode === "open" ? 2400 : 200', 'me.mode === "open" ? 3000 : 200')
  .replaceAll("Кабинетов", "Изб")
  .replaceAll("Кабинеты", "Избы")
  .replaceAll("кабинеты", "избы")
  .replaceAll("Новый кабинет", "Новая изба")
  .replaceAll("Потом снова свой кабинет", "Потом снова своя изба")
  .replaceAll("свой кабинет", "свою избу")
  .replaceAll("этом кабинете", "этой избе")
  .replaceAll("кабинетов", "изб")
  .replaceAll("кабинете", "избе")
  .replaceAll("кабинета", "избы")
  .replaceAll("кабинет", "избу")
  .replaceAll("мой домик", "мою избу")
  .replaceAll('"Домик"', '"Изба"')
  .replaceAll("Комната на 15 человек", "Изба на 15 человек")
  .replaceAll("обычную комнату", "обычную избу")
  .replaceAll("всей комнаты", "всей избы");
const basePage = tableFeatures(page
  .replace("Выбери другой режим, чтобы продолжить.", "Нажми на таймер, чтобы продолжить.")
  .replace("</style>", () => read("props.css") + read("daily.css") + read("tricks.css") + read("party.css") + read("parcels.css") + read("status-hover.css") + read("football.css") + read("visits.css") + "</style>")
  .replace(
    "Object.assign(window,{workshopReady:true,",
    () =>
      read("props.js") +
      "\n" +
      read("daily.js") + "\n" + read("frog.js") +
      "\n" +
      read("gold.js") +
      "\n" +
      read("arcade.js") +
      "\n" +
      read("toy-sounds.js").replace("__FROG_MP3__",fs.readFileSync("preview/frog.mp3","base64")).replace('"__TOY_CLIPS__"',toyClips()) + "\n" + read("tricks.js") + "\n" + read("party-engine.js") + "\n" + read("party-art.js") + "\n" + read("party.js") + "\n" + read("mushroom.js") + "\n" + read("parcels.js") + "\n" + read("football.js") +
      "\nObject.assign(window,{workshopReady:true,",
  )
)
  .replace('inventoryKey=new URLSearchParams(location.search).has("post")?', 'inventoryKey=new URLSearchParams(location.search).has("visits")?"bipovo.visit.lab":new URLSearchParams(location.search).has("post")?')
  .replace('if(id===101) m.pos=freeSpot(ensure(layout(to)),to);',`
    if(id===101){
      const shoe=el.querySelector("svg").getBoundingClientRect();
      m.origin={x:shoe.left+shoe.width/2-table.left,bottom:shoe.bottom-table.top,width:shoe.width,large:el.classList.contains("giantToy")};
      m.pos=freeSpot(ensure(layout(to)),to);
      if(!silent(me)){fx??=window.villageAudio();if(fx.state==="suspended")void fx.resume()}
    }`)
  .replace('  if (!tx) toySound(k===3', '  if(k===3)return walkMushroom(m,incoming,area,track);\n  if (!tx) toySound(k===3')
  .replace('  if (postLab)\n    setTimeout', '  if (postLab || (id===101&&new URLSearchParams(location.search).has("visits")))\n    setTimeout')
  .replace('filter(id=>id!==102&&!taken.has(id)', 'filter(id=>id!==102&&(id!==101||!furniture.some(o=>o?.day===dayKey()&&o.objects?.some(t=>t.id===101)))&&!taken.has(id)')
  .replace("bipMap.enter(false);", "bipMap.enter(false);window.demoProps();")
  .replace(
    "window.demoProps();",
    "window.demoProps();window.prepareVisit?.();window.presentGold();window.playTable();window.trickTable();if(new URLSearchParams(location.search).has('presence')){bipMap.select(0);bipMap.enter(false);Object.assign(team[1],{away:true,onBreak:false,receiveAway:false});Object.assign(team[2],{away:true,onBreak:true,mode:'open'});Object.assign(team[3],{away:true,onBreak:false,mode:'open',receiveAway:true});draw();}if(new URLSearchParams(location.search).has('daily')||new URLSearchParams(location.search).has('post'))setTimeout(()=>window.furnish(),400);",
  )
  .replace('"В эфир · «" + esc(rooms[me.room]) + "»"', '"В эфир"')
  .replace('"Говорю · " + esc(rooms[me.room])', '"Говорю"')
  .replace(
    /(music=|ctx = |ctx \?\?= )new AudioContext\(\)/g,
    (match, prefix, offset) =>
      page.slice(offset - 8, offset) === "session."
        ? match
        : prefix + "window.villageAudio()",
  )
  .replace(
    "</head>",
    () => "<script>" + read("output.js") + "</script></head>",
  );
// The preview is parsed in stages. Keep layout measurable for the shelves
// and table, but expose only the finished scene after all inline scripts.
const routed = basePage
  .replace('<html lang="ru">','<html lang="ru" data-preview-loading>')
  .replace('</head>',`<style>
    html[data-preview-loading]{background:#191739}
    html[data-preview-loading] body{opacity:0!important;pointer-events:none}
  </style><script>
    document.addEventListener("DOMContentLoaded",()=>{
      document.documentElement.removeAttribute("data-preview-loading");
    },{once:true});
  </script></head>`)
  .replace(/<\/body>\s*<\/html>\s*$/i, () =>
  "<style>" + read("shared-breaks.css") + "</style><script>" +
  fs.readFileSync("src/shelf-alarm.js","utf8") + "\n" + read("shared-breaks.js") + "</script></body></html>");
fs.writeFileSync(out + "Bipovo-shared-breaks.html", routed
  .replaceAll("location.hash === \"#music\"", "true")
  .replace("if(location.hash==='#music')", "if(true)")
  .replace("bipMap.select(new URLSearchParams(location.search).has('rest')", "bipMap.select(true")
  .replaceAll("bipovo.lastDoor.v1","bipovo.sharedPreview.v1"));
const crowd = routed.replace('<html lang="ru"', '<html data-crowd lang="ru"');
for (const name of ["Bipovo"]) {
  fs.writeFileSync(out + name + ".html", routed);
  fs.writeFileSync(out + name + "-15.html", crowd);
  fs.writeFileSync(out + name + ".svg", icon);
}
fs.writeFileSync(out + "Bipovo-pause.html", '<!doctype html><meta charset="utf-8"><script>location.replace("Bipovo.html?widget=normal&paused#music")</script>');

fs.writeFileSync(out + "Bipovo-villages.html", routed);

fs.writeFileSync(out+"Bipovo-online.html",routed.replaceAll("Bipovo-villages.html","Bipovo-online.html").replaceAll("bipovo.preview.","bipovo.onlineSample.").replaceAll("bipovo.lastDoor.v1","bipovo.onlineDoor.v1"));

fs.writeFileSync(out+"Bipovo-window.html",'<!doctype html><meta charset="utf-8"><script>location.replace("Bipovo.html?cat&ball#music")</script>');
fs.writeFileSync(out+"Bipovo-ducks.html",'<!doctype html><meta charset="utf-8"><script>location.replace("Bipovo.html?post&test=1#music")</script>');
