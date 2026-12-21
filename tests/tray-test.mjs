import { chromium } from "@playwright/test";
import { spawn } from "node:child_process";
import { setTimeout as wait } from "node:timers/promises";
import path from "node:path";
import assert from "node:assert/strict";
const exe = path.resolve(
  process.argv[2] || "src-tauri/target/release/Bipovo.exe",
);
const port = String(29000 + Math.floor(Math.random() * 2000));
const opts = {
  windowsHide: true,
  env: {
    ...process.env,
    WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS: "--remote-debugging-port=" + port,
  },
};
const child = spawn(exe, ["--tray"], opts);
let browser;
try {
  await wait(10500);
  assert.equal(child.exitCode, null);
  const m = spawn(
    "powershell.exe",
    ["-NoProfile", "-File", "tests/measure.ps1", "-RootProcess", String(child.pid)],
    { windowsHide: true, stdio: "inherit" },
  );
  await new Promise((resolve) => m.on("close", resolve));
  const second = spawn(exe, [], opts);
  await wait(1600);
  assert.equal(second.exitCode, 0);
  assert.equal(child.exitCode, null);
  browser = await chromium.connectOverCDP("http://127.0.0.1:" + port, {
    timeout: 5000,
  });
  const p = browser.contexts()[0].pages()[0];
  await p.waitForSelector(".hero", { timeout: 5000 });
  console.log("PASS tray survived, second launch restored main panel");
  await p
    .evaluate(() =>
      window.__TAURI_INTERNALS__.invoke("control", { op: "quit" }),
    )
    .catch(() => {});
} finally {
  await browser?.close();
  await wait(700);
  if (child.exitCode === null) child.kill();
}
