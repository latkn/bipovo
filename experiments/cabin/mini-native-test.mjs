import puppeteer from "puppeteer-core";
import { spawn, execFile } from "node:child_process";
import { promisify } from "node:util";
import { setTimeout as wait } from "node:timers/promises";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const root = fileURLToPath(new URL("../../", import.meta.url));
async function run() {
  const memory = process.argv.includes("--memory");
  const baseline = !!process.env.BIPOVO_MEMORY_BASELINE;
  const reactions = memory || process.argv.includes("--reactions");
  const review = reactions || process.argv.includes("--review");
  const verify = (review && !reactions) || process.argv.includes("--verify");

  const cpu = process.argv.includes("--profile-cpu");
  const output = memory ? (baseline ? ".tmp-memory-base.jsonl" : ".tmp-memory-low.jsonl") : reactions ? ".tmp-reactions-results.jsonl" : cpu ? ".tmp-cpu-mini.jsonl" : ".tmp-rust-mini.jsonl";
  const port = 33000 + Math.floor(Math.random() * 8000);
  const child = spawn(
    path.join(
      root,
      memory ? "release/preview/Bipovo-Memory-Review.exe" : reactions ? "release/preview/Bipovo-Reactions-Review.exe" : review
        ? (process.argv.includes("--photos")?"release/preview/Bipovo-Photo-Review.exe":"release/preview/Bipovo-Print-Review.exe")
        : "src-tauri/target/release/bipovo-mini-lab.exe",
    ),
    [],
    {
      windowsHide: true,
      env: {
        ...process.env,
        WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS:
          "--remote-debugging-port=" + port,
      },
    },
  );
  console.log("Lab",child.pid,root,port,new Date().toISOString());
  let browser, page;
  const errors = [];
  const control = (op) =>
    page.evaluate(
      (op) => window.__TAURI_INTERNALS__.invoke("control", { op }),
      op,
    );
  try {
    for (let i = 0; i < 60 && !browser; i++) {
      await wait(250);
      assert.equal(child.exitCode, null, "Lab already running or failed");
      try {
        browser = await puppeteer.connect({
          browserURL: "http://127.0.0.1:" + port,
          defaultViewport: null,
        });
      } catch {}
    }
    assert(browser, "WebView2 not found");
    for (let i = 0; i < 40 && !page; i++) {
      page = (await browser.pages()).find((p) =>
        p.url().includes("tauri.localhost"),
      );
      if (!page) await wait(250);
    }
    assert(page);
    page.setDefaultTimeout(10000);
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => {
      if (m.type() === "error") console.log(m.text().slice(0, 200));
    });
    await page.waitForSelector("#prologue .bareKey, #village");
    if (await page.$("#prologue .bareKey"))
      await page.click("#prologue .bareKey");
    await page.waitForSelector("#village", { visible: true });
    await wait(1500);

    if (review) {
      await page.waitForSelector(".web-layer");
      if(!await page.$("#chestBox .foldChest")) await page.click(".chest");
      await page.waitForSelector("#chestBox .foldChest",{visible:true});
      await page.waitForSelector('[data-act="toy:112"]');
      await page.click("#chestBox .foldChest");
      assert.equal(
        await page.evaluate(
          () => document.querySelectorAll(".rackGuides i").length,
        ),
        12,
      );
      console.log("Review: printer and twelve slots OK");
    }
    const session = await page.createCDPSession();
    await session.send("Input.setIgnoreInputEvents", { ignore: true });
    if(memory) await session.send("Performance.enable");
    const metrics = async () => memory ? Object.fromEntries((await session.send("Performance.getMetrics")).metrics.map(m=>[m.name,m.value])) : {};
    const sample = async (phase) => {
      if (verify) return;
      const stats = () =>
        page.evaluate(() => [
          window.ticks,
          window.pulses,
          window.miniFrames,
          window.bytes,
        ]);
      const start = await stats(), before = await metrics();
      const { stdout } = await promisify(execFile)(
        "powershell.exe",
        [
          "-NoProfile",
          "-File",
          path.join(root, "experiments/cabin/evening-process.ps1"),
          String(child.pid),
          phase,
          memory ? "memory" : reactions ? "reactions" : cpu ? "cpu" : "default",
        ],
        { windowsHide: true, timeout: 90000 },
      );
      const [ticks, pulses, frames, bytes] = (await stats()).map(
        (n, i) => n - start[i],
      );
      const after = await metrics();
      const line = JSON.stringify({
        ...(memory && {heapMiB:after.JSHeapUsedSize/1048576, scriptMs:(after.ScriptDuration-before.ScriptDuration)*1000,layouts:after.LayoutCount-before.LayoutCount,styles:after.RecalcStyleCount-before.RecalcStyleCount}),
        phase,
        ticks,
        pulses,
        frames,
        bytes: bytes || null,
        ...JSON.parse(stdout),
      });
      fs.appendFileSync(path.join(root, output), line + "\n");
      console.log(line);
    };

    await page.evaluate(() => {
      window.pulses = window.miniFrames = window.bytes = 0;
      window.miniFrameStats = (n) => {
        window.bytes += n;
      };
      const proto = CanvasRenderingContext2D.prototype,
        read = proto.getImageData;
      proto.getImageData = function (...args) {
        if (args[2] === 158 || args[2] === 140) window.miniFrames++;
        return read.apply(this, args);
      };

      window.ticks = 0;
      const tick = window.miniTick;
      window.miniTick = (t) => {
        window.ticks++;
        tick(t);
      };
      window.addEventListener("mini-input", (e) => {
        if (e.detail === "animate") window.pulses++;
        else window.lastOp = e.detail;
      });
    });
    if (reactions) {
      if (!verify) fs.writeFileSync(path.join(root,output),"");
      await wait(3500);
      await sample("cabin");
    }
    await control("park");
    await wait(6700);
    const check = async () =>
      console.log(
        await page.evaluate(() => [
          window.lastOp,
          window.pulses,
          document.documentElement.classList.contains("scene-paused"),
          !!document.querySelector(".web-layer"),
          typeof window.miniTick,
        ]),
        errors,
      );
    await check();
    assert(
      await page.evaluate(
        () =>
          window.ticks > 1 &&
          !window.pulses &&
          !document.querySelector(".web-layer"),
      ),
    );
    const mini = (await browser.pages()).find((p) =>
      p.url().includes("?widget"),
    );
    assert(!mini);
    if (!verify && !reactions) fs.writeFileSync(path.join(root, output), "");
    await sample("idle");
    const burst = () =>
      page.evaluate((index) => {
        transport.postMessage({
          op: "air",
          value: {
            type: "reaction",
            index,
            mainSound: true,
            room: keys[me.room],
            target: me.id,
            from: me.id,
          },
        });
      },reactions?32:5);
    await burst();
    await wait(1300);
    await check();
    if (!verify) {
      const timer = setInterval(() => burst().catch(() => {}), 1450);
      try {
        await sample("reactions");
      } finally {
        clearInterval(timer);
      }
    }
    await check();
    if (!verify && !reactions) {
      for (const size of ["small", "tiny", "normal"]) {
        await page.evaluate(
          (value) =>
            window.__TAURI_INTERNALS__.invoke("control", {
              op: "widget-size",
              value,
            }),
          size,
        );
        await burst();
        await wait(1100);
        await check();
      }
    }
    assert(await page.evaluate(() => window.pulses > 3));
    if (!verify) {
      await wait(reactions?14000:8000);
      const n = await page.evaluate(() => window.pulses);
      await sample("settled");
      if (cpu) await sample("late");
      assert.equal(
        await page.evaluate(() => window.pulses),
        n,
        "Animation did not stop",
      );
      if (cpu) {
        await burst();
        await wait(8500);
        const stopped = await page.evaluate(() => window.pulses);
        assert(stopped > n);
        await sample("single");
        assert.equal(await page.evaluate(() => window.pulses), stopped);
      }
    }
    assert.deepEqual(errors, []);
    if (memory) {
      if (!baseline) assert.equal(await page.evaluate(()=>window.__lowMemory), true);
      const duringAudio = setTimeout(()=>burst().catch(()=>{}),3300);
      const audio = await page.evaluate(async () => {
        const ctx = new AudioContext();
        const player = new Audio();
        const a = new RTCPeerConnection({iceServers:[]});
        const b = new RTCPeerConnection({iceServers:[]});
        try {
          const tone = ctx.createOscillator(), stream = ctx.createMediaStreamDestination();
          await ctx.resume();
          tone.connect(stream);
          tone.start();
          a.addTrack(stream.stream.getAudioTracks()[0], stream.stream);
          const negotiate = async (sender, receiver, description) => {
            await sender.setLocalDescription(description);
            if (sender.iceGatheringState !== "complete")
              await Promise.race([new Promise(resolve=>sender.onicecandidate=e=>{if(!e.candidate)resolve()}),new Promise(resolve=>setTimeout(resolve,3000))]);
            await receiver.setRemoteDescription(sender.localDescription);
          };
          await negotiate(a,b,await a.createOffer());
          await negotiate(b,a,await b.createAnswer());
          const sink = ctx.createGain(), meter = ctx.createAnalyser();
          sink.gain.value=0;
          player.srcObject = new MediaStream([b.getReceivers()[0].track]);
          player.muted=true;
          await player.play();
          ctx.createMediaStreamSource(new MediaStream([b.getReceivers()[0].track])).connect(meter).connect(sink).connect(ctx.destination);
          const read = async () => [...(await b.getStats()).values()].find(v=>v.type==="inbound-rtp");
          await new Promise(resolve=>setTimeout(resolve,1800));
          const start=await read();
          await new Promise(resolve=>setTimeout(resolve,4500));
          const end=await read();
          const bins=new Uint8Array(meter.frequencyBinCount);
          meter.getByteFrequencyData(bins);
          const peakHz=bins.indexOf(Math.max(...bins))*ctx.sampleRate/meter.fftSize;
          return {peakHz,ctxTime:ctx.currentTime,state:ctx.state, packets:end.packetsReceived-start.packetsReceived,
            lost:end.packetsLost-start.packetsLost,energy:end.totalAudioEnergy-start.totalAudioEnergy};
        } finally { player.pause(); player.srcObject=null; a.close(); b.close(); await ctx.close(); }
      });
      clearTimeout(duringAudio);
      console.log("loopback",audio);
      assert(audio.packets>0 && Math.abs(audio.peakHz-440)<35);
      if(!verify) await wait(14000);
    }
    await control("widget-close");
    await wait(4700);
    await sample("tray");
    await control("open");
    await wait(1800);
    assert(await page.$(".web-layer"));
    if(memory && !baseline) assert.equal(await page.evaluate(()=>window.__lowMemory),false);
  } finally {
    if (page) await Promise.race([control("quit").catch(() => {}), wait(1500)]);
    await browser?.disconnect();
    await wait(1500);
    if (child.exitCode === null) throw Error("Lab did not quit: "+child.pid);
  }
}
await run();
