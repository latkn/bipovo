import fs from "node:fs";
const read = (file) => fs.readFileSync(file, "utf8");
const lab = "experiments/cabin/";
const online = process.argv.includes("--online");
const studio = "dist/studio/";
const js = (file) => "<script>" + read(file).replace(/<\/script/gi, "<\\/script") + "</script>";
const room = read(studio + "index.html")
  .replace(
    '<link rel="stylesheet" href="scene.css">',
    () => "<style>" + read(studio + "scene.css") + "</style>",
  )
  .replace(/<script src="([\w.-]+)"><\/script>/g, (_, name) => js(studio + name))
  .replace(
    "</body>",
    () =>
      js(lab + "node_modules/pixi.js/dist/pixi.min.js") +
      js(lab + "scene.js") +
      '<script>openLab({mode:"dom",native:true}).then(()=>parent.startCabin(window))</script></body>',
  );
const out = online ? "release/preview/Bipovo-Online.html" : "release/preview/Bipovo-Physics.html";
fs.mkdirSync("release/preview", { recursive: true });
fs.writeFileSync(
  out,
  read(lab + "physics.html").replace(
    "<!--scripts-->",
    () =>
      js(lab + (online ? "online.js" : "node_modules/matter-js/build/matter.min.js")) +
      js(lab + "physics.js") +
      '<script>document.querySelector("iframe").srcdoc=' +
      JSON.stringify(room).replaceAll("<", "\\u003c") +
      "</script>",
  ),
);
console.log(out);
