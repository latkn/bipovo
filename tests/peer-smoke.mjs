import { parseInvite } from "../src/invite.ts";
// Run on a clean Windows test account, with no existing EFIR instance.
import { chromium } from "@playwright/test";
import { spawn } from "node:child_process";
import assert from "node:assert/strict";
import { setTimeout as wait } from "node:timers/promises";
import path from "node:path";
const port = String(29000 + Math.floor(Math.random() * 2000));
const exe = spawn(
  path.resolve(process.argv[2] || "src-tauri/target/release/Bipovo.exe"),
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
const title = "Local-" + crypto.randomUUID().slice(0, 8);
const guest = async (invitation, revoked = false) => {
  const {base,office,code}=parseInvite(invitation);
  const proc = spawn(
    "cargo",
    [
      "test",
      "--release",
      "--manifest-path",
      "src-tauri/Cargo.toml",
      "desktop_guest",
      "--",
      "--ignored",
    ],
    {
      windowsHide: true,
      stdio: "inherit",
      env: {
        ...process.env,
        EFIR_TEST_INVITATION: base+"/#"+office+"/"+code,
        ...(revoked ? { EFIR_TEST_REVOKED: "yes" } : {}),
      },
    },
  );
  assert.equal(await new Promise((resolve) => proc.once("exit", resolve)), 0);
};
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
  await p.evaluate(() => localStorage.setItem("keys", JSON.stringify(["Ctrl+Alt+Shift+F7", "Ctrl+Alt+Shift+F8"])));
  await p.reload();
  await p.locator("nav button").first().waitFor({ state: "attached" });
  p.on("pageerror", (err) => console.error(err.message));
  await p
    .locator("nav button")
    .nth(1)
    .evaluate((el) => el.click());
  const button = async (text) =>
    p
      .getByRole("button", { name: text, exact: true, includeHidden: true })
      .first()
      .evaluate((el) => el.click());
  if (process.env.PREVIEW) await p.screenshot({ path: ".tmp-office.png" });
  await button("Создать офис");
  assert.equal(await p.locator(".join input").count(), 2);
  for (const [i, v] of ["Test host", title].entries())
    await p
      .locator(".join input")
      .nth(i)
      .evaluate((el, n) => {
        el.value = n;
        el.dispatchEvent(new Event("input"));
      }, v);
  await button("Создать и войти");
  const url = await p.locator(".office input[readonly]").inputValue();
  assert(url.startsWith("bipovo://join/#") && parseInvite(url));
  await p.waitForFunction(
    () => document.querySelector(".here")?.textContent.includes("Есть связь"),
    null,
    { timeout: 26000, polling: 150 },
  );
  console.log("PASS owner session, invitation, relay");
  await p.locator('.desks button').filter({hasText:'Test host'}).evaluate(el=>el.click());
  await p.locator('.statusDialog button[title="🍕 Обедаю"]').evaluate(el=>el.click());
  await p.locator('.statusDialog button').filter({hasText:'Сохранить'}).evaluate(el=>el.click());
  await p.evaluate(()=>window.__TAURI_INTERNALS__.invoke('control',{op:'widget'}));
  let widget;
  for(let i=0;i<30;i++) { await wait(200); widget=browser.contexts()[0].pages().find(x=>x!==p); if(widget) break; }
  assert(widget);
  await widget.locator('.widget-info').waitFor({state:'attached'});
  await widget.waitForFunction(()=>document.querySelector('.widget-info')?.textContent.includes('🍕 Обедаю'));
  await widget.locator('.widget-mute').evaluate(el=>el.click());
  await p.waitForFunction(()=>!document.querySelector('.talk'),null,{polling:100});
  await widget.locator('.widget-mute').evaluate(el=>el.click());
  await p.waitForFunction(()=>!!document.querySelector('.talk'),null,{polling:100});
  await widget.evaluate(()=>window.__TAURI_INTERNALS__.invoke('control',{op:'widget'})).catch(()=>{});
  console.log('PASS widget status and radio toggle');
  if (process.env.GUEST_EXE)
    await (await import("./guest-smoke.mjs")).desktopGuest(url, title, p);
  else await guest(url);
  await p.waitForFunction(
    () => document.querySelector(".office")?.textContent.includes("Studio"),
    null,
    { polling: 100 },
  );
  await button("Отозвать все ссылки");
  await p.waitForFunction(
    () => !document.querySelector(".office input[readonly]"),
    null,
    { polling: 100 },
  );
  await guest(url, true);
  console.log("PASS invitation revoked");
  await button("Остановить офис");
  await wait(450);
  await button(title + " · Test host");
  await p.waitForFunction(
    () => document.querySelector(".office")?.textContent.includes("Studio"),
    null,
    { polling: 100 },
  );
  await button("Пригласить коллег");
  const next = await p.locator(".office input[readonly]").inputValue();
  assert.equal(parseInvite(next).base,parseInvite(url).base);
  assert.equal(parseInvite(next).office,parseInvite(url).office);
  assert(next !== url);
  await button("Остановить офис");
  console.log("PASS restart, retained owner and room");
} finally {
  if (p) {
    console.log(
      "UI errors",
      await p
        .locator(".error")
        .allTextContents()
        .catch(() => []),
    );
    await p
      .evaluate(async (title) => {
        const stored = JSON.parse(localStorage.getItem("profiles") || "[]");
        const a = stored.find(
          (a) =>
            a.title === title &&
            a.name === "Test host" &&
            a.server.startsWith("efir-host://"),
        );
        if (a) {
          for (const account of [
            [a.server, a.office, a.id].join("|"),
            "host:" + a.server.split("//")[1],
          ])
            await window.__TAURI_INTERNALS__.invoke("credential", {
              account,
              secret: "",
            });
          localStorage.setItem(
            "profiles",
            JSON.stringify(stored.filter((x) => x !== a)),
          );
        }
      }, title)
      .catch(() => {});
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
