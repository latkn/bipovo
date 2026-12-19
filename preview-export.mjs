import fs from "node:fs";
const file = (p) => fs.readFileSync("preview/" + p, "utf8");
const url = (p) =>
  "data:" +
  (p.endsWith(".svg")
    ? "image/svg+xml"
    : p.endsWith(".png")
      ? "image/png"
      : "font/woff2") +
  ";base64," +
  fs.readFileSync("preview/" + p).toString("base64");
const css = file("studio.css")
  .replace("url(cute.png)", () => "url(" + url("cute.png") + ")")
  .replace("url(retro.png)", () => "url(" + url("retro.png") + ")")
  .replace("url(status.png)", () => "url(" + url("status.png") + ")")
  .replace(
    /url\(\s*["']?(\.\.\/[^"')]+)["']?\s*\)/g,
    (_, p) => 'url("' + url(p) + '")',
  );
export const html = file("index.html")
  .replace(
    '<script src="packs.js"></script>',
    () => "<script>" + file("packs.js") + "</script>",
  )
  .replace(/<link[^>]*studio\.css[^>]*>/, () => "<style>" + css + "</style>")
  .replace(
    /<script src="studio\.js"><\/script>/,
    () => "<script>" + file("studio.js") + "</script>",
  )
  .replaceAll("radio.png", url("radio.png"));
if(!process.env.EFIR_DESKTOP_BUILD){
fs.mkdirSync("release/preview", { recursive: true });
fs.writeFileSync(
  "release/preview/EFIR.html",
  html.replace(
    "</body>",
    () =>
      '<template id="font-license">' +
      fs
        .readFileSync(
          "node_modules/@fontsource-variable/manrope/LICENSE",
          "utf8",
        )
        .replaceAll("<", "&lt;") +
      "</template></body>",
  ),
);

fs.copyFileSync("release/preview/EFIR.html", "release/preview/EFIR-retro.html");

fs.copyFileSync("release/preview/EFIR.html", "release/preview/EFIR-mochi.html");

fs.copyFileSync("release/preview/EFIR.html", "release/preview/EFIR-packs.html");

}
