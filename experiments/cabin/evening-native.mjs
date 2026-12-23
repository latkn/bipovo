import puppeteer from "puppeteer-core";
import { spawn, execFile } from "node:child_process";
import { promisify } from "node:util";
import { setTimeout as wait } from "node:timers/promises";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const root = fileURLToPath(new URL("../../", import.meta.url));
async function run() {
  const verify = process.argv.includes("--verify");
  const tray = verify || process.argv.includes("--tray");
  const output = tray ? ".tmp-evening-tray.jsonl" : ".tmp-evening-native.jsonl";
  const port = 33000 + Math.floor(Math.random() * 8000);
  const child = spawn(
    path.join(root, "src-tauri/target/release/bipovo-evening-lab.exe"),
    [],
    {
      windowsHide: true,
      env: {
        ...process.env,
        WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS:
          "--remote-debugging-port=" + port,
      },
    },
  );
  let browser, page;
  const errors = [];
  const control = (op) =>
    page.evaluate(
      (op) => window.__TAURI_INTERNALS__.invoke("control", { op }),
      op,
    );
  try {
    for (let i = 0; i < 60 && !browser; i++) {
      await wait(250);
      assert.equal(child.exitCode, null, "Lab already running or failed");
      try {
        browser = await puppeteer.connect({
          browserURL: "http://127.0.0.1:" + port,
          defaultViewport: null,
        });
      } catch {}
    }
    assert(browser, "WebView2 not found");
    for (let i = 0; i < 40 && !page; i++) {
      page = (await browser.pages()).find((p) =>
        p.url().includes("tauri.localhost"),
      );
      if (!page) await wait(250);
    }
    assert(page);
    page.setDefaultTimeout(10000);
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => {
      if (m.type() === "error") console.log(m.text().slice(0, 200));
    });
    await page.waitForSelector("#prologue .bareKey, #village");
    if (await page.$("#prologue .bareKey"))
      await page.click("#prologue .bareKey");
    await page.waitForSelector("#village", { visible: true });
    await wait(1500);

    const session = await page.createCDPSession();
    await session.send("Input.setIgnoreInputEvents", { ignore: true });
    const read = () =>
      page.evaluate(() => ({
        paused: document.documentElement.classList.contains("scene-paused"),
        layers: document.querySelectorAll(".web-layer").length,
        props: [...document.querySelectorAll(".playmat [data-prop]")].map(
          (e) => [e.dataset.prop, e.style.left, e.style.top],
        ),
        lamp: document
          .querySelector(".eveningLamp")
          ?.getAttribute("aria-pressed"),
        visible: !!document.querySelector(".playmat")?.offsetWidth,
        rendered: document.querySelectorAll(".web-rendered").length,
      }));
    if (!(await read()).visible)
      await page.evaluate(() => document.querySelector(".door")?.click());
    await wait(1800);
    console.log("initial", await read(), errors);
    await page.screenshot({ path: path.join(root, ".tmp-tauri-evening.png") });
    const initial = await read();
    assert(
      initial.visible &&
        initial.rendered &&
        initial.layers === 1 &&
        initial.lamp,
    );
    const sample = async (phase) => {
      if (verify) return;
      const { stdout } = await promisify(execFile)(
        "powershell.exe",
        [
          "-NoProfile",
          "-File",
          path.join(root, "experiments/cabin/evening-process.ps1"),
          String(child.pid),
        ],
        { windowsHide: true, timeout: 90000 },
      );
      const line = JSON.stringify({ phase, ...JSON.parse(stdout) });
      fs.appendFileSync(path.join(root, output), line + "\n");
      console.log(line);
    };
    if (!verify) fs.writeFileSync(path.join(root, output), "");
    await wait(3000);
    if (!tray) await sample("open");
    await page.evaluate(() => document.querySelector(".eveningLamp").click());
    for (const keep of verify
      ? [false, true, false]
      : tray
        ? [false]
        : [false, true, false]) {
      await page.evaluate((k) => (window.keepSceneForBenchmark = k), keep);
      const beforePark = await read();
      console.log("before park", beforePark);
      await control("park");
      await wait(7500);
      const widget = (await browser.pages()).find((p) =>
        p.url().includes("?widget"),
      );
      assert(widget, "missing widget");
      await widget.waitForSelector("#mini", { visible: true, timeout: 5000 });
      const stat = await read();
      console.log("park", stat, errors);
      assert(stat.paused && stat.layers === Number(keep));
      assert.equal(
        await widget.evaluate(
          () => document.querySelectorAll(".web-layer").length,
        ),
        0,
      );
      await sample(keep ? "paused" : "released");
      if (tray) {
        await control("widget-close");
        await wait(5500);
        assert(
          !(await browser.pages()).some((p) => p.url().includes("?widget")),
        );
        assert((await read()).paused);
        await sample("tray");
      }
      await control("open");
      await wait(2800);
      const restored = await read();
      console.log("restored", restored, errors);
      assert(
        !restored.paused &&
          restored.layers === 1 &&
          restored.rendered &&
          restored.lamp === "false",
      );
      assert.deepEqual(stat.props, beforePark.props);
      assert.deepEqual(restored.props, beforePark.props);
      assert.deepEqual(errors, []);
    }
  } finally {
    if (page) await Promise.race([control("quit").catch(() => {}), wait(1500)]);
    await browser?.disconnect();
    await wait(1500);
    if (child.exitCode === null) child.kill();
  }
}
await run();
