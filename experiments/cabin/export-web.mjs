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
