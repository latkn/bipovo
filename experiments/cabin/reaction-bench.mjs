import { chromium } from "@playwright/test";
import { readFileSync } from "node:fs";
import { cpus } from "node:os";
import { spawn } from "node:child_process";
import { createInterface } from "node:readline";
import { once } from "node:events";
import assert from "node:assert/strict";
import { setTimeout as wait } from "node:timers/promises";
const old = process.argv.includes("--before");
const file = old
  ? process.argv[process.argv.indexOf("--before") + 1]
  : "release/preview/Bipovo-Desk.html";
const hook = "const {buttons,mine,gifts,send}=reactionPlay(fly,seat);";
const source = readFileSync(file, "utf8").replace(
  hook,
  () =>
    hook +
    "window.benchSend=id=>send(team.filter(p=>p.room===me.room&&p!==me)[0],id);",
);
assert(source.includes("window.benchSend="));
const browser = await chromium.launch({
  channel: "msedge",
  args: ["--mute-audio"],
});
let sampler, closed;
try {
  const cdp = await browser.newBrowserCDPSession();
  const gpu = (await cdp.send("SystemInfo.getInfo")).gpu.auxAttributes
    .glRenderer;
  console.log(file, gpu);
  assert(!/swiftshader/i.test(gpu));
  const p = await browser.newPage({ viewport: { width: 1080, height: 780 } });
  p.on("pageerror", (e) => console.error(e.message.slice(0, 100)));
  await p.route("**/*", (route) =>
    route.fulfill({ contentType: "text/html; charset=utf-8", body: source }),
  );
  await p.goto("http://localhost:14642/index.html#music", {
    waitUntil: "domcontentloaded",
  });
  await p.waitForSelector(".web-rendered");
  const info = async () =>
    (await cdp.send("SystemInfo.getProcessInfo")).processInfo;
  const ids = (await info()).map((c) => c.id).join("|");
  const code = String.raw`
 $pattern='^pid_(${ids})_.*engtype_3d$'
 Get-Counter '\GPU Engine(*)\Utilization Percentage' -SampleInterval 1 -MaxSamples ${old ? 37 : 61} -ErrorAction SilentlyContinue | ForEach-Object {
   $rows=@($_.CounterSamples | Where-Object { $_.InstanceName -match $pattern -and $_.Status -in 0,1 })
   [Console]::WriteLine( (@(([DateTimeOffset]$_.Timestamp).ToUnixTimeMilliseconds(),$rows.Count,($rows|Measure-Object CookedValue -Sum).Sum) | ConvertTo-Json -Compress) )
 }`;
  sampler = spawn("powershell.exe", ["-NoProfile", "-Command", code], {
    windowsHide: true,
    stdio: ["ignore", "pipe", "inherit"],
  });
  closed = once(sampler, "exit");
  const lines = createInterface({ input: sampler.stdout });
  const samples = [];
  lines.on("line", (l) => samples.push(JSON.parse(l)));
  await once(lines, "line", { signal: AbortSignal.timeout(30000) });
  console.log("GPU sample", samples[0]);
  const spans = [];
  async function phase(name, ms, id, repeat = 1) {
    const before = await info(),
      start = Date.now();
    for (let i = 0; i < repeat; i++) {
      if (id) await p.evaluate((id) => window.benchSend(id), id);
      await wait(Math.max(0, start + (i + 1) * ms - Date.now()));
    }
    const after = await info(),
      end = Date.now();
    const cpu =
      (after.reduce(
        (v, c) =>
          v +
          c.cpuTime -
          (before.find((b) => b.id === c.id)?.cpuTime ?? c.cpuTime),
        0,
      ) *
        1e5) /
      (end - start) /
      cpus().length;
    const status = await p.evaluate(() => [
      document.hidden,
      document.querySelectorAll(".throwLayer").length,
      document.querySelectorAll(".playCrown").length,
    ]);
    assert(!status[0]);
    if (name === "worn") assert.deepEqual(status, [false, 0, 1]);
    console.log(name, cpu.toFixed(2), status);
    spans.push({ name, start, end, cpu });
  }
  await phase("idle", 9000);
  await phase("crown", 2080, 32, 5);
  await p.waitForSelector(".playCrown");
  await p.waitForSelector(".throwLayer", { state: "detached" });
  await phase("worn", 10500);
  if (!old) {
    await phase("slipper", 1800, 25, 4);
    await phase("cake", 4340, 2);
    await phase("after", 6800);
  }
  await closed;
  for (const { name, start, end, cpu } of spans) {
    const rows = samples.filter(([t, n]) => n && t > start + 1000 && t <= end);
    assert(rows.length >= 2, "Insufficient GPU samples for " + name);
    console.log(
      name,
      "CPU",
      cpu.toFixed(2),
      "GPU",
      (rows.reduce((s, r) => s + r[2], 0) / rows.length).toFixed(2),
      "samples",
      rows.length,
    );
  }
} finally {
  await browser.close();
  if (closed) await closed;
}
