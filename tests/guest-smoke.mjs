import { chromium } from "@playwright/test";
import { spawn } from "node:child_process";
import assert from "node:assert/strict";
import { setTimeout as wait } from "node:timers/promises";
import path from "node:path";
export async function desktopGuest(url, title, owner) {
  const port = String(32000 + Math.floor(Math.random() * 2000));
  const exe = spawn(
    path.resolve(process.env.GUEST_EXE),
    ["--tray", "--keep-ui"],
    {
      windowsHide: true,
      env: {
        ...process.env,
        WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS:
          "--mute-audio --remote-debugging-port=" + port,
      },
    },
  );
  let browser, p;
  try {
    for (let i = 0; i < 60; i++) {
      await wait(250);
      try {
        browser = await chromium.connectOverCDP("http://127.0.0.1:" + port, {
          timeout: 1000,
        });
        break;
      } catch {}
    }
    assert(browser);
    p = browser.contexts()[0].pages()[0];
    p.setDefaultTimeout(7500);
    await p.locator("nav button").first().waitFor({ state: "attached" });
    await p.evaluate(() =>
      localStorage.setItem(
        "keys",
        JSON.stringify(["Ctrl+Alt+Shift+F9", "Ctrl+Alt+Shift+F10"]),
      ),
    );
    await p.reload();
    p.on("pageerror", (err) => console.error(err.message));
    await p
      .locator("nav button")
      .nth(1)
      .evaluate((el) => el.click());
    await p
      .locator(".choices button")
      .nth(1)
      .evaluate((el) => el.click());
    for (const [i, v] of ["Test guest", url].entries())
      await p
        .locator(".join input")
        .nth(i)
        .evaluate((el, n) => {
          el.value = n;
          el.dispatchEvent(new Event("input"));
        }, v);
    await p.locator(".join button.primary").evaluate((el) => el.click());
    await p.waitForFunction(
      () => document.querySelectorAll(".person").length === 2,
      null,
      { timeout: 30000, polling: 150 },
    );
    await owner.locator(".desks button").filter({ hasText: "Test host" }).evaluate((el) => el.click());
    await owner.locator('.statusDialog').waitFor({state:'visible'});
    await owner.locator('.statusDialog button').filter({hasText:'×'}).evaluate(el=>el.click());
    assert.equal(await owner.locator(".desks .computer").count(), 2);
    if (process.env.VOICE_PREVIEW) {
      const size = await owner.evaluate(() => ({
        width: innerWidth,
        height: innerHeight,
      }));
      await owner.setViewportSize({ width: 360, height: 650 });
      try {
        for (const target of [".studio", ".talk", ".tuner"]) {
          const box = await owner.locator(target).first().boundingBox();
          assert(box && box.x >= 0 && box.x + box.width <= 360, target);
        }
        console.log("PASS studio width 360");
      } finally {
        await owner.setViewportSize(size);
      }
    }
    await testVoice(owner, p, 0);
    await testVoice(p, owner, 1);
    await p.locator('.desks button').filter({hasText:'Test guest'}).evaluate(el=>el.click());
    await p.locator('.statusDialog button').filter({hasText:'На встрече'}).evaluate(el=>el.click());
    await p.locator('.statusDialog button').filter({hasText:'×'}).evaluate(el=>el.click());
    await p.waitForFunction(()=>!document.querySelector('.talk'),null,{polling:100});
    await testVoice(owner,p,0,true);
    await p.locator('.desks button').filter({hasText:'Test guest'}).evaluate(el=>el.click());
    await p.locator('.statusDialog button').filter({hasText:'Доступен'}).evaluate(el=>el.click());
    await p.locator('.statusDialog button').filter({hasText:'×'}).evaluate(el=>el.click());
    await p.waitForFunction(()=>!!document.querySelector('.talk'),null,{polling:100});
    await p.locator('details.roomManagement').evaluate(el=>el.open=true);
    await p.locator('details.roomManagement details').filter({hasText:'Добавить или настроить кабинет'}).evaluate(el=>el.open=true);
    const add = p.locator("form input").first();
    await p.locator('input[aria-label="Эмодзи кабинета"]').first().evaluate(el=>{el.value='🚀';el.dispatchEvent(new Event('input'))});
    await add.evaluate((el) => {
      el.value = "Studio";
      el.dispatchEvent(new Event("input"));
      el.form.requestSubmit();
    });
    await p.waitForFunction(
      () => document.querySelector(".office")?.textContent.includes("Studio"),
      null,
      { polling: 100 },
    );
    await owner.waitForFunction(()=>[...document.querySelectorAll('.roomSwitch button')].some(el=>el.textContent.includes('🚀')&&el.textContent.includes('Studio')),null,{polling:100});
    console.log('PASS room emoji shared');
    await p
      .locator("details.room")
      .filter({ hasText: "Studio" })
      .getByRole("button", { name: "Войти", exact: true, includeHidden: true })
      .evaluate((el) => el.click());
    await p.waitForFunction(
      () => document.querySelector(".tuner b")?.textContent === "Studio",
      null,
      { polling: 100 },
    );
    await testVoice(owner, p, 0, true);
    await testVoice(owner, p, 1);
    await p.locator(".tuner button").evaluate((el) => el.click());
    await p.waitForFunction(() => !document.querySelector(".talk"), null, {
      polling: 100,
    });
    try {
      await testVoice(owner, p, 1, true);
    } finally {
      await p
        .locator(".audio button")
        .first()
        .evaluate((el) => el.click());
    }
    console.log("PASS guest client joined from invitation and created room");
    await p
      .locator(".office .between button")
      .first()
      .evaluate((el) => el.click());
    await wait(400);
    const row = p.locator(".savedOffice").filter({ hasText: title });
    await row
      .locator("button")
      .last()
      .evaluate((el) => el.click());
    await wait(300);
  } finally {
    if (p) {
      console.log(
        "guest errors",
        await p
          .locator(".error")
          .allTextContents()
          .catch(() => []),
      );
      await p
        .evaluate(() =>
          window.__TAURI_INTERNALS__.invoke("control", { op: "quit" }),
        )
        .catch(() => {});
    }
    await browser?.close();
    await wait(500);
    if (exe.exitCode === null) exe.kill();
  }
}

async function testVoice(sender, receiver, index, blocked = false) {
  for (const page of [sender, receiver]) {
    await page.evaluate(() => {
      if (window.instrumented) return;
      window.instrumented = true;
      const start = AudioBufferSourceNode.prototype.start;
      AudioBufferSourceNode.prototype.start = function (...args) {
        if (this.buffer?.getChannelData(0).some((x) => Math.abs(x) > 0.01))
          window.decoded++;
        return start.apply(this, args);
      };
      navigator.mediaDevices.getUserMedia = async () => {
        const ctx = new AudioContext(),
          osc = ctx.createOscillator(),
          dest = ctx.createMediaStreamDestination();
        osc.connect(dest);
        osc.start();
        await ctx.resume();
        window.synthetic = dest.stream.getAudioTracks()[0];
        return dest.stream;
      };
    });
  }
  await receiver.evaluate(() => (window.decoded = 0));
  await sender.locator('.tuner select').selectOption(index ? 'hall' : 'room');
  const btn = sender.locator(".talk").nth(index);
  await btn.dispatchEvent("keydown", { code: "Space", key: " " });
  try {
    if (blocked) {
      await wait(750);
      assert.equal(
        await sender.evaluate(() => window.synthetic.readyState),
        "live",
      );
      assert.equal(await receiver.evaluate(() => window.decoded), 0);
      console.log("PASS blocked", index);
    } else {
      await receiver.waitForFunction(() => window.decoded >= 10, null, {
        polling: 100,
        timeout: 5000,
      });
      await sender.waitForFunction(() => [...document.querySelectorAll('.desks .onAir .bar')].some(x => { const m=x.getAttribute('d')?.match(/v([\d.]+)/);return m && Number(m[1])>3; }),null,{timeout:5000,polling:100});
      assert((await receiver.locator(".desks .onAir").count()) > 0);
      console.log(
        "PASS Opus voice",
        index,
        await receiver.evaluate(() => window.decoded),
      );
      if (index === 0 && process.env.VOICE_PREVIEW)
        await sender.screenshot({
          path: ".tmp-radio.png",
          mask: [sender.locator("input[readonly]")],
        });
    }
  } finally {
    await btn
      .dispatchEvent("keyup", { code: "Space", key: " " })
      .catch(() => {});
    console.log(
      "sender",
      await sender.locator(".error").allTextContents(),
      "received",
      await receiver.evaluate(() => window.decoded),
    );
  }
  assert.equal(
    await sender.evaluate(() => window.synthetic.readyState),
    "ended",
  );
  await receiver.waitForFunction(
    () => !document.querySelector(".desks .onAir"),
    null,
    { polling: 100 },
  );
}
