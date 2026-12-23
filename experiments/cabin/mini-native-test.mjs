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
  const review = process.argv.includes("--review");
  const verify = review || process.argv.includes("--verify");

  const cpu = process.argv.includes("--profile-cpu");
  const output = cpu ? ".tmp-cpu-mini.jsonl" : ".tmp-rust-mini.jsonl";
  const port = 33000 + Math.floor(Math.random() * 8000);
  const child = spawn(
    path.join(
      root,
      review
        ? "release/preview/Bipovo-Print-Review.exe"
        : "src-tauri/target/release/bipovo-mini-lab.exe",
    ),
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

    if (review) {
      await page.waitForSelector(".web-layer");
      await page.click(".chest");
      await page.waitForSelector('[data-act="toy:112"]');
      await page.click("#chestBox .foldChest");
      assert.equal(
        await page.evaluate(
          () => document.querySelectorAll(".rackGuides i").length,
        ),
        12,
      );
      console.log("Review: printer and twelve slots OK");
    }
    const session = await page.createCDPSession();
    await session.send("Input.setIgnoreInputEvents", { ignore: true });
    const sample = async (phase) => {
      if (verify) return;
      const stats = () =>
        page.evaluate(() => [
          window.ticks,
          window.pulses,
          window.miniFrames,
          window.bytes,
        ]);
      const start = await stats();
      const { stdout } = await promisify(execFile)(
        "powershell.exe",
        [
          "-NoProfile",
          "-File",
          path.join(root, "experiments/cabin/evening-process.ps1"),
          String(child.pid),
          phase,
          cpu ? "cpu" : "default",
        ],
        { windowsHide: true, timeout: 90000 },
      );
      const [ticks, pulses, frames, bytes] = (await stats()).map(
        (n, i) => n - start[i],
      );
      const line = JSON.stringify({
        phase,
        ticks,
        pulses,
        frames,
        bytes: bytes || null,
        ...JSON.parse(stdout),
      });
      fs.appendFileSync(path.join(root, output), line + "\n");
      console.log(line);
    };

    await page.evaluate(() => {
      window.pulses = window.miniFrames = window.bytes = 0;
      window.miniFrameStats = (n) => {
        window.bytes += n;
      };
      const proto = CanvasRenderingContext2D.prototype,
        read = proto.getImageData;
      proto.getImageData = function (...args) {
        if (args[2] === 158 || args[2] === 140) window.miniFrames++;
        return read.apply(this, args);
      };

      window.ticks = 0;
      const tick = window.miniTick;
      window.miniTick = (t) => {
        window.ticks++;
        tick(t);
      };
      window.addEventListener("mini-input", (e) => {
        if (e.detail === "animate") window.pulses++;
        else window.lastOp = e.detail;
      });
    });
    await control("park");
    await wait(6700);
    const check = async () =>
      console.log(
        await page.evaluate(() => [
          window.lastOp,
          window.pulses,
          document.documentElement.classList.contains("scene-paused"),
          !!document.querySelector(".web-layer"),
          typeof window.miniTick,
        ]),
        errors,
      );
    await check();
    assert(
      await page.evaluate(
        () =>
          window.ticks > 1 &&
          !window.pulses &&
          !document.querySelector(".web-layer"),
      ),
    );
    const mini = (await browser.pages()).find((p) =>
      p.url().includes("?widget"),
    );
    assert(!mini);
    if (!verify) fs.writeFileSync(path.join(root, output), "");
    await sample("idle");
    const burst = () =>
      page.evaluate(() => {
        transport.postMessage({
          op: "air",
          value: {
            type: "reaction",
            index: 5,
            mainSound: true,
            room: keys[me.room],
            target: me.id,
            from: me.id,
          },
        });
      });
    await burst();
    await wait(1300);
    await check();
    if (!verify) {
      const timer = setInterval(() => burst().catch(() => {}), 1450);
      try {
        await sample("reactions");
      } finally {
        clearInterval(timer);
      }
    }
    await check();
    if (!verify) {
      for (const size of ["small", "tiny", "normal"]) {
        await page.evaluate(
          (value) =>
            window.__TAURI_INTERNALS__.invoke("control", {
              op: "widget-size",
              value,
            }),
          size,
        );
        await burst();
        await wait(1100);
        await check();
      }
    }
    assert(await page.evaluate(() => window.pulses > 3));
    if (!verify) {
      await wait(8000);
      const n = await page.evaluate(() => window.pulses);
      await sample("settled");
      if (cpu) await sample("late");
      assert.equal(
        await page.evaluate(() => window.pulses),
        n,
        "Animation did not stop",
      );
      if (cpu) {
        await burst();
        await wait(8500);
        const stopped = await page.evaluate(() => window.pulses);
        assert(stopped > n);
        await sample("single");
        assert.equal(await page.evaluate(() => window.pulses), stopped);
      }
    }
    assert.deepEqual(errors, []);
    await control("widget-close");
    await wait(4700);
    await sample("tray");
    await control("open");
    await wait(1800);
    assert(await page.$(".web-layer"));
  } finally {
    if (page) await Promise.race([control("quit").catch(() => {}), wait(1500)]);
    await browser?.disconnect();
    await wait(1500);
    if (child.exitCode === null) child.kill();
  }
}
await run();
