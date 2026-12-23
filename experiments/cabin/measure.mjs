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
      defaultViewport: null,
      args: ["--window-size=710,550", "--window-position=" + i * 710 + ",50", "--no-first-run"],
    });
    browsers.push(await b.target().createCDPSession());
    const [p] = await b.pages();
    pages.push(p);
    p.on("pageerror", (e) => console.log(e.message));
    await p.goto(game.url);
    await p.waitForSelector("canvas[data-ready]", { timeout: 15000 });
  }
  const clients = [...game.players.values()];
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
} finally {
  for (const p of pages) await p.browser().close();
  game.close();
}
