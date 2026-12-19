import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { setTimeout as wait } from "node:timers/promises";
import path from "node:path";
const key = crypto.randomUUID();
const port = 18787;
let proc, ws;
async function start(auth) {
  proc = spawn(
    path.resolve(
      "server/target/release/efir-server" +
        (process.platform === "win32" ? ".exe" : ""),
    ),
    [],
    {
      env: {
        ...process.env,
        EFIR_CREATE_KEY: key,
        LISTEN: "127.0.0.1:" + port,
      },
      windowsHide: true,
      stdio: "inherit",
    },
  );
  await wait(800);
  assert.equal(proc.exitCode, null);
  ws = new WebSocket("ws://127.0.0.1:" + port + "/ws");
  return new Promise((ok, fail) => {
    const timer = setTimeout(() => fail(Error("timeout")), 4000);
    ws.onopen = () => ws.send(JSON.stringify(auth));
    let who;
    ws.onmessage = (e) => {
      const x = JSON.parse(e.data);
      if (x.type === "welcome") who = x;
      if (x.type === "snapshot") {
        clearTimeout(timer);
        ok({ who, snapshot: x });
      }
    };
  });
}
try {
  const { who } = await start({
    op: "create",
    key,
    name: "Ephemeral",
    title: "db check",
  });
  ws.send(JSON.stringify({ op: "add", title: "persistence" }));
  ws.send(
    JSON.stringify({
      op: "state",
      mood: "transient",
      availability: "available",
    }),
  );
  await wait(500);
  ws.close();
  proc.kill();
  await wait(500);
  const { snapshot } = await start({
    op: "login",
    office: who.office,
    token: who.token,
  });
  assert.equal(snapshot.peers.length, 1);
  assert.equal(snapshot.peers[0].mood, "");
  assert(Object.values(snapshot.rooms).includes("persistence"));
  console.log("PASS PostgreSQL restart and transient mood");
} finally {
  ws?.close();
  proc?.kill();
}
