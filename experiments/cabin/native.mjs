import puppeteer from "puppeteer-core";
import { spawn, execFile } from "node:child_process";
import { promisify } from "node:util";
import { setTimeout as wait } from "node:timers/promises";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const root = fileURLToPath(new URL("../../", import.meta.url));
const duration = Number(process.env.SECONDS_PER_SAMPLE || 10);
const modes = (process.env.MODES || "dom,pixi,translate").split(",");
const runs = Number(process.env.RUNS || 3);
const startRound = Number(process.env.START_ROUND || 0);
const rows = startRound
  ? JSON.parse(fs.readFileSync(path.join(root, ".tmp-native-results.json"), "utf8")).filter(
      (row) => row.round < startRound,
    )
  : [];
assert.equal(rows.length, startRound * modes.length * 4);
async function run(mode, round) {
  const port = 33000 + Math.floor(Math.random() * 8000);
  const child = spawn(path.join(root, "src-tauri/target/release/bipovo-cabin-lab.exe"), [], {
    windowsHide: true,
    env: { ...process.env, WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS: "--remote-debugging-port=" + port },
  });
  let browser, page;
  const control = (op) => page.evaluate((op) => window.__TAURI_INTERNALS__.invoke("control", { op }), op);
  try {
    for (let i = 0; i < 60 && !browser; i++) {
      await wait(250);
      assert.equal(child.exitCode, null, "Lab already running or failed");
      try {
        browser = await puppeteer.connect({ browserURL: "http://127.0.0.1:" + port, defaultViewport: null });
      } catch {}
    }
    assert(browser, "WebView2 not found");
    for (let i = 0; i < 40 && !page; i++) {
      page = (await browser.pages()).find((p) => p.url().includes("tauri.localhost"));
      if (!page) await wait(250);
    }
    assert(page);
    page.setDefaultTimeout(10000);
    page.on("pageerror", (e) => console.log("Scene error", e.message));
    page.on("console", (m) => {
      if (m.type() === "error") console.log(m.text().slice(0, 200));
    });
    await page.waitForSelector("#prologue .bareKey, #village");
    if (await page.$("#prologue .bareKey")) await page.click("#prologue .bareKey");
    await page.waitForSelector("#village", { visible: true });
    await wait(1500);
    if (mode === "pixi") {
      await page.addScriptTag({ url: "/pixi.js" });
      await page.addScriptTag({ url: "/pixi-csp.js" });
    }
    await page.addScriptTag({ url: "/lab.js" });
    const fixture = await page.evaluate(async (mode) => {
      const fixture = await openLab({ mode, native: true });
      // Keep late solo snapshots from replacing the eight test objects. Rust ticks stay live.
      window.efirUpdate = () => {};
      return fixture;
    }, mode);
    console.log(mode, round, fixture, await browser.version());
    const read = () =>
      page.evaluate(() => ({
        frames: lab.count(),
        hidden: document.hidden,
        items: document.querySelectorAll(".playmat .placed").length,
        canvas: !!document.querySelector(".playmat canvas"),
        time: performance.now(),
      }));
    if (!round) await page.screenshot({ path: path.join(root, ".tmp-native-" + mode + ".png") });
    const pause = process.env.PAUSE_HIDDEN === "1";
    const still = process.env.STILL_HIDDEN === "1";
    assert(!(pause && still));
    async function syncDrawing(expected) {
      const visible = await page.evaluate(async () => {
        const { invoke } = window.__TAURI_INTERNALS__;
        const visible = await invoke("plugin:window|is_visible", { label: "main" });
        lab.setMoving(visible);
        if (!visible && !window.pausedAnimations) {
          window.pausedAnimations = document
            .getAnimations()
            .filter((a) => a.playState === "running" && a.effect?.getTiming().iterations === Infinity);
          for (const a of pausedAnimations) a.pause();
        } else if (visible && window.pausedAnimations) {
          for (const a of pausedAnimations) if (a.playState === "paused") a.play();
          delete window.pausedAnimations;
        }
        return visible;
      });
      assert.equal(visible, expected);
    }
    for (const phase of pause || still ? ["widget", "tray"] : ["idle", "moving", "widget", "tray"]) {
      if (phase === "moving") await page.evaluate(() => lab.setMoving(true));
      if (phase === "widget") {
        if (pause) await syncDrawing(true);
        await control("park");
      }
      if (phase === "tray") await control("widget-close");
      if (pause) await syncDrawing(false);
      await wait(3200);
      const widget = (await browser.pages()).find((p) => p.url().includes("?widget"));
      assert.equal(Boolean(widget), phase === "widget", "Unexpected widget state in " + phase);
      if (widget) await widget.waitForSelector("#mini", { visible: true });
      const a = await read();
      if (phase === "idle" || phase === "moving") assert(!a.hidden);
      const { stdout } = await promisify(execFile)(
        "powershell.exe",
        [
          "-NoProfile",
          "-File",
          path.join(root, "experiments/cabin/native-metrics.ps1"),
          String(child.pid),
          String(duration),
        ],
        { windowsHide: true, timeout: 60000 },
      );
      const b = await read();
      assert.equal(a.hidden, b.hidden);
      assert.equal(b.canvas, mode === "pixi");
      assert.equal(b.items, mode === "pixi" ? 0 : 8);
      const fps = ((b.frames - a.frames) * 1000) / (b.time - a.time);
      if (phase === "moving") assert(fps > 0);
      if (phase === "idle" || a.hidden || pause || still) assert.equal(fps, 0);
      const row = { mode, round, phase, fps, documentHidden: a.hidden, ...JSON.parse(stdout) };
      console.log(
        phase,
        "CPU",
        row.cpu.toFixed(2),
        "fps",
        fps.toFixed(1),
        "MiB",
        Math.round(row.privateMiB),
        "3D",
        row.gpu3d,
      );
      rows.push(row);
      fs.writeFileSync(
        path.join(root, pause ? ".tmp-paused.json" : still ? ".tmp-still.json" : ".tmp-native-results.json"),
        JSON.stringify(rows, null, 2),
      );
    }
    await control("open");
    await wait(1600);
    if (pause) await syncDrawing(true);
    if (still) await page.evaluate(() => lab.setMoving(true));
    const a = await read();
    await wait(1000);
    const b = await read();
    assert(!b.hidden && b.frames > a.frames, "No frames after restore");
  } finally {
    if (page) await Promise.race([control("quit").catch(() => {}), wait(1500)]);
    await browser?.disconnect();
    await wait(1400);
    if (child.exitCode === null) child.kill();
  }
}
for (let n = startRound; n < runs; n++)
  for (let i = 0; i < modes.length; i++) await run(modes[(n + i) % modes.length], n);
