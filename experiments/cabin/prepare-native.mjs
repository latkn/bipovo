// Run from the repository root after npm run build. No changes to the production bundle.
import fs from "node:fs";
import path from "node:path";
const out = ".tmp-cabin-native";
const assets = path.join(out, "assets");
fs.mkdirSync(out, { recursive: true });
for (const f of fs.readdirSync("src-tauri")) {
  if (!["gen", "target"].includes(f)) fs.cpSync("src-tauri/" + f, path.join(out, f), { recursive: true });
}
fs.cpSync("dist", assets, { recursive: true });
const pixi = "experiments/cabin/node_modules/pixi.js/dist/";
fs.copyFileSync(pixi + "pixi.min.js", assets + "/pixi.js");
fs.copyFileSync(pixi + "packages/unsafe-eval.min.js", assets + "/pixi-csp.js");
fs.copyFileSync("experiments/cabin/scene.js", assets + "/lab.js");
function edit(name, fn) {
  const file = path.join(out, name);
  fs.writeFileSync(file, fn(fs.readFileSync(file, "utf8")));
}
edit("tauri.conf.json", (s) => {
  const c = JSON.parse(s);
  c.identifier = "app.efir.desktop.cabinlab";
  c.mainBinaryName = c.productName = "BipovoCabinLab";
  c.build.frontendDist = "assets";
  c.app.windows[0].title = "Bipovo Cabin Lab";
  c.bundle.active = false;
  return JSON.stringify(c, null, 2);
});
edit("Cargo.toml", (s) => s.replace('name="efir"', 'name="bipovo-cabin-lab"'));
edit("Cargo.lock", (s) => s.replace('name = "efir"', 'name = "bipovo-cabin-lab"'));
edit("src/main.rs", (s) =>
  s
    .replace('.app_name("EFIR")', '.app_name("BipovoCabinLab")')
    .replace("updates::install_pending(app.handle());", "")
    .replace("updates::background(app.handle().clone());", ""),
);
edit("src/integration.rs", (s) => s.replaceAll('"app.efir.desktop"', '"app.efir.desktop.cabinlab"'));
