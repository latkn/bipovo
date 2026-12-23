import fs from "node:fs";
import "../../scripts/bipovo-export.mjs";
const read = (name) => fs.readFileSync(new URL(name, import.meta.url), "utf8");
const scripts = [
  "node_modules/pixi.js/dist/pixi.min.js",
  "silhouette.js",
  "contact.js",
  "web.js",
];
const content = scripts
  .map((file) => "<script>" + read(file).replace(/<\/script/gi, "<\\/script") + "</script>")
  .join("\n");
const page = read("../../release/preview/Bipovo.html")
  .replace(/<title>[^<]*<\/title>/, "<title>Бипово · Стол 03</title>")
  .replace("<head>", '<head><script>if(!location.hash)history.replaceState(null,"","#map")</script>')
  .replace("</head>", () => "<style>" + read("web.css") + "</style></head>")
  .replace("</body></html>", () => content + "</body></html>");
if (!page.includes("new PIXI.Application()")) throw Error("Missing PixiJS renderer");
fs.writeFileSync("release/preview/Bipovo-Pixi.html", page);
console.log("release/preview/Bipovo-Pixi.html");
