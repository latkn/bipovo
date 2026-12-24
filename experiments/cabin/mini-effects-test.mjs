import { chromium } from "@playwright/test";
import fs from "node:fs";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  channel: "msedge",
  args: [
    "--mute-audio",
    "--use-fake-device-for-media-stream",
    "--use-fake-ui-for-media-stream",
  ],
});
try {
  const ctx = await browser.newContext({
    viewport: { width: 904, height: 680 },
  });
  const p = await ctx.newPage();
  const errors = [];
  p.on("pageerror", (e) => {
    errors.push(e.message);
    console.error(e.message);
  });
  p.setDefaultTimeout(4500);

  await p.route("http://localhost:14642/**", (route) => {
    const file = new URL(route.request().url()).pathname.slice(1);
    if (!/^[a-z0-9.-]+$/.test(file)) return route.abort();
    return route.fulfill({ path: ".tmp-native-mini/assets/studio/" + file });
  });
  await p.goto("http://localhost:14642/index.html");
  await p.evaluate(() => {
    window.eventsOut = [];
    window.addEventListener("efir-studio", (e) => eventsOut.push(e.detail));
    const engine = {
      cfg: {
        idle: 30,
        idle_reset: 120,
        every: [600, 1500, 7200],
        duration: [30, 300, 1200],
        enabled: [false, true, false],
        mode: "studio",
      },
      day: { done: 2, active: 3200 },
      used: [0, 80, 0],
      current: null,
      left: 242,
    };
    window.data = {
      engine,
      rooms: { a: "Общая", b: "Кухня", c: "Мастерская", d: "Клуб" },
      icons: {},
      peers: [
        { id: "1", name: "Саша", room: "a", presence: "online", radio: true },
        { id: "2", name: "Аня", presence: "online", room: "a", radio: true },
      ],
      id: "1",
      voice: true,
      admin: true,
      title: "Привет",
      airSupported: false,
      solo: true,
      speaking: [],
      scene: null,
    };
    efirUpdate(data);
  });

  await p.evaluate(() => {
    window.checkFrame = (full, wire) => {
      if (wire[6] === 2) window.deltas = (window.deltas || 0) + 1;
      if (wire[6]) {
        const frame =
          wire[6] === 2 ? window.last.slice() : new Uint8Array(full.length);
        const view = new DataView(wire.buffer);
        for (let i = 8; i < wire.length;) {
          const offset = 8 + 4 * view.getUint16(i, true),
            n = 4 * view.getUint16(i + 2, true);
          frame.set(wire.subarray(i + 4, i + 4 + n), offset);
          i += 4 + n;
        }
        if (frame.some((b, i) => i >= 8 && b !== full[i]))
          throw Error("Corrupt pixels");
      }
      return full;
    };
    window.__TAURI_INTERNALS__ = {
      invoke: async (op, x) => {
        if (op === "mini_frame") {
          window.last = x;
          window.count = (window.count || 0) + 1;
        }
      },
    };
  });
  await p.addScriptTag({
    content: fs
      .readFileSync(".tmp-native-mini/assets/studio/native-mini.js", "utf8")
      .replace(
        "props.push({",
        "(window.overlays??=[]).push(node.className||'shield');props.push({",
      )
      .replace(
        'invoke("mini_frame", wire)',
        'invoke("mini_frame", window.checkFrame(data,wire))',
      ),
  });
  await p.evaluate(() => {
    window.inputMini = (detail) =>
      window.dispatchEvent(new CustomEvent("mini-input", { detail }));
    window.throwMini = (index) =>
      transport.postMessage({
        op: "air",
        value: {
          index,
          from: "2",
          target: "1",
          room: "a",
          type: "reaction",
          mainSound: true,
        },
      });
    window.miniTick({ left: 1400, normal: true });
    inputMini("normal");
  });
  // Exercise the real minimized clock without waiting four minutes.
  await p.waitForTimeout(1200);
  const reminders = await p.evaluate(async () => {
    const engine = data.engine;
    const cues = [], jumps = [];
    const play = window.playVillageCue, tick = window.miniTick;
    window.playVillageCue = (kind, force) => {
      if (kind === "overrun") cues.push(force);
    };
    window.miniTick = t => {
      if (t.reminder) jumps.push(t.left);
      tick(t);
    };
    const at = (overrun, extra={}) => efirNotify("tick",{...engine,overrun,...extra});
    for (const n of [0,119,120,120]) at(n);
    await new Promise(r=>setTimeout(r,105));
    inputMini("animate");
    const jumping = window.last[3];
    await new Promise(r=>setTimeout(r,600));
    inputMini("animate");
    const settled = window.last[3];
    for (const n of [121,239,241,241]) at(n);
    at(360,{away:true});
    at(480,{current:1});
    at(600,{outside:true});
    at(720,{pause:true});
    at(null);
    at(120);
    efirNotify("tick",engine);
    window.playVillageCue=play;
    window.miniTick=tick;
    return {cues,jumps,jumping,settled};
  });
  console.log(reminders);
  assert.deepEqual(reminders,{cues:[true,true,true],jumps:[-120,-241,-120],jumping:1,settled:0});
  for (const size of ["normal", "small", "tiny"]) {
    await p.evaluate((size) => {
      inputMini(size);
      throwMini(5);
    }, size);
    await p.waitForTimeout(730);
    console.log(
      size,
      await p.evaluate(() => {
        inputMini("animate");
        return [window.count, window.last?.length, window.last?.[3]];
      }),
    );
    const png = await p.evaluate(
      (raw) => {
        const x = window.last,
          [w, h] = [
            [158, 198],
            [140, 160],
            [140, 70],
          ][x[0]];
        if (x.length !== 8 + w * h * 4 || !x[3]) throw Error("Frame missing");
        const layer = (a) => {
          const c = document.createElement("canvas");
          c.width = w;
          c.height = h;
          c.getContext("2d").putImageData(new ImageData(a, w, h), 0, 0);
          return c;
        };
        const base = layer(
          Uint8ClampedArray.from(atob(raw), (c) => c.charCodeAt(0)).slice(
            0,
            w * h * 4,
          ),
        );
        base
          .getContext("2d")
          .drawImage(layer(new Uint8ClampedArray(x.slice(8))), 0, 0);
        return base.toDataURL().split(",")[1];
      },
      fs.readFileSync(".tmp-mini-skins/" + size + ".rgba").toString("base64"),
    );
    fs.writeFileSync(
      ".tmp-overlay-" + size + ".png",
      Buffer.from(png, "base64"),
    );
    await p.evaluate(() => inputMini("hide"));
  }
  for (const id of [5, 24]) {
    await p.evaluate(async (id) => {
      inputMini("normal");
      for (let i = 0; i < 50; i++) {
        if (i % 7 === 0 && i < 29) throwMini(id);
        await new Promise((r) => setTimeout(r, 40));
        inputMini("animate");
      }
      inputMini("hide");
    }, id);
  }
  const overlays = await p.evaluate(() => window.overlays);
  console.log(overlays, errors.slice(0, 3));
  for (const key of ["playWipe", "playFrost", "shield"])
    assert(overlays?.includes(key), key);
  await p.evaluate(async () => {
    inputMini("normal");
    for (let i = 0; i < airIcons.length; i++) {
      throwMini(i);
      await new Promise((r) => setTimeout(r, 45));
      inputMini("animate");
    }
  });
  await p.waitForTimeout(800);
  await p.evaluate(() => inputMini("animate"));
  console.log(errors);
  assert(await p.evaluate(() => window.deltas > 0));
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
