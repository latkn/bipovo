import { serve } from "./server.mjs";
import puppeteer from "puppeteer-core";
import { setTimeout as wait } from "node:timers/promises";
import assert from "node:assert/strict";
import os from "node:os";
const game = await serve();
const browsers = [],
  pages = [];
try {
  for (let i = 0; i < 2; i++) {
    const b = await puppeteer.launch({
      executablePath: process.env.EDGE_PATH || "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
      headless: process.env.HEADLESS === "1",
      ignoreDefaultArgs: [
        "--disable-background-timer-throttling",
        "--disable-renderer-backgrounding",
        "--disable-backgrounding-occluded-windows",
      ],
      defaultViewport: null,
      args: ["--window-size=710,550", "--window-position=" + i * 710 + ",50", "--no-first-run"],
    });
    browsers.push(await b.target().createCDPSession());
    const [p] = await b.pages();
    pages.push(p);
    p.on("pageerror", (e) => console.log(e.message));
    await p.goto(game.url);
    await p.bringToFront();
    assert.equal(await p.evaluate(() => document.hidden), false, "Test window hidden at startup");
    await p.waitForSelector("canvas[data-ready]", { timeout: 30000 });
  }
  const clients = [...game.players.values()];
  const targets = await Promise.all(
    pages.map(async (p) => {
      const c = await p.createCDPSession();
      await c.send("Performance.enable");
      return c;
    }),
  );
  assert.equal(clients.length, 2);
  const boxes = await Promise.all(
    pages.map((p) => p.$eval("canvas", (c) => c.getBoundingClientRect().toJSON())),
  );
  const move = (i, x, y) =>
    pages[i].mouse.move(boxes[i].x + (x * boxes[i].width) / 904, boxes[i].y + (y * boxes[i].height) / 394);
  async function grab(i) {
    const ball = game.objects.get(0);
    await move(i, ball.position.x, ball.position.y);
    await pages[i].mouse.down();
    await wait(100);
    assert.equal(ball.owner, i + 1, "catch");
  }
  async function pass(i, tower = false) {
    await grab(i);
    const dir = i ? -1 : 1;
    const start = tower ? 300 : i ? 705 : 190;
    await move(i, start, tower ? 320 : 130);
    await wait(400);
    for (let k = 1; k <= 8; k++) {
      await move(i, start + dir * k * 32, (tower ? 320 : 130) - k * 2);
      await wait(28);
    }
    await pages[i].mouse.up();
    const ball = game.objects.get(0);
    for (let k = 0; k < 100; k++) {
      if (i ? ball.position.x < 270 : ball.position.x > 630) break;
      await wait(8);
    }
    if (!tower) assert(i ? ball.position.x < 370 : ball.position.x > 530, "flight");
  }
  async function snap() {
    const cpus = await Promise.all(
      browsers.map(async (b) => (await b.send("SystemInfo.getProcessInfo")).processInfo),
    );
    return {
      cpus,
      tasks: await Promise.all(
        targets.map(
          async (c) =>
            (await c.send("Performance.getMetrics")).metrics.find((m) => m.name === "TaskDuration").value,
        ),
      ),
      t: performance.now(),
      node: process.cpuUsage(),
      traffic: clients.map((p) => [p.ws._socket.bytesRead, p.ws._socket.bytesWritten]),
    };
  }
  async function sample(name, fn) {
    const a = await snap();
    await fn();
    const b = await snap();
    const sec = (b.t - a.t) / 1000;
    const cpu = b.cpus.map((ps, i) =>
      ps.reduce((s, p) => {
        const prev = a.cpus[i].find((q) => p.id === q.id);
        return s + (prev ? p.cpuTime - prev.cpuTime : 0);
      }, 0),
    );
    const node = process.cpuUsage(a.node);
    console.log(
      "page main threads %",
      b.tasks.map((t, i) => (((t - a.tasks[i]) * 100) / sec / os.cpus().length).toFixed(3)),
    );
    cpu.push((node.user + node.system) / 1e6);
    console.log(
      name,
      sec.toFixed(2),
      "s",
      JSON.stringify(b.traffic.map((v, i) => v.map((n, k) => Math.round((n - a.traffic[i][k]) / sec)))),
      "B/s, CPU %",
      cpu.map((n) => ((n / sec / os.cpus().length) * 100).toFixed(2)),
    );
  }
  await pages[0].click('[data-op="4"]');
  await wait(9000);
  assert(game.objects.get(0).isSleeping, "ball still moving");
  await sample("idle", () => wait(8000));
  if (process.env.IDLE) {
    const windows = await Promise.all(
      pages.map(async (p) => {
        if (process.env.HEADLESS === "1") {
          let blank;
          return async (state) => {
            if (state === "minimized") blank = await p.browser().newPage();
            else {
              await blank.close();
              await p.bringToFront();
            }
          };
        }
        const session = await p.createCDPSession();
        const { windowId } = await session.send("Browser.getWindowForTarget");
        return (state) =>
          session.send("Browser.setWindowBounds", { windowId, bounds: { windowState: state } });
      }),
    );
    async function visibility(state) {
      await Promise.all(windows.map((set) => set(state)));
      await wait(2300);
      for (const p of pages) assert.equal(await p.evaluate(() => document.hidden), state === "minimized");
    }
    const inspect = () =>
      pages[0].evaluate(() => {
        const doc = document.querySelector("iframe").contentDocument;
        return [...new Set(doc.getAnimations().map((a) => a.animationName + " " + a.playState))];
      });
    console.log(await inspect());
    for (let i = 0; i < Number(process.env.ROUNDS || 1); i++) {
      await visibility("minimized");
      await sample(process.env.HEADLESS === "1" ? "hidden" : "minimized", () => wait(8000));
      await visibility("normal");
      await sample("restored", () => wait(8000));
    }
    if (process.env.IDLE === "check") {
      await windows[1]("minimized");
      await wait(1200);
      assert(clients[1].hidden);
      const before = clients[1].ws._socket.bytesWritten;
      await pages[0].click('[data-op="5"]');
      await wait(1700);
      assert.equal(game.objects.size, 11);
      assert.equal(clients[1].ws._socket.bytesWritten, before);
      await windows[1]("normal");
      await wait(1500);
      assert(!clients[1].hidden);
      assert(clients[1].ws._socket.bytesWritten >= before + 92);
      await grab(1);
      await pages[1].mouse.up();
      console.log("Hidden traffic 0, full state and catch after restore OK");
    }
    if (process.env.IDLE === "probe") {
      for (const p of pages)
        await p.evaluate(() =>
          document
            .querySelector("iframe")
            .contentDocument.getAnimations()
            .forEach((a) => a.pause()),
        );
      await wait(1000);
      await sample("pause CSS", () => wait(8000));
      for (const p of pages)
        console.log(
          await p.evaluate(() => {
            const { Ticker } = document.querySelector("iframe").contentWindow.PIXI;
            const state = [
              Ticker.system.started,
              Ticker.system.count,
              Ticker.shared.started,
              Ticker.shared.count,
            ];
            Ticker.system.stop();
            Ticker.shared.stop();
            return state;
          }),
        );
      await sample("stop tickers", () => wait(8000));
    }
  } else {
    await sample("passes", async () => {
      for (let n = 0; n < 8; n++) await pass(n % 2);
      await grab(0);
      await pages[0].mouse.up();
    });
    await sample("tower", async () => {
      for (let n = 0; n < 3; n++) {
        await pages[0].click('[data-op="5"]');
        await wait(1300);
        await pass(0, true);
        await wait(1700);
        assert(
          [...game.objects.values()].some(
            (b) => b !== game.objects.get(0) && Math.abs(b.position.x - 657) > 80,
          ),
          "tower intact",
        );
      }
    });
    await pages[1].click('[data-op="4"]');
    await wait(500);
    await grab(1);
    await move(1, 270, 120);
    await wait(400);
    await move(0, 270, 120);
    await pages[0].mouse.down();
    await wait(150);
    assert.equal(game.objects.get(0).owner, 2);
    await pages[0].mouse.up();
    await move(0, 270, 300);
    await pages[0].mouse.down();
    await pages[1].mouse.up();
    await wait(800);
    assert.equal(game.objects.get(0).owner, 1, "catch zone");
    await pages[0].close();
    await wait(400);
    assert.equal(game.objects.get(0).owner, 0);
    console.log("disconnect OK");
  }
} finally {
  for (const p of pages) await p.browser().close();
  game.close();
}
