import {installAir} from "./air-build.mjs";
import { englishStudio } from "./studio-english.mjs";
import {installTable} from "./table-build.mjs";
import {simplifySettings} from "./village-settings.mjs";
import {villagePage} from "./village-build.mjs";
import fs from "node:fs";
process.env.EFIR_DESKTOP_BUILD = "1";
const { html } = await import("./preview-export.mjs");
const { workshop } = await import("./workshop-export.mjs");
const out = "public/studio/";
const version = JSON.parse(fs.readFileSync("package.json", "utf8")).version;
fs.mkdirSync(out, { recursive: true });

// Each edit moves one piece of the preview UI. An ambiguous match is just as
// unsafe as a missing one: it can leave a second shortcut handler behind.
function replaceOnce(source, pattern, label, replace) {
  let count = 0;
  const result = source.replaceAll(pattern, (...args) => {
    count++;
    return replace(...args);
  });
  if (count !== 1) throw Error(`Desktop settings: expected one ${label}, found ${count}`);
  return result;
}

function desktopSettings(source, settings) {
  // The desktop menu owns case colour bindings and update actions.
  source = replaceOnce(source, /function prefs\(\)\s*\{[\s\S]*?\n\}/g, "preview prefs()", () => settings);
  source = replaceOnce(source, /prefs\(\); \$\("caseColor"\)[^\n]*\$\("resetCase"\)[^\n]*/g,
    "preview case bindings", () => "prefs();");

  // On desktop the shortcut belongs to Application, separate from the mixer.
  return replaceOnce(source, /^function sound\(\) \{[\s\S]*?^\}/gm, "preview sound()", sound => {
    let markup, handlers;
    sound = replaceOnce(sound, /'<label class="field">Громкость<input id="vol"[\s\S]*?(<div class="keySettings">[^\n]*<\/div>)'(?=,)/g,
      "shortcut controls", (_, html) => {
        markup = html;
        return "window.gameVoice() ";
      });
    sound = replaceOnce(sound, /\$\("vol"\).oninput = \(e\) => \{[\s\S]*?\n  \};/g,
      "preview volume handler", () => "window.bindGameVoice();");
    sound = replaceOnce(sound, /  const capture = \$\("keyCapture"\)[\s\S]*?(?=  \$\("receiveAway"\)\.onchange)/g,
      "shortcut bindings", block => {
        handlers = replaceOnce(block, "roomKey = value;", "shortcut save", () => 'roomKey = value;bridge("key",value);');
        return "";
      });
    if (!handlers.includes("capture.onkeydown") || !handlers.includes('$("keyReset").onclick'))
      throw Error("Desktop settings: incomplete shortcut bindings");
    return 'function bindShortcut(){ $("content").insertAdjacentHTML("beforeend",' +
      JSON.stringify(markup) + ');\n' + handlers + '}\n' + sound;
  });
}

function buildStudio() {
  const read = file => fs.readFileSync(file, "utf8").replaceAll("\r\n", "\n");
  let app = simplifySettings(villagePage(workshop(html)).replaceAll("\r\n", "\n"));

  app=app.replaceAll('action("furnish","paint","Обустроить кабинет",esc(rooms[me.room])) +','')
    .replaceAll("Кабинет","Домик").replaceAll("кабинет","домик")
    .replaceAll("Домикы","Домики").replaceAll("домикы","домики")
    .replaceAll("Управление офисом","Управление городком")
    .replaceAll("<h3>Офис</h3>","<h3>Городок</h3>");
  const scripts = [];
  app = app.replace(/<script>([\s\S]*?)<\/script>/g, (_, s) => {
    scripts.push(s);
    return '<script src="panel' + scripts.length + '.js"></script>';
  });
  if (scripts.length !== 3) throw Error("Studio assets");
  const [packs, studio, decor] = scripts;
  fs.writeFileSync(
    out + "panel1.js",
    packs.replace(
      "imports.set(id, sheet);",
      "storePack(id,title,sheet,file.files[0]);imports.set(id, sheet);",
    ),
  );
  const panel = studio
      .replace(/  const listeners = team\.filter\(listening\);\s+const names = listeners\.map.*?;\n/,"")
      .replace(/        : names\s+\? ""[\s\S]*?\$\("ptt"\)\.disabled = silent\(me\) \|\| !!me\.away \|\| !names;/,'        : "";\n  $("ptt").disabled = silent(me) || !!me.away;')
      .replace(/: !names\s+\? "Передача недоступна"\s+: hall/,": hall")
      .replace(/tool\("mute", silent\(me\).*?\+\s+tool\("mini"(?=, "widget")/,'tool("quickAudio",silent(me)?"mute":"audio","Настройки звука")+tool("mini"')
      .replace('case "sound":','case "quickAudio": window.openQuickAudio();break;case "sound":')
      .replace("  box.innerHTML =",'  const waveNode=box.querySelector(".visitorWave");box.innerHTML =').replace("  positionSignal(box);","  if(waveNode)box.append(waveNode);positionSignal(box);")
      .replace('  $("desks").innerHTML = team','  const waveNode=$("desks").querySelector(".visitorWave");$("desks").innerHTML = team').replace('  renderMini();\n  const timer =','  if(waveNode)document.querySelector("#desks .myDevice")?.closest(".seat")?.append(waveNode);renderMini();\n  const timer =')
      .replace(
        /const team = \[[\s\S]*?const rooms = .*?;/,
        'const team=[me],rooms=["Общая"];',
      )
      .replace('name: "Миша"', 'name:"Я"')
      .replace('const symbols = ["🏡", "🚀", "🍕"];', 'const symbols=[""];')
      .replace(
        "badge(p.emoji) + esc(status(p))",
        '(p.badgeImage?"<img width=24 height=24 alt= src="+p.badgeImage+">":badge(p.emoji,p.pack)) + esc(status(p))',
      )
      .replace(
        "const live = p === me && tx;",
        "const live = p === me ? tx : !!p.speaking;",
      )
      .replace(
        '        name +\n        "</b><small>"',
        '        esc(name) +\n        "</b><small>"',
      )
      .replace("const name = i ? esc(p.name)", "const name = i ? p.name")
      .replace(
        'miniSignal("wave", p);\n      setTimeout',
        'bridge("wave",p.id);\n      setTimeout',
      )
      .replace(
        /function miniDemo\(\)[\s\S]*?\n\}/,
        "function miniDemo(){renderMini()}",
      )
      .replace(
        /function chooseMeter\(\)[\s\S]*?function stop\(\)/,
        "function disposeMeter(){}\nfunction stop()",
      )
      .replace("  if (useMic) void meter();", '  bridge("press",channel);')
      .replace("  tx = false;", '  bridge("release");tx = false;')
      .replace(
        /    action\(\s+"meterMode",[\s\S]*?\) \+\s+action\(/,
        "    action(",
      )
      .replace(
        '  if (me.mode !== "open") channel',
        '  sendProfile();if (me.mode !== "open") channel',
      )
      .replace(
        "    me.receiveAway = e.target.checked;",
        "    me.receiveAway = e.target.checked;sendProfile();",
      )
      .replace(
        /    case "demoLink":[\s\S]*?    case "policy":/,
        '    case "policy":',
      )
      .replace(
        '"<small>Оформление сохраняется на этом устройстве.</small>"',
        'action("leave","close","Мои деревни")',
      )
      .replace(
        /      "<small>Изменения в макете.*?,\n/,
        '      action("leave","close","Мои деревни"),\n',
      )
      .replace(
        "    rooms[i] = name;",
        '    if(roomIndex<0 && window.buildOnMap?.(name)){close()}else manage();bridge("roomSave",{index:roomIndex,name,emoji});return;\n    rooms[i] = name;',
      )
      .replace("В этих сессиях", "Активное время")
      .replace(
        "После четырёх сессий — длинный перерыв.",
        "После четырёх сессий стоит отдохнуть подольше.",
      )
      .replace("      me.room = +n;", '      bridge("move",+n);return;')
      .replace(
        '  const [op, n] = a.split(":");\n  stop();',
        '  const [op,n]=a.split(":");if(nativeAction(op,n))return;\n  stop();',
      )
      .replace(
        '  $("rooms")\n    .querySelector(".active")\n    .scrollIntoView',
        '  $("rooms").querySelector(".active")?.scrollIntoView',
      )
      .replace("    if (e.repeat || tx || heldKey) return;", "    return;")
      .replace(
        /function restMenu\(\)\{[^]*?\n\}/,
        "function restMenu(){}",
      )
      .replace(
        '    (active?btn("rest:done","К концу перерыва →"):"")',
        '    ""',
      )
      .replace(
        "  const end=Date.now()+seconds*1000;",
        "  return;\n  const end=Date.now()+seconds*1000;",
      )
      .replace(
        /function startDue\([\s\S]*?window.addEventListener\("resize",placeNotice\);/,
        "function startDue(){}",
      )
      .replace(
        '  .map((p) => (p === me ? "Ты" : p.name))',
        '  .map((p) => (p === me ? "Ты" : esc(p.name)))',
      )
      .replace(
        "function toggleRadio() {",
        "function toggleRadio() {queueMicrotask(sendProfile);",
      )
      .replace(
        "  if (day.date === new Date().toDateString()) return;",
        "  if(window.efirReady)return; if (day.date === new Date().toDateString()) return;",
      )
      .replace("      sizeMode=n;", '      bridge("size",n);sizeMode=n;')
      .replace("      mini.hidden=false;", "      mini.hidden=true;")
      .replace(
        "  const live = p === me && tx;",
        "  const live=p===me?tx:p.speaking;",
      );
  const settings = replaceOnce(read("src/game-settings.js"), "__VERSION__", "version placeholder", () => version);
  fs.writeFileSync(out + "panel2.js", desktopSettings(panel, settings));
  fs.writeFileSync(
    out + "panel3.js",
    decor
      .replace("return d.toDateString()", "return new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth(),d.getUTCDate())).toUTCString().slice(0,16)")
      .replace("if(d.day&&d.day!==dayKey()){","if(d.day===new Date().toDateString())d.day=dayKey();if(d.day&&d.day!==dayKey()){")
      .replace("для всех домиков макета", "для всех домиков")
      .replace(
        /const sources=[\s\S]*?function snapshot/,
        () =>
          read("src/deck-playout.js") + "\n" + read("src/studio-deck.js") + "\nfunction snapshot",
      )
      .replace(
        "function guest(){return me.room===1&&!layout(1).deckState}",
        "function guest(){return !!window.dj&&window.dj.id!==me.id}",
      )
      .replace(
        "if(previousRoom===1)stopTrack();",
        "if(previousRoom>=0)stopTrack();",
      )
      .replace(
        "if(hostRoom===me.room)hostRoom=-1;",
        'emitDeck({op:"dj",source:"",clear:true});',
      )
      .replace("if(playing===me.room)stopTrack();", "stopTrack();")
      .replace("♫ Матвей</span>", "♫ '+esc(window.dj?.name||\"\")+'</span>")
      .replace("  hostRoom=-1;stopTrack();", "  mixMusic();")
      .replace(
        "  rooms.length=symbols.length=0;furniture=[];",
        "  furniture=[];",
      )
      .replace("rooms.push(name);symbols.push(symbol);", "")
      // updatePanel paints once after applying the scene and roster together.
      .replace('  channel="room";draw();saveRooms();', "")
      .replace(
        'try{localStorage.setItem(inventoryKey,JSON.stringify(snapshot()))}catch{notice("Не удалось сохранить домик")}',
        "if(window.efirReady)sendScene(snapshot());",
      )
      .replace(
        /    case "matveyDemo":[\s\S]*?    case "exportOffice":/,
        '    case "exportOffice":',
      )
      .replace(/team.find\(p=>p.name==="Матвей"\).*?\n/, "")
      .replace(
        "Object.assign(window,{workshopReady:true,",
        "Object.assign(window,{snapshot,restore,validateOffice,musicSync,workshopReady:true,",
      )
      .replace(/try\{const data=localStorage.getItem\(inventoryKey\).*?\n/, "")
      .replace(
        'restore(data);close();notice("Офис восстановлен")',
        'bridge("import",data);close()',
      )
      .replace(
        "restore(backup);backup=null;",
        'bridge("import",backup);backup=null;',
      ),
  );
  for (const [file, markers] of Object.entries({
    "panel1.js": ["storePack(id"],
    "panel2.js": [
      'bridge("press"',
      'bridge("wave"',
      'bridge("roomSave"',
      'bridge("move"',
      "nativeAction(op,n)",
      "const team=[me]",
    ],
    "panel3.js": [
      "sendScene(snapshot())",
      'bridge("import"',
      "function musicSync()",
    ],
  })) {
    const source = fs.readFileSync(out + file, "utf8");
    for (const marker of markers)
      if (!source.includes(marker)) throw Error(file + " missing " + marker);
    if (/title="Открыть сундук|кабинетов макета|♫ Матвей/.test(source))
      throw Error("Preview strings in " + file);
  }

  const map=read("preview/bipovo.js").split("  let selected = 0;")[0]+read("src/village-map.js")+"\n})();";
  const shelf=read("preview/shelves.js").split("  const map = window.bipMap;")[0]+"\n})();";
  fs.writeFileSync(out+"village.js",[map,read("preview/cabin.js"),read("preview/inventory.js"),shelf].join("\n;\n"));

  fs.writeFileSync(out+"extras.js", [read("src/diagnostics.js").replaceAll("__VERSION__",version),read("src/house-icons.js")].join("\n;\n"));
  fs.writeFileSync(out+"sounds.js",read("src/village-sounds.js").replace("!settings.meow || ",""));
  fs.writeFileSync(out+"runtime.js",["src/studio-runtime.js","src/studio-guide.js","src/shelf-alarm.js","src/desktop-alarm.js"].map(f=>read(f)).join("\n;\n"));
  const additions=["src/no-tooltips.js","preview/output.js","src/desktop-mixer.js","preview/controls.js","src/desktop-greeting.js","src/desktop-rest.js","src/desktop-visits.js"];
  fs.writeFileSync(out+"features.js",additions.map(read).join("\n;\n").replace("bipovo.preview.output","bipovo.output")+';window.notifyOutput=id=>bridge("output",id);');
  fs.copyFileSync("src/desktop-cat.js",out+"cat.js");
  fs.writeFileSync(
    out + "index.html",
    app
      .replace("</body>", '<script src="village.js"></script><script src="extras.js"></script><script src="features.js"></script><script src="runtime.js"></script><script src="sounds.js"></script><script src="cat.js"></script></body>')
      .replace(
        "</style>",
        () => read("src/studio-runtime.css")+read("src/deck-motion.css")+read("src/house-icons.css")+["mixer","controls","pocket","greeting","cat","holiday","output","resume","shared-breaks"].map(n=>read("preview/"+n+".css")).join("\n") + "</style>",
      ),
  );
  for(const name of ["panel2.js","panel3.js","village.js","runtime.js","sounds.js","extras.js","index.html"]){
    const text=read(out+name)
      .replaceAll("Карта Бипово","Деревня Бипово").replaceAll("Карта","Деревня")
      .replaceAll("Весь офис","Вся деревня").replaceAll("Всему офису","Всей деревне")
      .replaceAll("Городок","Деревня").replaceAll("Управление городком","Управление деревней")
      .replaceAll("Копия офиса","Копия деревни").replaceAll("Восстановить офис","Восстановить деревню")
      .replaceAll("Домики","Избы").replaceAll("домики","избы").replaceAll("Домиков","Изб").replaceAll("домиков","изб")
      .replaceAll("Новый домик","Новая изба").replaceAll("Потом снова свой домик","Потом снова своя изба")
      .replaceAll("свой домик","свою избу").replaceAll("мой домик","мою избу").replaceAll("этом домике","этой избе")
      .replaceAll("домике","избе").replaceAll("домика","избы").replaceAll("домик","избу").replaceAll("Домик","Изба");
    fs.writeFileSync(out+name,text);
  }
}
buildStudio();

installTable(out);
installAir(out);
englishStudio(out, version);
fs.copyFileSync("src/deck-capture.js",out+"deck-capture.js");

// One local, CSP-compatible renderer shared by both office locales.
const scene = "src/game/pixi/";
const pixi = "node_modules/pixi.js/";
const read = file => fs.readFileSync(file, "utf8");
fs.writeFileSync(out + "cabin-pixi.js", [
  pixi + "dist/pixi.min.js",
  pixi + "dist/packages/unsafe-eval.min.js",
  ...["silhouette", "contact", "evening", "actors", "tabby", "village", "web"].map(name => scene + name + ".js"),
].map(read).join("\n;\n"));
fs.copyFileSync(pixi + "LICENSE", out + "pixi-license.txt");
const sceneStyles = ["web","evening"].map(name => read(scene+name+".css")).join("\n") + read("src/cursors.css");

// Each Tauri document has its own style nonce. Share a same-origin file
// between the standalone scene and the desktop shell instead of moving a style tag.
for (const dir of [out, out + "en/"]) {
  const file = dir + "index.html";
  const page = fs.readFileSync(file, "utf8");
  const styles = [...page.matchAll(/<style>([\s\S]*?)<\/style>/g)];
  if (styles.length !== 1) throw Error("Expected one scene stylesheet in " + file);
  fs.writeFileSync(dir + "scene.css", styles[0][1] + "\n" + sceneStyles);
  fs.writeFileSync(file, page.replace(styles[0][0], '<link rel="stylesheet" href="scene.css">'));
}
