import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { pathToFileURL } from "node:url";
const b = await chromium.launch({
  channel: "msedge",
  args: [
    "--mute-audio",
    "--use-fake-device-for-media-stream",
    "--use-fake-ui-for-media-stream",
  ],
});
try {
  const context = await b.newContext();
  const errors = [];
  context.on("page", (p) =>
    p.on("pageerror", (e) => {
      errors.push(e.message);
      console.log(e.message);
    }),
  );
  context.setDefaultTimeout(4500);
  await context.route("http://localhost:14642/**", (r) => {
    const f = new URL(r.request().url()).pathname.slice(1);
    if (!/^[a-z0-9.-]+$/.test(f) || !fs.existsSync("public/studio/" + f))
      return r.abort();
    return r.fulfill({ path: "public/studio/" + f });
  });
  const p = await context.newPage(),
    w = await context.newPage();
  const url = "http://localhost:14642/index.html?";
  await w.goto(url + "widget");
  await p.goto(url);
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
  const data = {
    title: "Bipovo",
    engine,
    id: "a",
    rooms: { x: "House" },
    icons: {},
    peers: ["a", "b", "c"].map((id) => ({
      id,
      name: id,
      room: "x",
      radio: true,
      presence: "online",
    })),
    speaking: [],
    scene: null,
    voice: true,
  };
  for (const size of ["normal", "small", "tiny"]) {
    await w.evaluate(
      (size) => localStorage.setItem("efir.widgetSize", size),
      size,
    );
    for (const local of [true, false]) {
      const id = local ? "__microphone" : "b";
      await p.evaluate((d) => efirUpdate(d), {
        ...data,
        transmitting: local ? "room" : "",
        speaking: local ? [] : ["b", "c"],
      });
      const selector = '[data-voice-id="' + id + '"]';
      const mini = size === "tiny" ? ".miniTalk " : ".speakerTag ";
      await w.locator(mini + selector).waitFor();
      const sample = async (value) =>
        p.evaluate(
          ({ id, value }) => {
            efirNotify("level", { id, value });
            const el = document.querySelector(
              '#desks [data-voice-id="' + id + '"] .bar',
            );
            return [
              el?.getAttribute("d"),
              el && getComputedStyle(el).animationName,
              document
                .querySelector('#desks [data-voice-id="c"] .bar')
                ?.getAttribute("d"),
              Array.from(el.parentElement.querySelectorAll(".bar"),bar=>bar.getAttribute("d")),
            ];
          },
          { id, value },
        );
      const low = await sample(0.05),
        high = await sample(0.7);
      console.log(size, id, low, high);
      assert.notEqual(low[0], high[0]);
      assert.equal(high[1], "none");
      assert.deepEqual(high[3], [4,7,9,10,9,7,4].map((h,i)=>`M${50.5+i*4} ${49-h/2}v${h}`));
      if (!local) assert.equal(high[2], "M50.5 48v2");
      await w.waitForFunction(
        (sel) => document.querySelector(sel)?.style.height === "14px",
        mini + selector + " i:nth-child(4)",
      );
      await sample(0);
      await w.waitForFunction(
        (sel) => document.querySelector(sel)?.style.height === "2px",
        mini + selector + " i",
      );
    }
  }
  await p.evaluate(() => sound());
  const latency = p.locator("#popup .fastVoice input");
  assert.equal(await latency.count(), 0);
  await p.keyboard.press("Escape");
  await p.evaluate(() => {
    window.localVoiceAvailable = () => true;
    sound();
  });
  assert.equal(await latency.isChecked(), false);
  await latency.check();
  await p.keyboard.press("Escape");
  await p.evaluate(() => sound());
  assert.equal(await latency.isChecked(), true);
  await latency.uncheck();
  await p.keyboard.press("Escape");
  // Pass a generated sound through the actual capture worklet, Opus encoder and decoder.
  const ts = (await import("typescript")).default;
  const audioJS = ts.transpileModule(
    fs
      .readFileSync("src/homeAudio.ts", "utf8")
      .replace(/^import .*voiceDiagnostics.*$/m,()=>fs.readFileSync("src/voiceDiagnostics.ts","utf8"))
      .replace(
        /^import capture.*$/m,
        "const capture=URL.createObjectURL(new Blob([" +
          JSON.stringify(fs.readFileSync("src/capture.js", "utf8")) +
          '],{type:"text/javascript"}));',
      ),
    {
      compilerOptions: {
        target: ts.ScriptTarget.ES2022,
        module: ts.ModuleKind.ESNext,
      },
    },
  ).outputText;

  await p.route("**/meter-test.js", (r) =>
    r.fulfill({ body: audioJS, contentType: "text/javascript" }),
  );
  await p.bringToFront();
  await p.mouse.click(1, 1);
  await p.evaluate(async () => {
    const { HomeAudio } = await import("/meter-test.js");
    const ctx = new AudioContext(),
      tone = ctx.createOscillator(),
      gain = ctx.createGain(),
      out = ctx.createMediaStreamDestination();
    await ctx.resume();
    tone.connect(gain).connect(out);
    gain.gain.value = 0.14;
    tone.start();
    const audio = new HomeAudio(
      () => 1,
      () => {},
      (id, value) => {
        window[id] = value;
        efirNotify("level", { id, value });
      },
      () => {
        throw Error("codec");
      },
    );
    window.testTone = gain;
    window.receiver = audio;
    let n=0;
    const held=[];
    window.cleanupAudio = () => {
      audio.close();
      tone.stop();
      ctx.close();
    };
    await audio.start(
      out.stream,
      function send(packet,repair) {
        if(n<50){
          // Simulate dropping the start, an internal 100 ms burst and one isolated frame.
          if(n!==0 && (n<14 || n>=19) && n!==30)
            audio.receive("repairPath",packet,repair);
          if(n===49)window.recoveredCount=audio.streams.get("repairPath").order.next;
          if(n===0)window.expectedEnd=(new DataView(Uint8Array.from(atob(packet),c=>c.charCodeAt(0)).buffer).getUint16(2)+50)&65535;
        }
        // Send one real Opus frame after the next three, like a delayed IPC call.
        if(n===6) window.oneLate=packet;
        else {
          audio.receive("b",packet);
          if(n===9) audio.receive("b",window.oneLate);
        }
        // Same generated tone, delayed in order on only the second path.
        n++;
        if(n>=12 && n<26) held.push(packet);
        else {
          for(const data of held.splice(0)) audio.receive("delayed",data);
          audio.receive("delayed",packet);
        }
      },
      () => true,
      "__microphone",
    );
  });
  await p.waitForFunction(() => window.__microphone > 0.2 && window.b > 0.2);
  await w.waitForFunction(() =>
    [...document.querySelectorAll(".miniTalk .miniBars i")].some(
      (i) => parseFloat(i.style.height) > 3,
    ),
  );
  await p.waitForFunction(()=>window.recoveredCount!==undefined && window.repairPath>0.1);
  assert(await p.evaluate(()=>window.recoveredCount===window.expectedEnd));
  await p.waitForFunction(()=>window.receiver.streams.get("delayed")?.playout.target > .32 && window.delayed > .1);
  await p.evaluate(() => {
    window.testTone.gain.value = 0;
  });
  await p.waitForFunction(() => window.__microphone === 0 && window.b < 0.01);
  await w.waitForFunction(() =>
    [...document.querySelectorAll(".miniTalk .miniBars i")].every(
      (i) => i.style.height === "2px",
    ),
  );
  await p.evaluate(() => window.cleanupAudio());
  console.log("Opus loop OK");
  await p.goto(
    pathToFileURL("release/preview/Bipovo-15.html").href + "?widget#music",
  );
  await p.evaluate(() => {
    const ctx = new AudioContext(),
      src = ctx.createOscillator(),
      out = ctx.createMediaStreamDestination();
    src.connect(out);
    src.start();
    navigator.mediaDevices.getUserMedia = async () => {
      await ctx.resume();
      return out.stream;
    };
  });
  await p.locator("#ptt").hover();
  await p.mouse.down();
  await p.waitForFunction(() =>
    [...document.querySelectorAll("#mini .miniBars i")].some(
      (i) => parseFloat(i.style.height) > 2,
    ),
  );
  await p.mouse.up();
  assert.deepEqual(errors, []);
  console.log("Meters OK");
} finally {
  await b.close();
}
