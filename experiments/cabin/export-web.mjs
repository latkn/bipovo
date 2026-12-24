import { art, effects, sounds } from "../../scripts/air-assets.mjs";
import fs from "node:fs";
import "../../scripts/bipovo-export.mjs";
const read = (name) =>
  fs.readFileSync(
    new URL(
      name.startsWith("../../")
        ? name
        : name.startsWith("node_modules/")
          ? "../../" + name
          : "../../src/game/pixi/" + name,
      import.meta.url,
    ),
    "utf8",
  );
const scripts = [
  "node_modules/pixi.js/dist/pixi.min.js",
  "silhouette.js",
  "contact.js",
  "actors.js",
  "tabby.js",
  "village.js",
  "web.js",
];
const content = scripts
  .map(
    (file) =>
      "<script>" +
      read(file).replace(/<\/script/gi, "<\\/script") +
      "</script>",
  )
  .join("\n");
const page = read("../../release/preview/Bipovo.html")
  .replace(/<title>[^<]*<\/title>/, "<title>Бипово · Стол 04</title>")
  .replace(
    "<head>",
    '<head><script>if(!location.hash)history.replaceState(null,"","#map")</script>',
  )
  .replace("</head>", () => "<style>" + read("web.css") + "</style></head>")
  .replace("</body></html>", () => content + "</body></html>");
if (!page.includes("new PIXI.Application()"))
  throw Error("Missing PixiJS renderer");
fs.writeFileSync("release/preview/Bipovo-Pixi.html", page);
console.log("release/preview/Bipovo-Pixi.html");

// Local preview uses the same scene code and original inventory in every room.
const air = (name) => read("../../preview/air" + name);
const menu = air(".js").split(" let until=")[0] + "})();";
const demo = effects.replace(
  "return function fly(",
  "window.resetExample=()=>{for(const effect of effects)effect.room=-1};return function fly(",
);
const integrated = page
  .replace(
    "</head>",
    () =>
      "<style>" +
      air(".css") +
      air("-play.css") +
      ".playDock{left:auto;right:12px}.playDock div{right:0;max-height:70vh;overflow:auto}body:has(#town:not([hidden])) .playDock{display:none}@media(max-width:870px){.playDock{bottom:auto;top:80px}.playDock div{top:calc(100% + 6px);bottom:auto}}</style><script>" +
      art +
      "\n" +
      air("-detail.js") +
      "</script></head>",
  )
  .replace(
    "</body>",
    () =>
      "<script>" +
      [sounds, air("-play.js"), demo, menu].join("\n") +
      "</script></body>",
  )
  .replace("</head>", () => "<style>" + read("evening.css") + "</style></head>")
  .replace('class="studio"', 'class="studio evening"')
  .replace(
    "</head>",
    () => "<script>" + read("evening.js") + "</script></head>",
  )
  .replace('mock.deckMuted") === "yes"', 'mock.deckMuted") !== "no"');
fs.writeFileSync("release/preview/Bipovo-Cabins.html", integrated);
fs.writeFileSync("release/preview/Bipovo-Actors.html", integrated);
fs.writeFileSync("release/preview/Bipovo-Village-Pixi.html", integrated);
// Only this isolated preview guarantees the first win.
const jackpot = integrated
  .replace('history.replaceState(null,"","#map")','history.replaceState(null,"","#music")')
  .replace('"bipovo.rooms.v1"', '"bipovo.jackpot.demo.v1"')
  .replace('window.boardTown || "demo"', '"jackpot-preview"')
  .replace("window.demoProps();", `window.demoProps();
    const desk=layout(me.room);
    if(!desk.objects.some(o=>o.id===602)){
      desk.objects.push({id:602,x:50,y:68});
      renderDecor();
    }`)
  .replace("const reelTimes =", "let firstWin=true;const reelTimes =")
  .replace("const result = Math.floor(\n          Math.random() * (dailyType(id)", "const result = id===602 && firstWin ? (firstWin=false,124) : Math.floor(\n          Math.random() * (dailyType(id)");
if(!jackpot.includes("firstWin=false"))throw Error("Missing demo spin");
fs.writeFileSync("release/preview/Bipovo-Jackpot.html", jackpot);
// A separate fixture. The regular village keeps its random stock and odds.
const deskDemo = jackpot
  .replace("function dailyType(id) {","window.deskType=dailyType;function dailyType(id) {")
  .replace("function syncFootball(next){","window.deskBall=syncFootball;function syncFootball(next){")
  .replace("bipovo.jackpot.demo.v1", "bipovo.desk.check.v2")
  .replace("jackpot-preview", "desk-check-v2")
  .replace("if(!desk.objects.some(o=>o.id===602)){",`
    if(!desk.deskCheck){
      desk.deskCheck=true;
      const daily=type=>Array.from({length:48},(_,i)=>200+i).find(id=>window.deskType(id)===type);
      desk.objects=desk.objects.filter(o=>[110,111].includes(o.id));
      desk.slots=desk.slots?.map(i=>[110,111].includes(i)?i:null);
      for(const [i,id] of [3,5,4,104,108,101,602,daily(7),daily(9),1103].entries())
        desk.objects.push({id,x:6+(i%5)*18+(i>4?7:0),y:i>4?85:31});
      desk.ballSpot={x:56,y:48};
      window.deskBall({room:me.room,from:null,rev:0});
      renderDecor();
    }
    if(!desk.objects.some(o=>o.id===602)){`);
fs.writeFileSync("release/preview/Bipovo-Desk.html",deskDemo);
const frog = integrated
  .replace('history.replaceState(null,"","#map")','history.replaceState(null,"","#music")')
  .replace('"bipovo.rooms.v1"', '"bipovo.frog.demo.v1"')
  .replace('window.boardTown || "demo"', '"frog-preview"')
  .replace("window.demoProps();", `window.demoProps();
    if(!rooms.some((_,i)=>layout(i).objects?.some(o=>o.id===605))){
      layout(me.room).objects.push({id:605,x:60,y:62});
      saveRooms();
      renderDecor();
    }`);
fs.writeFileSync("release/preview/Bipovo-Frog.html", frog);
const plane = integrated
  .replace('history.replaceState(null,"","#map")','history.replaceState(null,"","#music")')
  .replace('"bipovo.rooms.v1"', '"bipovo.plane.demo.v1"')
  .replace('window.boardTown || "demo"', '"plane-preview"')
  .replace('const postLab = postParams.has("post");','const postLab = true;')
  .replace('const to = pool[randomInt(pool.length)];','const to = (from+1)%rooms.length;')
  .replace("window.demoProps();", `window.demoProps();
    const origin=layout(me.room),destination=layout((me.room+1)%rooms.length);
    destination.objects??=[];
    if(!origin.objects.some(o=>o.id===1103))origin.objects.push({id:1103,x:30,y:68});
    for(const [id,x] of [[100,22],[104,76]]){
      if(!destination.spent?.includes(id)&&!destination.objects.some(o=>o.id===id))
        destination.objects.push({id,x,y:65});
    }
    saveRooms();renderDecor();`);
fs.writeFileSync("release/preview/Bipovo-Plane.html", plane);
const throwDesk = integrated
  .replace('history.replaceState(null,"","#map")','history.replaceState(null,"","#music")')
  .replace('"bipovo.rooms.v1"', '"bipovo.throw.demo.v1"')
  .replace('window.boardTown || "demo"', '"throw-preview"')
  .replace("window.demoProps();", `window.demoProps();
    const desk=layout(me.room);
    const today=new Date().toDateString();
    const key="bipovo.crater."+JSON.stringify(["throw-preview",me.room]);
    if(JSON.parse(localStorage.getItem(key)||"null")?.day!==today){
      localStorage.setItem(key,JSON.stringify({day:today,x:.5}));
      for(const [id,x] of [[100,31],[104,71],[112,85]]){
        if(!desk.objects.some(o=>o.id===id)&&!desk.spent?.includes(id))
          desk.objects.push({id,x,y:48});
      }
      saveRooms();
    }
    renderDecor();`);
fs.writeFileSync("release/preview/Bipovo-Throw.html", throwDesk);
const notesDemo = integrated
  .replace('history.replaceState(null,"","#map")','history.replaceState(null,"","#music")')
  .replace('"bipovo.rooms.v1"', '"bipovo.notes.demo.v1"')
  .replace('window.demoProps();',`window.demoProps();
    window.boardTown="note-reactions-demo";
    const noteKey="bipovo.sticky.v1."+window.boardTown+"."+me.room;
    const day=new Date().toLocaleDateString("sv-SE");
    if(JSON.parse(localStorage.getItem(noteKey)||"null")?.day!==day){
      localStorage.setItem(noteKey,JSON.stringify({day,notes:[
        {text:"До Нового года осталось 7 дней!",author:"Лера",color:0,done:false,reactions:[{by:"demo-1",kind:0},{by:"demo-2",kind:0}]},
        {text:"Я принёс мандарины. Разбирайте!",author:"Матвей",color:1,done:false,reactions:[{by:"demo-2",kind:1}]}
      ]}));
    }
    requestAnimationFrame(()=>document.querySelector(".boardProp")?.click());`);
fs.writeFileSync("release/preview/Bipovo-Notes.html",notesDemo);

// Keep the ordinary prototype and its saved desk separate from the evening demo.
const evening = page
  .replace(
    'localStorage.getItem("mock.deckMuted") === "yes"',
    'localStorage.getItem("mock.deckMuted") !== "no"',
  )
  .replace(
    "if(document.hidden||still.matches",
    "if(document.hidden||!document.hasFocus()||still.matches",
  )
  .replace("Бипово · Стол 04", "Бипово · Вечер у окна")
  .replace(
    /\["Коробка лапши",\[[^\]]+\]\]/,
    JSON.stringify([
      "Чай с лимоном",
      [
        "       ###",
        "      #yy#",
        " ###########",
        " #bbbbbooyy#",
        " ##############",
        " #wwwwwwwws#ww#",
        " #wwrwrwwws# s#",
        " #wwrrrwwws#ws#",
        " #wwwrwwwws###",
        " #wwwwwwwws#",
        "  #sssssss#",
        "   #######",
      ],
    ]),
  )
  .replace(
    "  paintedLayout=d;",
    `  view.parentElement.classList.toggle("evening",me.room===1);
  if(me.room===1 && !d.eveningReady){
    d.eveningReady=true;
    for(const [id,x,y] of [[107,61,72],[108,82,42],[100,39,58]])
      if(!d.objects.some(o=>o.id===id))d.objects.push(placed(id,x,y));
  }
  paintedLayout=d;`,
  )
  .replace("</head>", () => "<style>" + read("evening.css") + "</style></head>")
  .replace(
    "</head>",
    () => "<script>" + read("evening.js") + "</script></head>",
  );
if (!evening.includes("d.eveningReady") || !evening.includes("Чай с лимоном"))
  throw Error("Missing evening props");
fs.writeFileSync("release/preview/Bipovo-Evening.html", evening);
