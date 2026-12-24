// Build an isolated native lab using the real office, Rust clock and mini window.
import fs from "node:fs";
import { execFileSync } from "node:child_process";
import { build } from "vite";
import { prepareMini, attachMini } from "./prepare-mini.mjs";
const review = process.argv.includes("--review");
const reactions = review && process.argv.includes("--reactions");
const memory = reactions && process.argv.includes("--memory");
const nativeMini = review || process.argv.includes("--mini");
const out = review
    ? memory ? ".tmp-memory-review" : reactions ? ".tmp-reactions-review" : ".tmp-print-review"
    : nativeMini
      ? ".tmp-native-mini"
      : ".tmp-evening-native",
  lab = "experiments/cabin/";
const read = (f) => fs.readFileSync(f, "utf8");
const write = (f, s) => fs.writeFileSync(out + "/" + f, s);
const edit = (f, fn) => write(f, fn(read(out + "/" + f)));
const idle = (f) =>
  review
    ? read(f).replaceAll("\r\n", "\n")
    : execFileSync("git", ["show", "38b4b4d:" + f], { encoding: "utf8" });
fs.mkdirSync(out, { recursive: true });
for (const f of fs.readdirSync("src-tauri"))
  if (!["gen", "target"].includes(f))
    fs.cpSync("src-tauri/" + f, out + "/" + f, { recursive: true });
for (const f of ["src", "preview", "index.html", "vite.config.ts"])
  fs.cpSync(f, out + "/" + f, { recursive: true });
for (const f of [
  "src/App.tsx",
  "src/App.css",
  "src/Office.tsx",
  "src/radio.ts",
])
  write(f, idle(f));
write(
  "src/main.rs",
  idle("src-tauri/src/main.rs")
    .replace('.app_name("EFIR")', '.app_name("BipovoEveningLab")')
    .replace("updates::install_pending(app.handle());", "")
    .replace("updates::background(app.handle().clone());", "")
    .replace(
      "windows(&a, &e, end > 0);",
      "// No duplicate break windows in this lab.",
    )
    .replace(
      /"auto" => \{[\s\S]*?\n        \}/,
      '"auto" => return Ok(Value::Bool(false)),',
    ),
);
write(
  "src/integration.rs",
  idle("src-tauri/src/integration.rs")
    .replaceAll('"app.efir.desktop"', '"app.efir.desktop.eveninglab"')
    .replace(
      "let next = match keys.as_slice()",
      "let keys: Vec<String> = Vec::new(); let next = match keys.as_slice()",
    ),
);
for (const name of ["Cargo.lock", "Cargo.toml"])
  edit(name, (s) =>
    s.replace(/name\s*=\s*"efir"/, 'name = "bipovo-evening-lab"'),
  );
edit("tauri.conf.json", (s) => {
  const c = JSON.parse(s);
  c.identifier = "app.efir.desktop.eveninglab";
  c.mainBinaryName = c.productName = "BipovoEveningLab";
  c.build.frontendDist = "assets";
  c.app.windows[0].title = "Бипово · Вечер · Тестовая копия";
  c.bundle.active = false;
  return JSON.stringify(c, null, 2);
});
if (nativeMini) {
  for (const f of [
    "src/main.rs",
    "src/integration.rs",
    "Cargo.toml",
    "Cargo.lock",
    "tauri.conf.json",
  ])
    edit(f, (s) =>
      s
        .replaceAll("eveninglab", "rustminilab")
        .replaceAll("BipovoEveningLab", "BipovoMiniLab")
        .replaceAll("bipovo-evening-lab", "bipovo-mini-lab")
        .replace(/("title": ")[^"]+/, "$1Bipovo - Rust Mini Lab"),
    );
  prepareMini(out, lab, edit, write);
  if (review) {
    for (const f of ["src/main.rs", "src/integration.rs", "tauri.conf.json"])
      edit(f, (s) =>
        s
          .replaceAll("rustminilab", "printreview")
          .replaceAll("BipovoMiniLab", "BipovoPrintReview")
          .replaceAll("Rust Mini Lab", "Pixi Print Review"),
      );
    edit("src/native_widget.rs", (s) =>
      s.replaceAll("BipovoNativeMiniLab", "BipovoPrintReviewWidget"),
    );
    edit("src/integration.rs", (s) =>
      s.replace(
        "let m = app.global_shortcut();",
        "let keys: Vec<String> = Vec::new(); let m = app.global_shortcut();",
      ),
    );
    if (!read(out + "/src/main.rs").includes("native_widget::toggle("))
      throw Error("Missing native widget toggle");
  }
  if(reactions){
    for(const f of ["src/main.rs","src/integration.rs","src/native_widget.rs","tauri.conf.json"])
      edit(f,s=>s.replaceAll("printreview","reactionsreview")
        .replaceAll("BipovoPrintReview","BipovoReactionsReview")
        .replaceAll("Pixi Print Review","Reactions Review")
        .replace('const CURRENT: &str = "Bipovo";','const CURRENT: &str = "BipovoReactionsReview";'));
  }
  if(memory){
    for(const f of ["src/main.rs","src/integration.rs","src/native_widget.rs","tauri.conf.json"])
      edit(f,s=>s.replaceAll("reactionsreview","memoryreview").replaceAll("BipovoReactionsReview","BipovoMemoryReview").replaceAll("Reactions Review","Memory Review"));
    edit("src/main.rs",s=>s
      .replace("let _ = main.with_webview", 'if std::env::var_os("BIPOVO_MEMORY_BASELINE").is_some() { return; }\n    let report = main.clone();\n    let _ = main.with_webview')
      .replace("v.SetMemoryUsageTargetLevel(target))\n        };", '$&\n        let _ = report.eval(format!("window.__lowMemory={}", if _result.is_ok() {if paused {"true"} else {"false"}} else {"null"}));'));
  }
  if(review && process.argv.includes("--photos")){
    for(const f of ["src/main.rs","src/integration.rs","src/native_widget.rs","tauri.conf.json"])
      edit(f,s=>s.replaceAll("printreview","photoreview").replaceAll("BipovoPrintReview","BipovoPhotoReview").replaceAll("Pixi Print Review","Pixi Photo Review"));
  }
  if (process.argv.includes("--profile-cpu")) {
    for (const f of ["src/main.rs", "src/integration.rs", "tauri.conf.json"])
      edit(f, (s) =>
        s
          .replaceAll("rustminilab", "rustminicpu")
          .replaceAll("BipovoMiniLab", "BipovoMiniCpu")
          .replaceAll("Rust Mini Lab", "Mini CPU Lab"),
      );
    edit("src/native_widget.rs", (s) =>
      s.replaceAll("BipovoNativeMiniLab", "BipovoNativeMiniCpu"),
    );
  }
}
await build({
  root: out,
  publicDir: false,
  build: { outDir: "assets", emptyOutDir: true },
});
fs.cpSync("dist/studio", out + "/assets/studio", { recursive: true });
const tea = read("release/preview/Bipovo-Evening.html").match(
  /\["Чай с лимоном",\[[^\]]+\]\]/,
)[0];
for (const dir of ["assets/studio/", "assets/studio/en/"]) {
  if (!review)
    edit(dir + "panel3.js", (s) =>
      s
        .replace(/\["Коробка лапши",\[[^\]]+\]\]/, tea)
        .replace(
          "if(document.hidden||still.matches",
          "if(document.hidden||document.documentElement.classList.contains('scene-paused')||still.matches",
        )
        .replace(
          "  paintedLayout=d;",
          `  if(!widgetOnly && !restOnly){
    view.parentElement.classList.add("evening");
    if(!d.eveningReady && d.objects.every(o=>o.id===110||o.id<6)){
      d.eveningReady=true;
      for(const [id,x,y] of [[107,61,72],[108,82,42],[100,39,58]])d.objects.push(placed(id,x,y));
    }
  }
  paintedLayout=d;`.replace(
            "!widgetOnly && !restOnly",
            'document.documentElement.dataset.studio==="office"',
          ),
        ),
    );
  edit(dir + "runtime.js", (s) =>
    s
      .replace(
        "  window.paintBreakScreens(e);",
        '  const asleep=!widgetOnly&&!restOnly&&document.documentElement.classList.contains("scene-paused");\n  if(!asleep)window.paintBreakScreens(e);',
      )
      .replace("  prevTick = left;", "  prevTick = left;\n  if(asleep)return;"),
  );
  if (nativeMini) attachMini(dir, lab, edit, write, out);
}
