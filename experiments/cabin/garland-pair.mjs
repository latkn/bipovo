import { chromium } from "@playwright/test";
import { readFileSync, existsSync } from "node:fs";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { createInterface } from "node:readline";
import assert from "node:assert/strict";
import { PhotoLink } from "../../src/photoLink.ts";
import { restorePrints } from "../../src/printRefs.ts";

const slots = process.argv.includes("--slots");
const hub = spawn("server/target/debug/examples/photo_pair", [], {
  windowsHide: true,
  stdio: ["pipe", "pipe", "inherit"],
});
console.log("stdio", hub.pid, process.cwd(), new Date().toISOString());
const exited = once(hub, "exit");
const lines = createInterface({ input: hub.stdout });
let browser;
try {
  const hello = JSON.parse(
    (await once(lines, "line", { signal: AbortSignal.timeout(10000) }))[0],
  );
  const { room, ids } = hello;
  assert(ids && ids[0] !== ids[1]);
  const pages = [],
    cache = [],
    errors = [];
  const fail = (e) => {
    errors.push(e);
    console.error(String(e).slice(0, 200));
  };
  const links = ids.map(
    (_, i) =>
      new PhotoLink((packet) => hub.stdin.write(JSON.stringify([i, packet]) + "\n")),
  );
  links.forEach((l) => l.receive({ type: "welcome", photoChunks: true }));
  lines.on("line", (line) => {
    try {
      const [i, raw] = JSON.parse(line);
      const m = links[i].receive(raw);
      if (!m) return;
      if (m.type === "error" || m.conflict)
        throw Error(JSON.stringify(m).slice(0, 160));
      if (slots && (m.type === "party" || m.type === "toy")) {
        pages[i]
          .evaluate((packet) => {
            if (packet.type === "toy") window.efirNotify("toy", packet);
            else {
              window.data.party = packet;
              efirUpdate(window.data);
            }
          }, m)
          .catch(fail);
        return;
      }
      if (m.type !== "studio" || !m.data) return;
      console.log(
        "scene",
        i,
        m.data.rev,
        m.photoBase,
        JSON.stringify(m).length,
      );
      if (!slots && m.data.rev >= 3) assert.equal(m.photoBase, m.data.rev - 1);
      if (m.photoBase !== undefined) assert(restorePrints(m, cache[i]));
      cache[i] = m.data;
      pages[i]
        .evaluate((s) => {
          window.data.scene = s;
          efirUpdate(window.data);
        }, m.data)
        .catch(fail);
    } catch (e) {
      fail(e);
    }
  });
  browser = await chromium.launch({
    channel: "msedge",
    args: ["--mute-audio"],
  });
  for (const [i, width] of [980, 1110].entries()) {
    const p = await browser.newPage({
      viewport: { width, height: 740 + i * 60 },
    });
    pages.push(p);
    p.setDefaultTimeout(7500);
    p.on("pageerror", fail);
    await p.route("**/*", (route) => {
      const url = new URL(route.request().url());
      if (
        url.origin !== "http://localhost:14642" ||
        !/^\/[a-z0-9.-]+$/.test(url.pathname)
      )
        return route.abort();
      const file = "public/studio" + url.pathname;
      if (!existsSync(file)) return route.abort();
      if (url.pathname === "/index.html")
        return route.fulfill({
          contentType: "text/html; charset=utf-8",
          body: readFileSync(file, "utf8")
            .replace("<html ", '<html data-studio="office" ')
            .replace("</body>", '<script src="cabin-pixi.js"></script></body>'),
        });
      return route.fulfill({ path: file });
    });
    await p.goto("http://localhost:14642/index.html");
    await p.exposeFunction("sendGame", (op, value) => {
      if (slots) links[i].send({ op, ...value });
    });
    await p.exposeFunction("saveScene", (v) => {
      console.log("save", i, v.rev, JSON.stringify(v).length);
      links[i].send({ op: "studioSave", ...v });
    });
    await p.evaluate(
      ({ room, ids, i }) => {
        window.addEventListener("efir-studio", ({ detail: { op, value } }) => {
          if (op === "scene") window.saveScene(value);
          if (op === "party" || op === "toy") window.sendGame(op, value);
        });
        window.data = {
          engine: {
            cfg: {
              idle: 30,
              idle_reset: 120,
              every: [600, 1500, 7200],
              duration: [30, 300, 1200],
              enabled: [false, true, false],
              mode: "studio",
            },
            day: { done: 0, active: 0 },
            used: [0, 0, 0],
            current: null,
            left: 1500,
          },
          rooms: { [room]: "Home" },
          peers: ids.map((id, j) => ({
            room,
            id,
            name: ["Owner", "Guest"][j],
            presence: "online",
            radio: true,
          })),
          icons: {},
          id: ids[i],
          title: "Test",
          speaking: [],
          voice: true,
          admin: i === 0,
          airSupported: true,
          photoChunks: true,
          toyEditing: true,
          party: { rev: 0, data: {} },
          scene: null,
        };
        efirUpdate(window.data);
      },
      { ...hello, i },
    );
  }
  const [a, b] = pages;
  const photo = (p) => p.locator('.placed[data-prop="8"]');
  async function check(rev, x) {
    for (const [i, p] of pages.entries()) {
      await p.waitForFunction((r) => window.data.scene?.rev === r, rev);
      if (rev === 1) continue;
      await photo(p).waitFor();
      const items = cache[i].byRoom[room].objects.filter((o) => o.id === 8);
      assert.equal(items.length, 1);
      console.log("position", i, items[0].wireX);
      if (x) assert(Math.abs(items[0].wireX - x) < 2);
      else assert.equal(items[0].wireX, undefined);
      assert.equal(await photo(p).evaluate((el) => el.matches(".onWire")), !!x);
    }
    await a.waitForTimeout(850);
    if (x)
      for (const p of pages) {
        const box = await photo(p).boundingBox(),
          wire = await p.locator(".timber").boundingBox();
        assert(
          Math.abs(((box.x + box.width / 2 - wire.x) / wire.width) * 100 - x) <
            2,
        );
      }
    if (rev >= 2)
      assert(cache[0].library[0].printView === cache[1].library[0].printView);
    assert.equal(errors.length, 0);
  }
  async function hang(p, f) {
    const point = await p.locator(".timber").evaluate((svg, f) => {
      const m = svg.getScreenCTM(),
        x = f * svg.viewBox.baseVal.width;
      return [
        m.e + x * m.a,
        m.f + (3 + 8 * Math.abs(Math.sin((x * Math.PI) / 80))) * m.d,
      ];
    }, f);
    await photo(p).hover();
    await p.mouse.down();
    await p.mouse.move(...point, { steps: 14 });
    await p.waitForSelector(".printPeg:visible");
    await p.mouse.up();
  }
  async function view(p) {
    await photo(p).click();
    await p.waitForFunction(
      () => document.querySelector(".printViewer img")?.naturalWidth === 900,
    );
    assert.equal(
      await p.locator(".printViewer img").evaluate((img) => img.naturalHeight),
      600,
    );
    assert.equal(await p.locator(".photoDelete").isVisible(), p === a);
    await p.click(".viewClose");
  }
  links[0].send({
    op: "studioSave",
    rev: 0,
    data: {
      title: "Test",
      library: [],
      byRoom: {
        [room]: {
          sky: 3,
          left: 0,
          right: 6,
          objects: slots
            ? [200, 203, 206, 209].map((id, j) => ({
                id,
                x: 16 + 22 * j,
                y: 50,
              }))
            : [{ id: 112, x: 46, y: 54 }],
        },
      },
    },
  });
  await check(1);
  if (slots) {
    const machine = (p) => p.locator('.placed[aria-label^="Автомат"]');
    for (const p of pages) {
      await machine(p).waitFor();
      await p.evaluate(() => {
        Math.random = () => 0.42;
      });
    }
    const spin = async (p, n) => {
      await machine(p).click();
      for (const page of pages)
        await page.waitForFunction(
          (n) => window.data.party.rev === n && window.data.scene.rev === n + 1,
          n,
        );
      console.log("Accepted", n);
      await p.waitForTimeout(1550);
    };
    await spin(a, 1);
    await machine(a).click();
    await a.waitForSelector(".dailyResult");
    assert.equal(await a.evaluate(() => window.data.party.rev), 1);
    await spin(b, 2);
    await spin(a, 3);
    await a.evaluate(() => {
      const now = Date.now.bind(Date);
      Date.now = () => now() + 31000;
    });
    await spin(a, 4);
    await b.evaluate(() => {
      Math.random = () => 0.999;
    });
    await machine(b).click();
    await Promise.all(
      pages.map(async (page) => {
        await page.waitForSelector(".flyingJackpot");
        console.log("chain", pages.indexOf(page));
        await page.waitForSelector("#desks .jackpotChain");
        await machine(page).waitFor({ state: "detached" });
        assert(
          await page.evaluate(() =>
            window.data.party.data.jackpots.includes(window.data.peers[1].id),
          ),
        );
      }),
    );
    assert.equal(errors.length, 0);
  } else {
    await a.click('.placed[data-prop="112"]');
    const png = await a.evaluate(() => {
      const c = document.createElement("canvas");
      c.width = 900;
      c.height = 600;
      const g = c.getContext("2d");
      for (let i = 0; i < 600; i++) {
        g.fillStyle = "hsl(" + (210 + i / 4) + " 80% 60%)";
        g.fillRect(0, i, 900, 1);
      }
      g.fillStyle = "#ffeda0";
      g.beginPath();
      g.arc(560, 300, 125, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = "#302254";
      for (let i = 0; i < 900; i += 5)
        g.fillRect(
          i,
          375 + 70 * Math.sin(i / 110) + 20 * Math.sin(i / 27),
          5,
          400,
        );
      return c.toDataURL().split(",")[1];
    });
    await a.locator(".photoLab input").setInputFiles({
      name: "test.png",
      mimeType: "image/png",
      buffer: Buffer.from(png, "base64"),
    });
    await a.waitForSelector(".photoDrop img:visible");
    await a.click(".photoLab .primary");
    await check(2);
    await a.waitForTimeout(1800);
    await hang(a, 0.31);
    await check(3, 31);
    await view(b);
    const desk = await b.locator(".playmat").boundingBox();
    await photo(b).hover();
    await b.mouse.down();
    await b.mouse.move(
      desk.x + desk.width * 0.26,
      desk.y + desk.height * 0.42,
      {
        steps: 15,
      },
    );
    await b.waitForTimeout(300);
    await b.mouse.up();
    await check(4);
    await hang(b, 0.71);
    await check(5, 71);
    await view(a);
    assert.equal(errors.length, 0);
  }
  console.log("PASS");
} finally {
  hub.stdin.end();
  await browser?.close();
  console.log("exit", await exited);
}
