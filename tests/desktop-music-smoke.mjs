import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
import fs from "node:fs";
const b = await chromium.launch({
  channel: "msedge",
  args: ["--autoplay-policy=no-user-gesture-required", "--mute-audio"],
});
try {
  const p = await b.newPage({ viewport: { width: 980, height: 760 } });
  await p.addInitScript(()=>Object.defineProperty(navigator,"userAgent",{value:"Macintosh"}));
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  await p.route("http://localhost:14642/**", async (route) => {
    const name = new URL(route.request().url()).pathname.slice(1);
    if (!name)
      return route.fulfill({
        contentType: "text/html",
        body: '<iframe src="/index.html" width="930" height="700"></iframe><iframe src="/index.html" width="930" height="700"></iframe>',
      });
    if (!/^[a-z0-9.-]+$/.test(name)) return route.abort();
    const file = "public/studio/" + name;
    if (!fs.existsSync(file)) return route.abort();
    return route.fulfill({ path: file });
  });
  await p.addInitScript(source=>{
      // Playwright routing cannot intercept worklet fetches on Edge.
      const add=Worklet.prototype.addModule;
      Worklet.prototype.addModule=function(url,...args){
        if(url==="/studio/deck-capture.js")url=URL.createObjectURL(new Blob([source],{type:"text/javascript"}));
        return add.call(this,url,...args);
      };
    },fs.readFileSync("public/studio/deck-capture.js","utf8"));
    await p.goto("http://localhost:14642/");
  await p.evaluate(() => {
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
    const data = {
      engine,
      online: true,
      catVisit: {
        room: "a",
        start: Date.now() - 4000,
        rise: Date.now() + 60000,
      },
      rooms: { a: "Общая" },
      icons: {},
      peers: [
        { id: "1", name: "Саша", room: "a", presence: "online", radio: true },
        { id: "2", name: "Аня", presence: "online", room: "a", radio: true },
      ],
      voice: true,
      admin: true,
      title: "Привет",
      speaking: [],
      scene: null,
    };
    window.paint = () =>
      [0, 1].forEach((i) =>
        frames[i].efirUpdate({ ...data, id: String(i + 1) }),
      );
    window.packets = 0;
    window.addEventListener("efir-studio", ({ detail: { op, value } }) => {
      if (op === "meow") window.meow = true;
      if (op === "volume") window.volTest = value;
      if (op !== "deckSend") return;
      if (value.op === "dj") {
        data.peers[0].dj = value.source;
        paint();
      }
      if (value.op === "music") {
        window.packets++;
        frames[1].efirNotify("music", {
          room: value.room,
          from: "1",
          data: value.data,
        });
      }
    });
    window.speak = (v) => {
      data.speaking = v ? ["1"] : [];
      paint();
    };
    paint();
  });
  const [, host, guest] = p.frames();
  await guest.evaluate(() => {
    const original = GainNode.prototype.connect;
    GainNode.prototype.connect = function (node, ...args) {
      if (node === this.context.destination) {
        window.probe = this.context.createAnalyser();
        original.call(this, window.probe);
      }
      return original.call(this, node, ...args);
    };
    window.level = () => {
      if (!window.probe) return 0;
      const samples = new Float32Array(probe.fftSize);
      probe.getFloatTimeDomainData(samples);
      return Math.max(...samples);
    };
  });
  await host.waitForSelector("#kitty[data-visit=nap]", {
    state: "attached",
    timeout: 3500,
  });
  await host.evaluate(async()=>{
    run("deck");
    navigator.mediaDevices.getDisplayMedia=async()=>{throw new DOMException("Denied","NotAllowedError")};
    await $("startStream").onclick({currentTarget:$("startStream")});
    if(!$("deckError")?.innerText.includes("доступ"))throw Error("denied capture hidden");
    navigator.mediaDevices.getDisplayMedia=async()=>new MediaStream();
    await $("startStream").onclick({currentTarget:$("startStream")});
    if(!$("deckError")?.innerText.includes("без звука"))throw Error("missing track hidden");
    // Reopening the mixer must not revive an earlier capture request.
    let resolveCapture;
    navigator.mediaDevices.getDisplayMedia=()=>new Promise(resolve=>{resolveCapture=resolve});
    const pending=$("startStream").onclick({currentTarget:$("startStream")});
    close();
    run("deck");
    const stale={readyState:"live",stop(){this.readyState="ended"}};
    resolveCapture({getAudioTracks:()=>[stale],getVideoTracks:()=>[],getTracks:()=>[stale]});
    await pending;
    if(stale.readyState!=="ended"||!$("deckError")?.hidden)throw Error("stale capture affected new mixer");
    let stopped=false;
    navigator.mediaDevices.getUserMedia=async()=>({getTracks:()=>[{stop(){stopped=true}}]});
    navigator.mediaDevices.enumerateDevices=async()=>[{kind:"audioinput",label:"BlackHole 2ch",deviceId:"virtual"}];
    await $("deckPrivacy").nextElementSibling.onclick();
    if(!stopped || $("captureDevice").value!=="virtual")throw Error("virtual input discovery");
    delete navigator.mediaDevices.getUserMedia;
    delete navigator.mediaDevices.enumerateDevices;
    close();
  });
  await host.evaluate(() => {
    navigator.mediaDevices.getDisplayMedia = async () => {
      const c = new AudioContext({ sampleRate: 48000 });
      window.fake = c;
      const source = c.createOscillator(),
        dest = c.createMediaStreamDestination();
      source.connect(dest);
      window.testTone = source;
      source.start();
      await c.resume();
      return dest.stream;
    };
    document.querySelector("#kitty").click();
    run("deck");
    document.querySelector("#startStream").click();
  });
  await p.waitForFunction(() => window.packets > 25, null, { timeout: 8000 });
  await p.waitForTimeout(1500);
  const level = () => guest.evaluate(() => window.level());
  const before = await level();
  console.log("packets", await p.evaluate(() => packets), "level", before);
  assert.ok(before > 0.05);
  assert.ok(await p.evaluate(() => window.meow));
  await p.evaluate(() => speak(true));
  await p.waitForTimeout(450);
  const quieter = await level();
  console.log("voice priority", quieter);
  assert.ok(quieter > 0 && quieter < before * 0.5);
  await p.evaluate(() => speak(false));
  await guest.evaluate(() => {
    run("sound");
    const slider = document.querySelector("#vol");
    slider.value = "165";
    slider.dispatchEvent(new Event("input"));
    close();
    run("deck");
    if (
      document.querySelector("#vol") ||
      !document.querySelector("#musicLevel")
    )
      throw Error("Music controls missing");
  });
  assert.equal(await p.evaluate(() => volTest), 165);
  await guest.waitForFunction(
    () =>
      document.querySelector("#deckSignal")?.textContent === "Сигнал получен",
    null,
    { timeout: 3500 },
  );
  await p.evaluate(() =>
    document.querySelectorAll("iframe")[1].scrollIntoView(),
  );
  await p.waitForTimeout(500);
  await p.screenshot({ path: ".tmp-deck.png" });
  await host.evaluate(() => window.testTone.stop());
  await host.waitForFunction(
    () =>
      document
        .querySelector("#deckSignal")
        ?.textContent.includes("Источник молчит"),
    null,
    { timeout: 9000 },
  );
  await guest.waitForFunction(
    () => document.querySelector("#deckSignal")?.textContent.includes("тишина"),
    null,
    { timeout: 5000 },
  );
  await guest.evaluate(() => {
    close();
    document.querySelector(".tableLamp").click();
  });
  await p.waitForTimeout(550);
  assert.equal(
    await guest.evaluate(() => localStorage.getItem("bipovo.musicMuted")),
    "1",
  );
  await host.evaluate(() => {
    close();
    run("tones");
  });
  assert.deepEqual(await host.locator("#villageTones input").evaluateAll(inputs=>inputs.map(el=>el.dataset.cue).sort()),["arrive","room","back","wave","meow","prepare","overrun","breakStart","breakEnd","toys","level"].sort());
  assert.deepEqual(errors, []);
  console.log(
    "Music, automatic reception, voice gain, ducking, local mute and village controls OK",
  );
} finally {
  await b.close();
}
