import { chromium } from "@playwright/test";
import { spawn } from "node:child_process";
import { createInterface } from "node:readline";
import { once } from "node:events";
import fs from "node:fs";
import assert from "node:assert/strict";
import ts from "typescript";
const seconds = Number(process.argv[2] || 25);
const stallMs = Number(process.argv[3] || 0);
const talkMs = Number(process.argv[4] || 5400);
const senderStallMs = Number(process.argv[5] || 0);
const read = (file) => fs.readFileSync(file, "utf8");
const voice = ts.transpileModule(
  read("src/homeAudio.ts")
    .replace(/^import .*voiceDiagnostics.*$/m, () =>
      read("src/voiceDiagnostics.ts"),
    )
    .replace(
      /^import capture.*$/m,
      () =>
        "const capture=URL.createObjectURL(new Blob([" +
        JSON.stringify(read("src/capture.js")) +
        '],{type:"text/javascript"}));',
    ),
  {
    compilerOptions: {
      target: ts.ScriptTarget.ES2022,
      module: ts.ModuleKind.ESNext,
    },
  },
).outputText;
// No audio leaves the worklet. Report aggregate signal levels and gaps only.
const probe = `registerProcessor("monitor",class extends AudioWorkletProcessor{
  started=false; blocks=0; quiet=0; longest=0; gaps=0; sum=0; peak=0; total=0;
  process(inputs){
    const x=inputs[0][0];let energy=0;
    if(x)for(const v of x){energy+=v*v;this.peak=Math.max(this.peak,Math.abs(v))}
    if(energy>1e-10){
      if(this.quiet>=2)this.gaps++;
      this.longest=Math.max(this.longest,this.quiet);
      this.total+=this.quiet;this.quiet=0;this.started=true;
    }else if(this.started)this.quiet++;
    if(this.started){
      this.sum+=energy;
      if(++this.blocks%75===0){
        this.port.postMessage({ms:this.blocks*128/48,rms:Math.sqrt(this.sum/9600),peak:this.peak,gaps:this.gaps,longest:this.longest*128/48,silent:this.total*128/48,tail:this.quiet*128/48});
        this.sum=0;
      }
    }
    return true;
  }
})`;
const browser = await chromium.launch({
  channel: "msedge",
  args: [
    "--mute-audio",
    "--autoplay-policy=no-user-gesture-required",
    "--disable-background-timer-throttling",
    "--disable-renderer-backgrounding",
  ],
});
const hub = spawn("server/target/debug/examples/photo_pair", [], {
  windowsHide: true,
  stdio: ["pipe", "pipe", "inherit"],
});
const done = once(hub, "exit");
let closing = false;
const lines = createInterface({ input: hub.stdout })[Symbol.asyncIterator]();
const faults = [],
  sent = { music: 0, rtp: 0 },
  received = { music: 0, rtp: 0 };
try {
  const { room, ids } = JSON.parse((await lines.next()).value);
  let pages;
  pages = await Promise.all(
    [0, 1].map(async (i) => {
      const p = await browser.newPage({
        viewport: { width: 980, height: 760 },
      });
      p.setDefaultTimeout(9000);
      p.on("pageerror", (e) => {
        faults.push(e.message);
        console.error(e.message);
      });
      await p.route("**/*", (route) => {
        const u = new URL(route.request().url());
        if (
          u.origin !== "http://localhost:14642" ||
          !/^\/[a-z0-9.-]+$/.test(u.pathname)
        )
          return route.abort();
        if (u.pathname === "/voice.js")
          return route.fulfill({ body: voice, contentType: "text/javascript" });
        const file = "public/studio" + u.pathname;
        return fs.existsSync(file)
          ? route.fulfill({ path: file })
          : route.abort();
      });
      await p.exposeFunction("relay", async (m) => {
        if (closing) return;
        if (m.op in sent) sent[m.op]++;
        hub.stdin.write(JSON.stringify([i, m]) + "\n");
        if (m.op === "dj")
          await Promise.all(
            pages.map((q) =>
              q.evaluate((source) => {
                modelTest.peers[0].dj = source;
                efirUpdate(modelTest);
              }, m.source),
            ),
          );
      });
      await p.addInitScript(
        (source) => {
          // Playwright routing cannot intercept worklet fetches on Edge.
          const add = Worklet.prototype.addModule;
          Worklet.prototype.addModule = function (url, ...args) {
            if (url === "/studio/deck-capture.js")
              url = URL.createObjectURL(
                new Blob([source], { type: "text/javascript" }),
              );
            return add.call(this, url, ...args);
          };
        },
        fs.readFileSync("public/studio/deck-capture.js", "utf8"),
      );
      await p.goto("http://localhost:14642/index.html");
      await p.evaluate(
        async ({ i, room, ids, probe, seconds }) => {
          const { HomeAudio } = await import("/voice.js");
          window.stats = { music: [], radio: [] };
          // Measure the stages on synthetic input. A packet leaving the hub
          // doesn't mean that a buffer was actually scheduled on the listener.
          const stages = {
            captured: 0, encoded: 0, delivered: 0, decoded: 0, scheduled: 0,
            adjusted: 0, adjustmentMs: 0, restarts: 0, minLead: Infinity, maxLead: 0,
          };
          let captureClock, playbackClock, captureStart, playbackStart, end;
          window.stageTotals = () => {
            const { captured, encoded, ...receiver } = stages;
            if (!i) return {
              captured, encoded,
              captureMs: captureClock && Math.round((captureClock.currentTime - captureStart) * 1000),
            };
            return {
              ...receiver,
              adjustmentMs: Math.round(stages.adjustmentMs),
              playbackMs: playbackClock && Math.round((playbackClock.currentTime - playbackStart) * 1000),
              remainingMs: end && Math.round((end - playbackClock.currentTime) * 1000),
            };
          };
          window.AudioWorkletNode = class extends AudioWorkletNode {
            constructor(ctx, name, options) {
              super(ctx, name, options);
              if (name !== "deck-capture") return;
              captureClock = ctx;
              this.port.addEventListener("message", () => {
                captureStart ??= ctx.currentTime;
                stages.captured++;
              });
            }
          };
          const encode = AudioEncoder.prototype.encode;
          AudioEncoder.prototype.encode = function (data) {
            if (data.numberOfChannels === 2) stages.encoded++;
            return encode.call(this, data);
          };
          const musicCodecs = new WeakSet();
          const configure = AudioDecoder.prototype.configure;
          AudioDecoder.prototype.configure = function (config) {
            if (config.numberOfChannels === 2) musicCodecs.add(this);
            return configure.call(this, config);
          };
          const decode = AudioDecoder.prototype.decode;
          AudioDecoder.prototype.decode = function (chunk) {
            if (musicCodecs.has(this)) stages.decoded++;
            return decode.call(this, chunk);
          };
          const start = AudioBufferSourceNode.prototype.start;
          AudioBufferSourceNode.prototype.start = function (at, ...rest) {
            if (this.context === playbackClock && this.buffer?.numberOfChannels === 2) {
              playbackStart ??= playbackClock.currentTime;
              const lead = Math.round((at - playbackClock.currentTime) * 1000);
              if (!end) stages.startupMs = lead;
              if (end && at - end > 0.001) {
                stages.restarts++;
                stages.firstRestart ??= {
                  atMs: Math.round((playbackClock.currentTime - playbackStart) * 1000),
                  lateMs: Math.round((playbackClock.currentTime - end) * 1000),
                  lead, delivered: stages.delivered, scheduled: stages.scheduled,
                };
              }
              end = at + this.buffer.duration / this.playbackRate.value;
              stages.scheduled++;
              if (this.buffer.length !== 960) stages.adjusted++;
              stages.adjustmentMs += (this.buffer.length - 960) / 48;
              stages.minLead = Math.min(stages.minLead, lead);
              stages.maxLead = Math.max(stages.maxLead, lead);
            }
            return start.call(this, at, ...rest);
          };
          const notify = window.efirNotify;
          window.efirNotify = (op, value) => {
            if (op === "music") stages.delivered++;
            return notify(op, value);
          };
          window.monitor = async (node, key) => {
            const ctx = node.context;
            if (key === "music") {
              const splitter = ctx.createChannelSplitter(2);
              node.connect(splitter);
              const channels = [0, 1].map((i) => {
                const analyser = ctx.createAnalyser();
                analyser.fftSize = 8192;
                analyser.smoothingTimeConstant = 0;
                splitter.connect(analyser, i);
                return analyser;
              });
              window.spectrum = () =>
                channels.map((analyser) => {
                  const bins = new Float32Array(analyser.frequencyBinCount);
                  analyser.getFloatFrequencyData(bins);
                  return [220, 330, 440, 554, 660, 880, 4000, 8000].map(
                    (hz) => {
                      const center = Math.round(
                        (hz * analyser.fftSize) / ctx.sampleRate,
                      );
                      return Math.round(
                        Math.max(...bins.slice(center - 2, center + 3)),
                      );
                    },
                  );
                });
            }
            await ctx.audioWorklet.addModule(
              URL.createObjectURL(
                new Blob([probe], { type: "text/javascript" }),
              ),
            );
            const tap = new AudioWorkletNode(ctx, "monitor");
            node.connect(tap).connect(ctx.destination);
            tap.port.onmessage = (e) => stats[key].push(e.data);
          };
          // Simulate delayed music delivery, independently of the radio path.
          window.holdMusic = (ms) => {
            const notify = window.efirNotify;
            const queue = [];
            window.efirNotify = (op, value) => {
              if (op === "music") queue.push(value);
              else notify(op, value);
            };
            setTimeout(() => {
              window.efirNotify = notify;
              window.burstSize = queue.length;
              for (const packet of queue) notify("music", packet);
            }, ms);
          };
          window.modelTest = {
            id: ids[i],
            title: "Test",
            rooms: { [room]: "A" },
            icons: {},
            online: true,
            voice: true,
            speaking: [],
            scene: null,
            admin: true,
            engine: {
              cfg: {
                duration: [30, 300, 1200],
                every: [600, 1500, 7200],
                enabled: [false, true, false],
                mode: "studio",
              },
              day: { done: 0, active: 0 },
              used: [0, 0, 0],
              current: null,
              left: 242,
            },
            peers: ids.map((id, j) => ({
              id,
              room,
              name: "Test " + j,
              presence: "online",
              radio: true,
            })),
          };
          efirUpdate(modelTest);
          // Office.tsx normally sends this even if the listener only receives.
          setInterval(() => relay({ op: "ping" }), 10000);
          const old = window.villageAudio;
          window.villageAudio = (options, deck) => {
            const ctx = old(options, deck);
            if (deck) {
              playbackClock = ctx;
              const create = ctx.createGain.bind(ctx);
              ctx.createGain = () => {
                const gain = create();
                void monitor(gain, "music");
                return gain;
              };
            }
            return ctx;
          };
          window.voiceTest = new HomeAudio(
            () => 1,
            (id, on) => {
              modelTest.speaking = on ? [id] : [];
              efirUpdate(modelTest);
            },
            () => {},
            () => {
              throw Error("voice fault");
            },
          );
          await voiceTest.resume();
          if (i) await monitor(voiceTest.outputLimiter, "radio");
          window.addEventListener(
            "efir-studio",
            ({ detail: { op, value } }) => {
              if (op === "deckSend") void relay(value);
            },
          );
          window.synth = async (radio) => {
            const ctx = new AudioContext({ sampleRate: 48000 }),
              out = ctx.createMediaStreamDestination();
            if (radio) window.talkSource = ctx;
            const tones = radio
              ? [730]
              : [220, 330, 440, 554, 660, 880, 4000, 8000];
            for (const [j, hz] of tones.entries()) {
              const osc = ctx.createOscillator(),
                gain = ctx.createGain(),
                pan = ctx.createStereoPanner();
              osc.frequency.value = hz;
              gain.gain.value = radio ? 0.16 : 0.065;
              pan.pan.value = radio ? 0 : j % 2 ? 0.6 : -0.6;
              // Follow a steady stereo calibration chord with an original loop.
              // Keep a sustained bass and pad so silence always means a dropout.
              if (!radio) {
                const chords = [
                  [45, 52, 57, 60, 64, 67, 72, 76],
                  [41, 48, 57, 60, 64, 69, 72, 76],
                  [48, 55, 59, 62, 64, 67, 71, 74],
                  [43, 50, 57, 59, 62, 67, 69, 74],
                ];
                gain.gain.setValueAtTime(0.065, ctx.currentTime);
                for (let bar = 0; bar < seconds / 2 + 2; bar++) {
                  const at = 5 + bar * 2;
                  const note = chords[bar % chords.length][j];
                  osc.frequency.setValueAtTime(
                    440 * 2 ** ((note - 69) / 12),
                    at,
                  );
                  if (j >= 4) {
                    gain.gain.setValueAtTime(0.012, at);
                    for (const beat of [0, 1]) {
                      const t = at + beat + (j - 4) / 4;
                      gain.gain.linearRampToValueAtTime(0.12, t + 0.012);
                      gain.gain.exponentialRampToValueAtTime(0.012, t + 0.24);
                    }
                  }
                }
              }
              osc.connect(gain).connect(pan).connect(out);
              osc.start();
            }
            await ctx.resume();
            return out.stream;
          };
          navigator.mediaDevices.getDisplayMedia = () => synth(false);
          window.talk = async () =>
            voiceTest.start(
              await synth(true),
              (data, repair) =>
                relay({ op: "rtp", room, scope: "room", data, repair }),
              () => true,
              "test",
            );
        },
        { i, room, ids, probe, seconds },
      );
      return p;
    }),
  );
  const [a, b] = pages;
  // Don't serialize Rust reads behind a round trip to the browser per packet.
  const pending = [[], []];
  const delivering = [false, false];
  const last = {},
    longestInterval = {};
  let maxBatch = 0;
  async function deliver(i) {
    if (delivering[i]) return;
    delivering[i] = true;
    try {
      while (pending[i].length && !closing) {
        const batch = pending[i].splice(0);
        maxBatch = Math.max(maxBatch, batch.length);
        await pages[i].evaluate((batch) => {
          for (const m of batch) {
            if (m.type === "music") efirNotify("music", m);
            else voiceTest.receive(m.from, m.data, m.repair);
          }
        }, batch);
      }
    } catch (e) {
      if (!closing) faults.push(String(e));
    } finally {
      delivering[i] = false;
    }
  }
  const drain = (async () => {
    for (;;) {
      const line = await lines.next();
      if (line.done || closing) return;
      const [i, m] = JSON.parse(line.value);
      if (m.type === "error") faults.push(m.msg);
      if (!(m.type in received)) continue;
      received[m.type]++;
      const now = Date.now();
      longestInterval[m.type] = Math.max(
        longestInterval[m.type] || 0,
        now - (last[m.type] ?? now),
      );
      last[m.type] = now;
      pending[i].push(m);
      void deliver(i);
    }
  })().catch((e) => {
    if (!closing) faults.push(String(e));
  });
  await a.evaluate(() => {
    run("deck");
    $("startStream").click();
  });
  try {
    await b.waitForFunction(() => stats.music.length >= 5);
  } catch (e) {
    console.log(
      sent,
      received,
      await a.evaluate(() => $("deckError")?.innerText),
    );
    throw e;
  }
  const level = () => b.evaluate(() => stats.music.at(-1).rms);
  const normal = await level();
  const [left, right] = await b.evaluate(() => spectrum());
  console.log("Channel peaks in dB", { left, right });
  assert.ok([...left, ...right].every((db) => db > -75));
  assert.ok(left[0] > right[0] + 3 && right[1] > left[1] + 3);
  if (stallMs) {
    console.log("Before delivery delay", await b.evaluate(() => stageTotals()));
    await b.evaluate((ms) => holdMusic(ms), stallMs);
  }
  const start = Date.now();
  await a.evaluate(() => talk());
  await b.waitForFunction(() => stats.radio.length > 0);
  const latency = Date.now() - start - 200;
  await b.waitForTimeout(1400);
  const ducked = await level();
  if (stallMs) {
    const burst = await b.evaluate(() => window.burstSize);
    console.log({ stallMs, burst });
    assert.ok(burst > 0);
  }
  await b.waitForTimeout(talkMs - 1400);
  const radio = await b.evaluate(() => stats.radio.at(-1));
  await a.evaluate(async () => {
    voiceTest.stop();
    await talkSource.close();
  });
  await b.waitForTimeout(2000);
  const restored = await level();
  console.log({ normal, ducked, restored, radio, latency });
  if (senderStallMs) {
    // Test only. Block the sender's UI, leaving its audio thread running.
    console.log("Before UI stall", await b.evaluate(() => stageTotals()));
    const before = sent.music;
    await a.evaluate((ms) => {
      const end = performance.now() + ms;
      while (performance.now() < end) {}
    }, senderStallMs);
    await b.waitForTimeout(3000);
    console.log({ senderStallMs, sentAfterStall: sent.music - before });
  }
  let reportAt = 30000;
  while ((await b.evaluate(() => stats.music.at(-1).ms)) < seconds * 1000) {
    await b.waitForTimeout(2000);
    const state = await b.evaluate(() => stats.music.at(-1));
    if (state.ms >= reportAt) {
      console.log({ state, sent, received, maxBatch, longestInterval });
      reportAt = state.ms + 60000;
    }
    assert.ok(state.tail < 5000, "music stopped for five seconds");
    if (Date.now() - start > (seconds + 12) * 1000)
      throw Error("playback timeout");
  }
  const music = await b.evaluate(() => stats.music.at(-1));
  const [sender, listener] = await Promise.all(pages.map(p => p.evaluate(() => stageTotals())));
  console.log({ sender, listener });
  console.log({ music, sent, received, faults, maxBatch, longestInterval });
  assert.deepEqual(faults, []);
  assert.ok(sender.captured > 0 && listener.scheduled > 0);
  assert.equal(sender.captured, sender.encoded, "music dropped before encoding");
  assert.equal(listener.restarts, 0, "music playout buffer ran dry");
  assert.ok(ducked > 0 && ducked < normal * 0.35 && restored > ducked * 2.5);
  assert.ok(
    music.gaps === 0 && music.tail < 5 && radio.gaps === 0 && radio.tail < 5,
  );
  assert.ok(music.peak < 1 && radio.peak < 1);
} finally {
  closing = true;
  hub.stdin.end();
  await browser.close();
  await done;
}
