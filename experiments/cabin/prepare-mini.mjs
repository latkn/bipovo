import fs from "node:fs";
export function prepareMini(out, lab, edit, write) {
  for (const size of ["normal", "small", "tiny"])
    fs.copyFileSync(
      ".tmp-mini-skins/" + size + ".rgba",
      out + "/" + size + ".rgba",
    );
  fs.copyFileSync(lab + "native_widget.rs", out + "/src/native_widget.rs");
  edit("src/main.rs", (s) =>
    s
      .replace("mod engine;", "mod native_widget;\nmod engine;")
      .replace(
        "            control,",
        "            control,native_widget::mini_frame,",
      )
      .replace(
        "            app.manage(peer::Network",
        "            native_widget::init(app.handle().clone());\n            app.manage(peer::Network",
      )
      .replace(
        'let existing = app.get_webview_window("widget");',
        "let existing = native_widget::exists();",
      )
      .replace("minimized, existing.is_some()", "minimized, existing")
      .replace(
        /    let \(width, height\) = match size [\s\S]*?\n    Ok\(\(\)\)\n\}/,
        `    if existing || op=="widget" || sync {
        let show=!existing || op=="widget-size";
        if !show {let _=app.emit_to("main","widget-release",());}
        native_widget::toggle(show,size.unwrap_or("normal"));
    }
    Ok(())
}`,
      )
      .replace(
        'a.get_webview_window("widget").is_none()',
        "!native_widget::exists()",
      ),
  );
  edit(
    "Cargo.toml",
    (s) =>
      s +
      '\n[dependencies.windows-sys]\nversion="0.61.2"\nfeatures=["Win32_Foundation","Win32_Graphics_Gdi","Win32_UI_WindowsAndMessaging","Win32_UI_HiDpi","Win32_System_LibraryLoader","Win32_UI_Input_KeyboardAndMouse"]\n',
  );
  edit("Cargo.lock", (s) =>
    s.replace(
      /(name = "bipovo-mini-lab"[\s\S]*?"uuid",)/,
      '$1\n "windows-sys 0.61.2",',
    ),
  );
  edit("src/App.tsx", (s) =>
    s.replace(
      '  void listen("widget-release"',
      `  void listen<string>("native-mini",({payload})=>window.dispatchEvent(new CustomEvent("mini-input",{detail:payload})));
  void listen("widget-release"`,
    ),
  );
  edit("src/studio.ts", (s) =>
    s.replace('"cabin-pixi.js"', '"cabin-pixi.js","native-mini.js"'),
  );
}
export function attachMini(dir, lab, edit, write, out) {
  edit(dir + "runtime.js", (s) =>
    s.replace(
      "  if(asleep)return;",
      "  window.miniTick?.({left,waiting,overdue,reminder,normal,shared:!!shared,paused:restMode==='paused',idle:e.away&&!shared&&!e.outside&&e.current===null,progress:e.idle_progress}); if(asleep)return;",
    ),
  );
  if (
    !fs
      .readFileSync(out + "/" + dir + "runtime.js", "utf8")
      .includes("window.miniTick")
  )
    throw Error("Missing clock hook");
  const air = fs.readFileSync("dist/studio/air.js", "utf8");
  const effects = air
    .slice(
      air.indexOf("function installThrows("),
      air.indexOf("// Short-lived, outside the mini"),
    )
    .replace(
      "function installThrows(icons,seat,mini=false)",
      "function installNativeThrows(icons,host)",
    )
    .replace(
      / function locationOf\(p\)\{[\s\S]*?\n \}/,
      " const mini=true; function locationOf(){return host.location()}",
    )
    .replace(
      'ctx=layer.getContext("2d")',
      'ctx=layer.getContext("2d",{willReadFrequently:true})',
    )
    .replace('leaveTread(seat(f.to)?.querySelector("svg.machine"),f.sign);','host.tread={at:now,sign:f.sign};')
    .replaceAll("innerWidth", "host.w")
    .replaceAll("innerHeight", "host.h")
    .replaceAll("requestAnimationFrame(paint)", "host.next=paint")
    .replace("document.body.append(layer);", "host.layer=layer;")
    .replace("else layer.remove();", "else host.layer=null;")
    .replace("window.playLanding(f,f.from,effects)", "host.land(f,effects)")
    .replace("syncFaces(expressions);", "host.face=expressions.size>0;");
  if (
    !effects.includes("host.land(f,effects)") ||
    effects.includes("document.body.append(layer)")
  )
    throw Error("Reaction adapter mismatch");
  write(
    dir + "native-mini.js",
    "(()=>{\n" +
      effects +
      air.slice(
        air.indexOf(" const shieldArt="),
        air.indexOf(" function deflect("),
      ) +
      air.slice(
        air.indexOf(" function freeze(p,effects)"),
        air.indexOf(" function landed("),
      ) +
      fs.readFileSync(lab + "native-mini.js", "utf8") +
      "\n})();",
  );
}
