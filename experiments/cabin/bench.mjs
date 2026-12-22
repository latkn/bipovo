import puppeteer from "puppeteer-core";
import { fileURLToPath } from "node:url";
import { setTimeout as wait } from "node:timers/promises";
import { execFileSync, execFile } from "node:child_process";
import { promisify } from "node:util";
import assert from "node:assert/strict";
import fs from "node:fs";

const local = (path) => fileURLToPath(new URL(path, import.meta.url));
const duration = Number(process.env.SAMPLE_MS || 12000);
const runs = Number(process.env.RUNS || 3);
const modes = (process.env.MODES || "dom,pixi,translate").split(",");
assert(modes.every((m) => ["dom", "pixi", "translate"].includes(m)));
const results = [];
const mib = (bytes) => Math.round(bytes / 1048576);
async function gpu3d(list) {
  if (process.platform !== "win32" || duration < 8000) return null;
  const ids = list
    .map((p) => p.id)
    .filter(Number.isInteger)
    .join("|");
  const command = String.raw`$ErrorActionPreference='Stop'
    $values=Get-Counter '\GPU Engine(*)\Utilization Percentage' -SampleInterval 1 -MaxSamples 5 -ErrorAction SilentlyContinue |
      ForEach-Object { ($_.CounterSamples | Where-Object InstanceName -Match '^pid_(${ids})_.*engtype_3d$' | Measure-Object CookedValue -Sum).Sum }
    if ($values.Count -eq 5) { [Console]::Write(($values | Measure-Object -Average).Average.ToString([cultureinfo]::InvariantCulture)) }`;
  try {
    const { stdout } = await promisify(execFile)("powershell.exe", ["-NoProfile", "-Command", command], {
      windowsHide: true,
      timeout: duration,
    });
    return stdout.trim() ? Number(stdout.trim()) : null;
  } catch {
    return null;
  }
}
function memory(list) {
  if (process.platform !== "win32") return null;
  const ids = list.map((p) => p.id).filter(Number.isInteger);
  const bytes = execFileSync(
    "powershell.exe",
    [
      "-NoProfile",
      "-Command",
      "(Get-Process -Id " +
        ids.join(",") +
        " -ErrorAction SilentlyContinue | Measure-Object WorkingSet64 -Sum).Sum",
    ],
    { windowsHide: true },
  );
  return mib(Number(bytes));
}

async function sample(mode, round) {
  const browser = await puppeteer.launch({
    executablePath: process.env.EDGE_PATH || "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
    headless: false,
    defaultViewport: { width: 904, height: 680 },
    ignoreDefaultArgs: ["--disable-background-timer-throttling", "--disable-renderer-backgrounding"],
    args: ["--mute-audio"],
  });
  try {
    const cdp = await browser.target().createCDPSession();
    const version = await browser.version();
    const info = await cdp.send("SystemInfo.getInfo");
    const gpu = info.gpu.auxAttributes.glRenderer;
    const blank = await browser.newPage();
    await blank.goto("about:blank");
    const page = await browser.newPage();
    await page.bringToFront();
    const tab = await page.createCDPSession();
    const issues = [];
    page.on("pageerror", (error) => issues.push(error.message));
    await page.setRequestInterception(true);
    page.on("request", (route) => {
      const url = new URL(route.url());
      if (["data:", "blob:"].includes(url.protocol)) return route.continue();
      if (url.origin !== "http://localhost:14642" || !/^\/[\w.-]+\.(js|css|html)$/.test(url.pathname))
        return route.abort();
      const contentType = { js: "application/javascript", css: "text/css", html: "text/html; charset=utf-8" }[
        url.pathname.split(".").pop()
      ];
      return route.respond({ contentType, body: fs.readFileSync(local("../../dist/studio" + url.pathname)) });
    });
    await page.goto("http://localhost:14642/index.html");
    if (mode === "pixi") await page.addScriptTag({ path: local("./node_modules/pixi.js/dist/pixi.min.js") });
    await page.addScriptTag({ path: local("./scene.js") });
    const fixture = await page.evaluate((mode) => openLab({ mode }), mode);
    await page.evaluate(() => {
      window.labVisibilityChanges = 0;
      document.addEventListener("visibilitychange", () => window.labVisibilityChanges++);
    });
    console.log(mode, round, version, gpu, fixture);
    await wait(1000);
    if (!round) await page.screenshot({ path: local("../../.tmp-lab-" + mode + ".png") });
    await tab.send("Performance.enable");
    async function read() {
      const { processInfo } = await cdp.send("SystemInfo.getProcessInfo");
      const { metrics } = await tab.send("Performance.getMetrics");
      const view = await page.evaluate(() => ({
        hidden: document.hidden,
        frames: lab.count(),
        changes: window.labVisibilityChanges,
      }));
      return {
        ...view,
        processInfo,
        t: performance.now(),
        ...Object.fromEntries(metrics.map((m) => [m.name, m.value])),
      };
    }
    for (const phase of ["idle", "moving", "hidden", "resumed"]) {
      if (phase === "moving") await page.evaluate(() => lab.setMoving(true));
      let a, b, gpuLoad;
      for (let attempt = 0; attempt < 4; attempt++) {
        await (phase === "hidden" ? blank : page).bringToFront();
        await wait(2500);
        a = await read();
        if (a.hidden !== (phase === "hidden")) continue;
        gpuLoad = phase === "resumed" ? null : gpu3d(a.processInfo);
        await wait(phase === "resumed" ? 1500 : duration);
        b = await read();
        if (a.hidden === b.hidden && a.changes === b.changes) break;
        console.warn("Discarded sample after visibility change", phase);
        b = null;
      }
      assert(b, "Visibility mismatch: " + phase);
      const seconds = (b.t - a.t) / 1000;
      const cpu = (type) =>
        (b.processInfo
          .filter((p) => !type || p.type === type)
          .reduce((sum, p) => {
            const prior = a.processInfo.find((q) => q.id === p.id);
            return sum + (prior ? p.cpuTime - prior.cpuTime : 0);
          }, 0) *
          100) /
        seconds;
      const fps = (b.frames - a.frames) / seconds;
      if (phase === "hidden" || phase === "idle") assert.equal(fps, 0);
      else assert(fps > 0);
      const row = {
        mode,
        round,
        phase,
        seconds,
        cpu: cpu(),
        gpuProcessCpu: cpu("GPU"),
        fps,
        task: ((b.TaskDuration - a.TaskDuration) * 100) / seconds,
        heap: mib(b.JSHeapUsedSize),
        workingSet: memory(b.processInfo),
        gpu3d: await gpuLoad,
        version,
        gpu,
      };
      results.push(row);
      console.log(phase, "CPU", row.cpu.toFixed(2), "fps", fps.toFixed(1), "MiB", row.workingSet);
      fs.writeFileSync(
        local("../../.tmp-cabin-" + modes.join("-") + ".json"),
        JSON.stringify(results, null, 2),
      );
    }
    assert.deepEqual(issues, []);
  } finally {
    await browser.close();
  }
}
for (let n = 0; n < runs; n++) {
  for (let i = 0; i < modes.length; i++) await sample(modes[(i + n) % modes.length], n);
}
