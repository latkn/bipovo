import fs from "node:fs";
import { Script } from "node:vm";

// Translate only bundled UI sources, before any user content is loaded.
// Never rewrite names, notes, invitations or incoming messages at runtime.
export function englishStudio(dir) {
  const version = JSON.parse(fs.readFileSync("package.json", "utf8")).version;
  const dictionary = Object.assign({}, ...["game", "panel", "studio"].map(name =>
    JSON.parse(fs.readFileSync("src/" + name + "-en.json", "utf8").replaceAll("__VERSION__", version))));
  const chunks = /[А-ЯЁа-яё]+(?:[ ,.!?«»…:–—·%0-9()\/+-]+[А-ЯЁа-яё]+)*/g;
  const letters = fs.readFileSync("src/latin.json", "utf8");
  fs.mkdirSync(dir + "en", {recursive:true});
  for (const file of fs.readdirSync(dir).filter(name=>/\.(js|html)$/.test(name))) {
    const source = fs.readFileSync(dir + file,"utf8");
    const result = source.replace(chunks, part => dictionary[part] ?? part)
      .replaceAll('"Я"', '"Me"')
      .replaceAll('lang="ru"', 'lang="en"')
      .replace("function heading(title)", "Object.assign(glyphs,"+letters+");\nfunction heading(title)");
    if (file.endsWith(".js")) new Script(result, {filename:file});
    fs.writeFileSync(dir + "en/" + file, result);
  }
}
