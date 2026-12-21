import { chromium } from "@playwright/test";
import { spawn } from "node:child_process";
import { setTimeout as wait } from "node:timers/promises";
import path from "node:path";
import assert from "node:assert/strict";
const port = String(29000 + Math.floor(Math.random() * 2000));
const start = performance.now();
const exe = spawn(
  path.resolve(process.argv[2] || "src-tauri/target/release/Bipovo.exe"),
  ["--tray", "--keep-ui"],
  {
    windowsHide: true,
    env: {
      ...process.env,
      WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS: "--remote-debugging-port=" + port,
    },
  },
);
async function measure(label) {
  if (!process.env.MEASURE) return;
  const child = spawn(
    "powershell.exe",
    ["-NoProfile", "-File", "tests/measure.ps1", "-RootProcess", String(exe.pid)],
    { windowsHide: true },
  );
  let output = "";
  child.stdout.on("data", (x) => (output += x));
  child.stderr.on("data", (x) => console.log(x.toString().slice(0, 125)));
  await new Promise((resolve) => child.on("close", resolve));
  console.log("METRIC", label, output.trim());
}
const audioTest = process.env.TEST_LIVEKIT === "1";
const random = crypto.randomUUID().replaceAll("-", "");
const lk = audioTest
  ? spawn(
      path.resolve(".tmp-livekit/livekit-server.exe"),
      [
        "--bind",
        "127.0.0.1",
        "--node-ip",
        "127.0.0.1",
        "--config-body",
        "rtc:\n  use_external_ip: false\n  enable_loopback_candidate: true\n  udp_port: 7882\n  tcp_port: 7881\n  ips:\n    includes: [127.0.0.1/32]",
      ],
      {
        windowsHide: true,
        env: { ...process.env, LIVEKIT_KEYS: "testkey: " + random },
      },
    )
  : null;
if (lk) {
  Object.assign(process.env, {
    LIVEKIT_API_SECRET: random,
    LIVEKIT_API_KEY: "testkey",
    LIVEKIT_URL: "ws://127.0.0.1:7880",
  });
  lk.stderr.on("data", (d) => {
    if (/WARN|failed|denied/i.test(d))
      console.log(
        String(d)
          .replaceAll(random, "...")
          .replace(/eyJ[^\s]+/g, "...")
          .slice(0, 260),
      );
  });
}
let guest, ws;
const backend = spawn(
  path.resolve("server/target/release/efir-server.exe"),
  ["--memory"],
  { windowsHide: true },
);
let browser;
try {
  for (let i = 0; i < 60; i++) {
    await wait(250);
    try {
      browser = await chromium.connectOverCDP("http://127.0.0.1:" + port, {
        timeout: 1000,
      });
      break;
    } catch {}
  }
  assert(browser, "WebView not found");
  const context = browser.contexts()[0];
  const p = context.pages()[0];
  p.setDefaultTimeout(5000);
  p.on("pageerror", (err) => console.error(err.message));
  await p.waitForSelector(".hero", { state: "attached" });
  console.log(
    "METRIC time to DOM incl. connection (ms)",
    Math.round(performance.now() - start),
  );
  await measure("hidden");
  console.log(
    await p.evaluate(() => ({
      webrtc: !!window.RTCPeerConnection,
      capture: !!navigator.mediaDevices?.getUserMedia,
      secure: isSecureContext,
      width: innerWidth,
      overflow:
        document.querySelector("main").scrollWidth >
        document.querySelector("main").clientWidth,
    })),
  );
  const rpc = (op, value) =>
    p.evaluate(
      ([op, value]) =>
        window.__TAURI_INTERNALS__.invoke("control", { op, value }),
      [op, value],
    );
  if (process.env.PREVIEW === "1")
    await p
      .screenshot({ path: ".tmp-preview.png", timeout: 3000 })
      .catch(() => console.log("no frame"));
  const data = await rpc("get");
  console.log("idle adapter", !data.e.unsupported, "away", data.e.away);
  await p
    .locator("nav button")
    .nth(3)
    .evaluate((el) => el.click());
  await p.waitForSelector("form", { state: "attached" });
  await p
    .locator("nav button")
    .nth(2)
    .evaluate((el) => el.click());
  await p.waitForSelector("progress", { state: "attached" });
  await p
    .locator("nav button")
    .nth(1)
    .evaluate((el) => el.click());

  const button = async (text) =>
    p
      .getByRole("button", { name: text, exact: true, includeHidden: true })
      .first()
      .evaluate((el) => el.click());
  p.on("console", (m) => {
    if (m.type() === "error") console.log("WebView error");
  });
  const testName = "Test" + random.slice(0, 8);

  await button("Создать офис");
  await p.locator(".join select").selectOption({ index: 1 }, { force: true });
  await p
    .locator(".join input")
    .nth(0)
    .evaluate((el) => {
      el.value = "Selftest";
      el.dispatchEvent(new Event("input"));
    });
  await p
    .locator(".join input")
    .nth(1)
    .evaluate((el, n) => {
      el.value = n;
      el.dispatchEvent(new Event("input"));
    }, testName);
  await button("Создать и войти");
  await wait(1100);

  await button("Выйти");
  await button(testName + " · Selftest");
  await p.waitForSelector(".person", { state: "attached" });
  console.log("PASS native login and credentials");
  await measure("office");
  if (audioTest) {
    assert.equal(lk.exitCode, null);
    await button("Пригласить на 24 ч");
    const [office, code] = (
      await p.locator(".office input[readonly]").inputValue()
    )
      .split("#")[1]
      .split("/");
    ws = new WebSocket("ws://127.0.0.1:8787/ws");
    const grant = await new Promise((ok, fail) => {
      const delay = setTimeout(() => fail(Error("grant timeout")), 5000);
      ws.onopen = () =>
        ws.send(JSON.stringify({ op: "join", office, code, name: "Receiver" }));
      ws.onmessage = (e) => {
        const x = JSON.parse(e.data);
        if (x.type === "welcome")
          ws.send(JSON.stringify({ op: "voice", scope: "room" }));
        if (x.type === "voice") {
          clearTimeout(delay);
          ok(x.grant);
        }
      };
    });
    guest = await chromium.launch({ channel: "msedge", headless: true });
    const q = await guest.newPage();
    q.on("response", (x) =>
      console.log("response", x.status(), x.url().split("?")[0]),
    );
    q.on("requestfailed", (x) => console.log(x.failure().errorText));
    q.on("console", (m) => {
      if (m.type() === "error")
        console.log(
          m
            .text()
            .replace(/\?[^']+/g, "?...")
            .slice(-260),
        );
    });
    console.log(
      "Livekit status",
      lk.exitCode,
      await fetch("http://127.0.0.1:7880/")
        .then((x) => x.status)
        .catch(() => 0),
    );
    await q.goto("http://127.0.0.1:7880/");
    await q.addScriptTag({
      path: "node_modules/livekit-client/dist/livekit-client.umd.js",
    });
    const res = await fetch("http://127.0.0.1:7880/rtc/validate", {
      headers: { authorization: "Bearer " + grant.token },
    });
    console.log(
      res.status,
      (await res.text()).replaceAll(grant.token, "[redacted]").slice(0, 170),
    );
    await q.evaluate(async (g) => {
      const r = new LivekitClient.Room();
      window.room = r;
      r.on("trackSubscribed", (track) => (window.received = track));
      await r.connect(g.url, g.token);
    }, grant);
    await p.evaluate(() => {
      const ac = new AudioContext(),
        osc = ac.createOscillator(),
        dest = ac.createMediaStreamDestination();
      osc.connect(dest);
      osc.start();
      window.fixture = { ac, osc, dest };
      Object.defineProperty(navigator.mediaDevices, "getUserMedia", {
        value: async () => window.fixture.dest.stream,
      });
    });
  }
  await button("Подключить звук");
  await wait(1500);
  console.log(
    "audio",
    await p.locator(".error").allTextContents(),
    await p.locator(".audio small").allTextContents(),
  );
  if (audioTest) {
    const q = guest.contexts()[0].pages()[0];
    await measure("voice");
    const talk = p.locator(".talk").first();
    await p.waitForFunction(
      () => document.querySelector(".talk:enabled"),
      null,
      { timeout: 10000, polling: 150 },
    );
    await talk.dispatchEvent("keydown", { code: "Space", key: " " });
    await measure("ptt");
    await wait(2500);
    console.log(
      "ptt",
      await p.locator(".flash").allTextContents(),
      await p.locator(".error").allTextContents(),
    );
    const packets = await q.evaluate(async () => {
      if (!window.received) return 0;
      const report = await window.received.receiver.getStats();
      return Array.from(report.values()).find((x) => x.type === "inbound-rtp")
        ?.packetsReceived;
    });
    await talk.dispatchEvent("keyup", { code: "Space", key: " " });
    await wait(350);
    assert.equal(
      await p.evaluate(
        () => fixture.dest.stream.getAudioTracks()[0].readyState,
      ),
      "ended",
    );
    assert(packets > 0, "Expected audio packets");
    await p.evaluate(() => {
      const dest = fixture.ac.createMediaStreamDestination();
      fixture.osc.connect(dest);
      fixture.dest = dest;
    });
    await talk.dispatchEvent("keydown", { code: "Space", key: " " });
    await wait(850);
    assert.equal(
      await p.evaluate(
        () => fixture.dest.stream.getAudioTracks()[0].readyState,
      ),
      "live",
    );
    if (process.env.WATCHDOG) await wait(31500);
    else await p.evaluate(() => window.dispatchEvent(new Event("blur")));
    await wait(300);
    assert.equal(
      await p.evaluate(
        () => fixture.dest.stream.getAudioTracks()[0].readyState,
      ),
      "ended",
    );
    console.log(
      "PASS missing release",
      process.env.WATCHDOG ? "timeout" : "blur",
    );
    console.log(
      "PASS LiveKit WebView2 -> Edge packets",
      packets,
      "track ended",
    );
  }
  await button("Выйти");
  await p
    .locator(".savedOffice")
    .filter({ hasText: testName })
    .getByText("Забыть")
    .evaluate((el) => el.click());
  await wait(300);
  if (process.env.TEST_REST === "1") {
    const saved = data.e.cfg;
    try {
      await rpc("config", {
        ...saved,
        stats: false,
        mode: "normal",
        duration: [process.env.MEASURE ? 12 : 6, 300, 1200],
      });
      await rpc("start", 0);
      await wait(2400);
      const pages = context.pages().filter((x) => x !== p);
      assert(pages.length > 0);
      for (const overlay of pages) {
        await overlay.waitForSelector(".rest strong", {
          state: "attached",
          timeout: 1600,
        });
        console.log(
          "overlay",
          await overlay.evaluate(() => [
            innerWidth,
            innerHeight,
            document.querySelector(".rest strong").textContent,
          ]),
        );
      }
      await measure("rest");
      await wait(5400);
      assert.equal(context.pages().length, 1);
      await rpc("config", { ...saved, stats: false, mode: "strict" });
      await rpc("start", 0);
      await wait(1800);
      const w = context.pages().find((x) => x !== p);
      assert(w);
      await w.locator(".rest button").evaluate((el) => el.click());
      await wait(1800);
      assert.equal(context.pages().length, 1);
      console.log("PASS overlay timeout and emergency exit");
    } finally {
      await rpc("escape");
      await rpc("config", saved);
    }
  }
  await rpc("widget");
  await wait(1800);
  const widget = context.pages().find((x) => x !== p);
  assert(widget);
  await widget.waitForSelector(".widget strong", {
    state: "attached",
    timeout: 3000,
  });
  await rpc("widget");
  await wait(500);
  assert.equal(context.pages().length, 1);
  console.log("PASS widget open/close");
  await rpc("compact", true);
  await wait(700);
  await p
    .locator("nav button")
    .first()
    .evaluate((el) => el.click());
  assert.equal(
    await p.evaluate(
      () =>
        document.querySelector("main").scrollWidth <=
        document.querySelector("main").clientWidth,
    ),
    true,
  );
  if (process.env.PREVIEW === "1")
    await p
      .screenshot({ path: ".tmp-compact.png", timeout: 3000 })
      .catch(() => {});
  await rpc("compact", false);
  if (process.env.MEASURE) {
    await rpc("open");
    await measure("open");
  }
  console.log("PASS native UI");
  await rpc("quit").catch(() => {});
} finally {
  lk?.kill();
  ws?.close();
  await guest?.close();
  backend.kill();
  await browser?.close();
  await wait(600);
  if (exe.exitCode === null) exe.kill();
}
