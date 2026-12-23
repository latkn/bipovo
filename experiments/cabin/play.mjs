import { serve } from "./server.mjs";
import { spawn } from "node:child_process";
const { url, players, close } = await serve(14683);
let emptySince = Date.now();
const watch = setInterval(() => {
  if (players.size) emptySince = Date.now();
  if (Date.now() - emptySince > 120000) {
    clearInterval(watch);
    close();
  }
}, 5000);
console.log("Локальная изба", url);
for (const x of [0, 820]) {
  const child = spawn(
    process.env.EDGE_PATH || "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
    ["--app=" + url + "#" + x, "--window-position=" + x + ",70", "--window-size=820,580"],
    { stdio: "ignore", detached: true },
  );
  child.unref();
}
