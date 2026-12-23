import http from "node:http";
import fs from "node:fs";
import Matter from "matter-js";
import { WebSocketServer } from "ws";
const { Engine, Bodies, Body, Composite, Sleeping, Constraint } = Matter;
export async function serve(port = 0) {
  const html = fs.readFileSync("release/preview/Bipovo-Online.html");
  const server = http.createServer((req, res) => {
    if (req.headers.host !== address || req.url !== "/") return res.writeHead(404).end();
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" });
    res.end(html);
  });
  let address;
  await new Promise((ok, fail) => server.once("error", fail).listen(port, "127.0.0.1", ok));
  address = "127.0.0.1:" + server.address().port;
  const url = "http://" + address + "/";
  const wss = new WebSocketServer({
    server,
    path: "/game",
    maxPayload: 32,
    perMessageDeflate: false,
    verifyClient: ({ origin, req }) => origin === "http://" + address && req.headers.host === address,
  });
  const engine = Engine.create({ enableSleeping: true, positionIterations: 10 });
  const world = engine.world;
  const wall = (x, y, w, h) => Bodies.rectangle(x, y, w, h, { isStatic: true });
  Composite.add(world, [
    wall(452, 430, 1100, 80),
    wall(452, -40, 1100, 80),
    wall(-40, 195, 80, 400),
    wall(944, 195, 80, 400),
    wall(58, 350, 84, 58),
    wall(854, 362, 68, 42),
  ]);
  const objects = new Map(),
    players = new Map();
  let timer, last, acc, net;
  function wake() {
    if (timer || !players.size) return;
    last = performance.now();
    acc = net = 0;
    timer = setInterval(step, 8);
  }
  function sleep() {
    clearInterval(timer);
    timer = null;
  }
  function release(p, throwing = false) {
    if (!p.grab) return;
    const body = p.grab.bodyB;
    if (throwing) {
      const age = performance.now() - p.lastMove;
      const scale = Math.max(0, 1 - Math.max(0, age - 55) / 100);
      Body.setVelocity(body, { x: p.vx * scale, y: p.vy * scale });
    }
    Sleeping.set(body, false);
    Composite.remove(world, p.grab);
    p.grab.bodyB.owner = 0;
    p.grab = null;
    wake();
  }
  function reset(tower = false) {
    for (const p of players.values()) {
      release(p);
      p.previous.clear();
    }
    for (const b of objects.values()) Composite.remove(world, b);
    objects.clear();
    engine.gravity.y = 0.55;
    if (tower)
      for (let y = 0; y < 4; y++)
        for (let x = 0; x < 4 - y; x++) {
          const id = 1 + objects.size;
          objects.set(
            id,
            Bodies.rectangle(657 + (x - (3 - y) / 2) * 37, 371 - y * 37, 36, 36, { friction: 0.7 }),
          );
        }
    objects.set(0, Bodies.circle(220, 175, 21, { restitution: 0.84, frictionAir: 0.005, density: 0.002 }));
    Composite.add(world, [...objects.values()]);
    wake();
  }
  reset();
  function send(p, full = false) {
    if (p.hidden) return;
    const packet = Buffer.alloc(4 + objects.size * 8);
    packet[0] = p.slot;
    packet[1] = players.size;
    packet[2] = objects.size;
    packet[3] = engine.gravity.y < 0.5 ? 1 : 0;
    let n = 4;
    for (const [id, b] of objects) {
      const state = [
        b.owner || 0,
        Math.round(b.position.x * 8),
        Math.round(b.position.y * 8),
        Math.round((b.angle % (2 * Math.PI)) * 1000),
      ];
      const key = state.join(",");
      if (!full && p.previous.get(id) === key) continue;
      p.previous.set(id, key);
      packet[n] = id;
      packet[n + 1] = state[0];
      state.slice(1).forEach((v, i) => packet.writeInt16LE(v, n + 2 + i * 2));
      n += 8;
    }
    if ((n > 4 || full) && p.ws.readyState === 1) p.ws.send(packet.subarray(0, n));
  }
  function sync() {
    for (const p of players.values()) send(p, true);
  }
  wss.on("connection", (ws) => {
    if (players.size >= 2) return ws.close(4001);
    const slot = players.has(1) ? 2 : 1;
    const p = { slot, ws, previous: new Map() };
    players.set(slot, p);
    wake();
    sync();
    ws.on("error", () => ws.terminate());
    ws.on("close", () => {
      release(p);
      players.delete(slot);
      if (!players.size) sleep();
      sync();
    });
    ws.on("message", (m, binary) => {
      if (!binary || m.length !== 6) return;
      const op = m[0],
        id = m[1],
        x = Math.min(882, Math.max(22, m.readUInt16LE(2))),
        y = Math.min(368, Math.max(22, m.readUInt16LE(4)));
      if (op === 7) {
        p.hidden = true;
        release(p);
        return;
      }
      if (op === 8) {
        p.hidden = false;
        send(p, true);
        return;
      }
      if (p.hidden) return;
      if (op === 4 || op === 5) {
        reset(op === 5);
        sync();
        return;
      }
      if (op === 6) {
        engine.gravity.y = engine.gravity.y < 0.5 ? 0.55 : 0.14;
        for (const b of objects.values()) Sleeping.set(b, false);
        wake();
        sync();
        return;
      }
      if (op === 3) {
        release(p, true);
        return;
      }
      const b = objects.get(id);
      if (!b) return;
      if (
        op === 1 &&
        !p.grab &&
        !b.owner &&
        Math.hypot(x - b.position.x, y - b.position.y) < (id ? 42 : 95)
      ) {
        p.lastMove = performance.now();
        p.vx = p.vy = 0;
        b.owner = slot;
        Sleeping.set(b, false);
        Body.setVelocity(b, { x: 0, y: 0 });
        p.grab = Constraint.create({ pointA: { x, y }, bodyB: b, length: 0, stiffness: 0.24, damping: 0.24 });
        Composite.add(world, p.grab);
        wake();
      } else if (op === 2 && p.grab?.bodyB === b) {
        const now = performance.now(),
          dt = Math.max(16, now - p.lastMove);
        const speed = (v, d) =>
          Math.min(17, Math.max(-17, (dt > 120 ? 0 : v * 0.45) + (0.55 * d * 16.67) / dt));
        p.vx = speed(p.vx, x - p.grab.pointA.x);
        p.vy = speed(p.vy, y - p.grab.pointA.y);
        p.lastMove = now;
        Sleeping.set(b, false);
        p.grab.pointA = { x, y };
        wake();
      }
    });
  });
  function step() {
    const now = performance.now(),
      dt = Math.min(60, now - last);
    last = now;
    acc += dt;
    net += dt;
    while (acc >= 1000 / 120) {
      for (const b of objects.values()) if (b.speed > 17) Body.setSpeed(b, 17);
      Engine.update(engine, 1000 / 120);
      acc -= 1000 / 120;
    }
    const active = [...objects.values()].some((b) => !b.isSleeping);
    if (net >= 1000 / 30 || !active) {
      net %= 1000 / 30;
      for (const p of players.values()) send(p);
    }
    if (!active) sleep();
  }
  return {
    url,
    players,
    objects,
    close() {
      clearInterval(timer);
      for (const ws of wss.clients) ws.terminate();
      wss.close();
      server.close();
    },
  };
}
