import fs from "node:fs";
import { join } from "node:path";
import { Script } from "node:vm";

// These bundles are loaded directly from /studio/ in both languages.
const sharedScripts = ["cabin-pixi.js", "deck-capture.js"];

// Translate only bundled UI sources, before any user content is loaded.
// Never rewrite names, notes, invitations or incoming messages at runtime.
export function englishStudio(dir, version = JSON.parse(fs.readFileSync("package.json", "utf8")).version) {
  const dictionary = Object.assign({}, ...["game", "panel", "studio"].map(name =>
    JSON.parse(fs.readFileSync("src/" + name + "-en.json", "utf8").replaceAll("__VERSION__", version))));
  const chunks = /[А-ЯЁа-яё]+(?:[ ,.!?«»…:–—·%0-9()\/+-]+[А-ЯЁа-яё]+)*/g;
  const letters = fs.readFileSync("src/latin.json", "utf8");
  const target = join(dir, "en");
  fs.mkdirSync(target, {recursive:true});
  // Remove duplicate bundles left by older incremental builds.
  for (const file of sharedScripts) fs.rmSync(join(target, file), {force:true});
  for (const file of fs.readdirSync(dir)) {
    if (sharedScripts.includes(file) || !/\.(js|html)$/.test(file)) continue;
    const source = fs.readFileSync(join(dir, file), "utf8");
    const result = source.replace(chunks, part => dictionary[part] ?? part)
      .replaceAll('"Я"', '"Me"')
      .replaceAll('lang="ru"', 'lang="en"')
      .replace("function heading(title)", "Object.assign(glyphs,"+letters+");\nfunction heading(title)");
    if (file.endsWith(".js")) new Script(result, {filename:file});
    fs.writeFileSync(join(target, file), result);
  }
}
