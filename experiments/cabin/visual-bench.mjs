import { chromium } from "@playwright/test";
import { pathToFileURL } from "node:url";
import { cpus } from "node:os";
import { execFileSync } from "node:child_process";
import { setTimeout as wait } from "node:timers/promises";
import assert from "node:assert/strict";
for (const name of process.argv.length > 2
  ? process.argv.slice(2)
  : ["After"]) {
  const browser = await chromium.launch({
    executablePath:
      process.env.EDGE_PATH ||
      "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
    headless: false,
    ignoreDefaultArgs: [
      "--disable-background-timer-throttling",
      "--disable-renderer-backgrounding",
      "--disable-backgrounding-occluded-windows",
    ],
    args: ["--window-size=1040,800", "--no-first-run", "--mute-audio"],
  });
  try {
    const context = await browser.newContext({ viewport: null });
    const p = await context.newPage();
    p.setDefaultTimeout(9000);
    p.on("pageerror", (e) => console.error(e.message));
    const c = await p.context().newCDPSession(p),
      sys = await browser.newBrowserCDPSession();
    await c.send("Emulation.setFocusEmulationEnabled", { enabled: false });
    const { windowId } = await c.send("Browser.getWindowForTarget");
    if (name === "Silent")
      await p.addInitScript(() =>
        localStorage.setItem("mock.deckMuted", "yes"),
      );
    await p.goto(
      pathToFileURL("release/preview/Bipovo-Village-Pixi.html").href + "#map",
    );
    await p.bringToFront();
    await p.waitForSelector(".pixi-map");
    await p.evaluate(() => {
      window.framesDrawn = 0;
      const proto = PIXI.WebGLRenderer.prototype,
        render = proto.render;
      proto.render = function (...args) {
        window.framesDrawn++;
        return render.apply(this, args);
      };
    });
    async function snap() {
      const stats = (
        await c.send("Runtime.evaluate", {
          expression:
            "[document.hidden,document.hasFocus(),window.framesDrawn||0]",
          returnByValue: true,
        })
      ).result.value;
      const { processInfo } = await sys.send("SystemInfo.getProcessInfo");
      return { stats, processInfo, t: performance.now() };
    }
    for (const mode of name === "Before"
      ? ["map", "cabin"]
      : name === "Background"
        ? ["minimized"]
        : ["map", "mapOff", "cabin", "cabinOff", "minimized"]) {
      if (mode === "cabin") await p.locator(".door").nth(1).click();
      if (name !== "Before" && mode !== "minimized")
        await p.evaluate((off) => {
          window.dispatchEvent(new Event("bipovo-settings"));
          if (
            document.documentElement.classList.contains("visuals-off") !== off
          )
            document.querySelector(".visualSwitch").click();
        }, mode.endsWith("Off"));
      if (mode === "cabin") await p.waitForSelector(".studio .web-layer");
      const hidden = mode === "minimized";
      if (hidden) await context.newPage();
      if (hidden)
        await c.send("Browser.setWindowBounds", {
          windowId,
          bounds: { windowState: "minimized" },
        });
      await wait(4800);
      const state = (await c.send("Browser.getWindowBounds", { windowId }))
        .bounds.windowState;
      console.log(state);
      assert.equal(state, hidden ? "minimized" : "normal");
      const a = await snap();
      console.log(name, a.stats);
      const sample = JSON.parse(
        execFileSync(
          "powershell.exe",
          [
            "-NoProfile",
            "-File",
            "experiments/cabin/edge-sample.ps1",
            a.processInfo.map((o) => o.id).join(","),
          ],
          { encoding: "utf8" },
        ),
      );
      const b = await snap(),
        seconds = (b.t - a.t) / 1000;
      const cpu = {};
      let total = 0;
      for (const o of b.processInfo) {
        const value =
          (100 *
            (o.cpuTime -
              (a.processInfo.find((v) => v.id === o.id)?.cpuTime ??
                o.cpuTime))) /
          seconds /
          cpus().length;
        total += value;
        cpu[o.type] = (cpu[o.type] || 0) + value;
      }
      for (const k in cpu) cpu[k] = +cpu[k].toFixed(3);
      if (a.stats[1] !== b.stats[1] || b.stats[1] === hidden)
        console.warn("Focus changed or unexpected", name, mode);
      console.log(
        name,
        mode,
        JSON.stringify({
          ...sample,
          cpu,
          total: +total.toFixed(3),
          fps: ((b.stats[2] - a.stats[2]) / seconds).toFixed(2),
          focus: b.stats[1],
          heapMiB: Math.round(
            (await c.send("Runtime.getHeapUsage")).usedSize / 1048576,
          ),
        }),
      );
    }
  } finally {
    await browser.close();
  }
}
