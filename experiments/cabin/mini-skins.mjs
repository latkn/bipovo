import { chromium } from "@playwright/test";
import fs from "node:fs";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  channel: "msedge",
  args: ["--mute-audio"],
});
try {
  const p = await browser.newPage();
  const errors = [];
  p.on("pageerror", (e) => {
    errors.push(e.message);
    console.log(e.message);
  });
  p.setDefaultTimeout(5000);
  await p.route("http://localhost:14642/**", (route) => {
    const f = new URL(route.request().url()).pathname.slice(1);
    if (
      !/^(?:(?:assets|studio)\/)?[a-zA-Z0-9_-]+\.[a-z0-9]+$/.test(f) ||
      !fs.existsSync("dist/" + f)
    )
      return route.abort();
    return route.fulfill({ path: "dist/" + f });
  });
  const url = "http://localhost:14642/index.html?";
  const engine = {
    cfg: {
      idle: 30,
      idle_reset: 120,
      every: [600, 1500, 7200],
      duration: [30, 300, 1200],
      enabled: [false, true, false],
      mode: "studio",
    },
    day: { done: 0, active: 0 },
    used: [0, 80, 0],
    current: null,
    left: 242,
  };
  await p.addInitScript((engine) => {
    if (location.search !== "?widget") return;
    window.isTauri = true;
    window.__TAURI_EVENT_PLUGIN_INTERNALS__ = { unregisterListener() {} };
    window.__TAURI_INTERNALS__ = {
      metadata: { currentWindow: { label: "widget" } },
      transformCallback: () => 1,
      invoke: async (op, args) => {
        if (op === "get_language") return "ru";
        if (op === "control" && args.op === "get") return { e: engine };
        return 1;
      },
    };
  }, engine);
  for (const [size, width, height] of [
    ["normal", 158, 198],
    ["small", 140, 160],
    ["tiny", 140, 70],
  ]) {
    await p.setViewportSize({ width, height });
    await p.goto(url + "widget");
    await p.waitForFunction(
      () =>
        typeof window.efirUpdate === "function" &&
        document.body.classList.contains("nativeMini"),
    );
    assert.equal(await p.locator("iframe").count(), 0);
    await p.evaluate(
      ({ size, engine }) => {
        localStorage.setItem("efir.widgetSize", size);
        const data = (window.widgetData = {
          title: "Деревня",
          engine,
          id: "a",
          rooms: { x: "Главная" },
          icons: {},
          peers: ["a", "b"].map((id, i) => ({
            id,
            name: i ? "Регина" : "Миша",
            room: "x",
            radio: true,
            presence: "online",
          })),
          speaking: [],
          scene: null,
          voice: true,
        });
        efirUpdate(data);
        efirNotify("wave", "b");
        efirUpdate(data);
      },
      { size, engine },
    );

    await p.addStyleTag({
      content:
        "#mini .machine,#mini .pin,#mini .bitmap,.miniSender,.visitorWave{visibility:hidden!important} *{animation:none!important;transition:none!important}",
    });
    const atlas = [];
    for (let i = 0; i < 5; i++) {
      await p.evaluate((i) => {
        const mini = document.querySelector("#mini"),
          talk = mini.querySelector(".miniTalk");
        mini.classList.toggle("quiet", i === 1);
        const button = mini.querySelector('[data-act="mute"]');
        button.innerHTML = icon(i === 1 ? "mute" : "audio");
        talk.setAttribute("aria-pressed", String(i === 2));
        talk.setAttribute("aria-disabled", String(i === 3));
        talk.innerHTML =
          icon("mic") +
          (sizeMode === "tiny"
            ? ""
            : i === 2
              ? "Говорю"
              : i === 4
                ? "Всем"
                : "В эфир");
      }, i);
      const png = await p.screenshot({ omitBackground: true });
      const raw = await p.evaluate(async (bytes) => {
        const img = await createImageBitmap(
          new Blob([Uint8Array.from(atob(bytes), (c) => c.charCodeAt(0))], {
            type: "image/png",
          }),
        );
        const canvas = document.createElement("canvas");
        canvas.width = innerWidth;
        canvas.height = innerHeight;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0);
        const data = new Uint8Array(
          ctx.getImageData(0, 0, innerWidth, innerHeight).data.buffer,
        );
        let result = "";
        for (let k = 0; k < data.length; k += 8192)
          result += String.fromCharCode(...data.slice(k, k + 8192));
        return btoa(result);
      }, png.toString("base64"));
      atlas.push(Buffer.from(raw, "base64"));
    }
    fs.mkdirSync(".tmp-mini-skins", { recursive: true });
    fs.writeFileSync(".tmp-mini-skins/" + size + ".rgba", Buffer.concat(atlas));
    console.log(size, atlas[0].length);
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
