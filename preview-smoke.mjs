import { chromium } from "@playwright/test";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "msedge", headless: true });
try {
  const p = await browser.newPage({ viewport: { width: 904, height: 680 } });
  const errors = [];
  p.on("pageerror", (err) => errors.push(err.message));
  await p.goto(pathToFileURL(process.argv[2] || "preview/index.html").href);
  await p.waitForTimeout(500);
  await p.screenshot({ path: ".tmp-preview.png", fullPage: true });
  p.setDefaultTimeout(2500);
  const click = (a) =>
    p
      .locator('[data-act="' + a + '"]:visible')
      .first()
      .click();
  assert(await p.evaluate(() => document.documentElement.scrollHeight <= 680));
  assert.equal(await p.innerText("#audience"), "");
  assert.equal(await p.locator(".seat .callSet").count(), 1);
  await p.focus("#ptt");
  await p.keyboard.down("Space");
  assert.equal(await p.locator(".seat:has(.shades) .headphones").count(), 1);
  assert.equal(await p.locator(".seat:has(.callSet) .headphones").count(), 0);
  await p.keyboard.up("Space");
  assert.equal(await p.locator("#rooms button").first().innerText(),"Общая");
  assert(!(await p.locator("#rooms button").first().getAttribute("title")).includes("Лера"));
  await click("room:2");
  assert(await p.isVisible(".standby"));
  assert(!(await p.isDisabled("#ptt")));
  await p.focus("#ptt");
  await p.keyboard.down("Space");
  assert(await p.isVisible(".seat .soundArcs"));
  await p.waitForTimeout(380);
  await p.screenshot({ path: "release/preview/away.png" });
  await p.keyboard.up("Space");
  await click("room:0");
  await click("settings");
  assert.equal(await p.locator('#popup [data-act="today"]').count(),0);
  assert(await p.isVisible('#popup [data-act="rhythm"]'));
  await click("sound");
  assert(!(await p.isChecked("#receiveAway")));
  await p.check("#receiveAway");
  assert.equal(await p.locator('#content [data-act="person:0"]').count(), 0);
  await p.click("#keyCapture");
  await p.keyboard.press("Control+Shift+K");
  assert.equal(await p.inputValue("#keyCapture"), "Ctrl + Shift + K");
  await p.screenshot({ path: "release/preview/away-setting.png" });
  await click("close");
  await click("mini");
  await p.waitForTimeout(800);
  assert(await p.isVisible(".miniHello"));
  assert.equal(await p.innerText(".miniHello"), "Лера");
  assert(!(await p.innerText("#mini")).includes("До перерыва"));
  assert.equal(
    await p.locator("#mini").evaluate((el) => getComputedStyle(el).borderWidth),
    "0px",
  );
  assert(
    (await p.getAttribute("#timer", "aria-label")).includes(
      await p.getAttribute(".miniClock .bitmap", "aria-label"),
    ),
  );
  const timerRect = await p.locator(".miniClock").boundingBox();
  const clip = { x: 745, y: 423, width: 159, height: 257 };
  await p.screenshot({ path: "release/preview/hello.png", clip });
  await p.waitForSelector("#mini .miniBars", { timeout: 5000 });
  assert((await p.innerText(".speakerTag")).includes("Лера"));
  await p.screenshot({ path: "release/preview/speaking.png", clip });
  await p.screenshot({ path: "release/preview/timers.png" });
  const talk = await p.locator(".miniTalk").boundingBox();
  await p.mouse.move(talk.x + 45, talk.y + 16);
  await p.mouse.down();
  await p.waitForSelector(".miniTalk[aria-pressed=true]");
  await p.screenshot({ path: "release/preview/talking.png", clip });
  await p.mouse.up();
  assert.equal(
    await p.locator(".miniTalk").getAttribute("aria-pressed"),
    "false",
  );
  const box = await p.locator(".miniClock").boundingBox();
  assert.deepEqual(box, timerRect);
  await p.mouse.move(talk.x + 45, talk.y + 16);
  await p.mouse.down();
  await p.mouse.move(160, 20);
  await p.waitForTimeout(240);
  assert.equal(
    await p.locator(".miniTalk").getAttribute("aria-pressed"),
    "false",
  );
  await p.mouse.up();
  for (const selector of [
    ".miniMe .machine",
    ".miniKeys button:first-child",
    ".miniKeys button:last-child",
  ]) {
    const r = await p.locator(selector).boundingBox();
    await p.mouse.move(r.x + r.width / 2, r.y + r.height / 2);
    await p.mouse.down();
    await p.mouse.move(r.x + r.width / 2 + 8, r.y + r.height / 2 + 6, {
      steps: 3,
    });
    await p.mouse.up();
    assert(await p.isVisible("#mini"));
    assert(await p.isHidden("dialog"));
    assert(!(await p.isDisabled("#ptt")));
  }
  await click("person:1");
  assert(await p.isVisible(".fromTop .miniHello"));
  await p.waitForTimeout(600);
  assert((await p.locator(".miniHello").boundingBox()).y >= 0);
  await p.locator('#mini [data-act="mini"]').click();
  await p.waitForTimeout(1600);
  await click("today");
  assert.equal(await p.innerText("#dailyCount"), "0");
  await click("close");
  await click("settings");
  await click("rhythm");
  await click("duration:45");
  await p.fill("#duration", "32");
  await p.locator("#duration").blur();
  assert((await p.getAttribute("#timer", "aria-label")).includes("32:00"));
  await p.screenshot({ path: "release/preview/rhythm.png" });
  await click("close");
  await click("today");
  await p.evaluate(()=>run("finishDemo"));
  await click("close");
  await click("settings");
  await click("rhythm");
  await click("duration:25");
  await click("close");
  await click("today");
  for (let i = 0; i < 3; i++) await p.evaluate(()=>run("finishDemo"));
  assert.equal(await p.innerText("#dailyCount"), "4");
  assert((await p.innerText("#todayStats")).includes("1 ч 47 мин"));
  await p.screenshot({ path: "release/preview/today.png" });
  await click("close");
  await click("channel:hall");
  await p.keyboard.down("Control");
  await p.keyboard.down("Shift");
  await p.keyboard.down("k");
  assert.equal(await p.locator(".seat:has(.shades) .headphones").count(), 1);
  assert.equal(await p.locator('[data-act="room:2"] .earmark').count(), 0);
  await p.keyboard.up("k");
  await p.keyboard.up("Shift");
  await p.keyboard.up("Control");
  assert.equal(await p.locator(".headphones").count(), 0);
  await click("channel:hall");
  const broadcast = await p.locator("#ptt").boundingBox();
  await p.mouse.move(broadcast.x + 50, broadcast.y + 20);
  await p.mouse.down();
  assert.equal(await p.locator(".headphones").count(), 1);
  assert.equal(await p.locator(".earmark").count(), 2);
  assert.equal(
    await p.locator(".seat").nth(1).locator(".headphones").count(),
    1,
  );
  await p.screenshot({ path: ".tmp-hear.png" });
  await p.mouse.up();
  assert.equal(await p.locator(".headphones,.earmark").count(), 0);
  assert.equal(await p.innerText("#audience"), "");
  await p.locator(".seat").nth(1).locator(".mood").click();
  assert.equal(await p.locator(".waved").count(), 0);
  assert.equal(await p.locator(".reading").count(), 0);
  await p.locator(".seat").nth(1).locator("b").click();
  assert.equal(await p.locator(".waved").count(), 0);
  await p.hover(".waveComputer");
  assert(await p.isVisible(".waveComputer .pixel"));
  await click("person:1");
  assert(!(await p.locator("dialog").isVisible()));
  assert((await p.locator(".waved").count()) === 1);
  await click("settings");
  await click("manage");
  await click("network");
  await click("demoLink");
  assert.equal(await p.locator(".disconnected").count(), 1);
  assert.equal(await p.locator(".waveComputer").count(), 0);
  await p
    .locator(".seat")
    .nth(1)
    .screenshot({ path: "release/preview/disconnected.png" });
  await click("settings");
  await click("manage");
  await click("network");
  await click("demoLink");
  assert.equal(await p.locator(".disconnected").count(), 0);
  await click("settings");
  await click("manage");
  await click("roomEdit:1");
  await p.fill("#roomIcon", "👩🏽‍🚀");
  await p.click("#create button.primary");
  assert((await p.innerText("#rooms")).includes("👩🏽‍🚀"));
  await click("roomEdit:-1");
  await click("symbol:5");
  await p.fill("#roomName", "Старт");
  await p.click("#create button.primary");
  assert((await p.innerText("#rooms")).includes("Старт"));
  await click("close");
  await click("room:3");
  assert(await p.isDisabled("#ptt"));
  await click("room:0");
  await p.evaluate(() => {
    let gain;
    navigator.mediaDevices.getUserMedia = async () => {
      const ctx = new AudioContext(),
        osc = ctx.createOscillator(),
        dest = ctx.createMediaStreamDestination();
      gain = ctx.createGain();
      gain.gain.value = 0;
      osc.connect(gain);
      gain.connect(dest);
      osc.start();
      await ctx.resume();
      window.loud = () => (gain.gain.value = 0.5);
      window.track = dest.stream.getAudioTracks()[0];
      return dest.stream;
    };
  });
  await click("settings");
  await click("sound");
  await click("meterMode");
  await click("source:mic");
  await p.focus("#ptt");
  await p.keyboard.down("Space");
  await p.waitForFunction(() =>
    document.querySelector("#caption").innerText.includes("Микрофон включён"),
  );
  await p.waitForTimeout(340);
  const read = () => p.locator(".bar").first().getAttribute("d");
  const low = await read();
  await p.evaluate(() => window.loud());
  await p.waitForTimeout(520);
  const high = await read();
  assert(+high.split("v")[1] > +low.split("v")[1] + 10);
  await p.keyboard.up("Space");
  assert.equal(await p.evaluate(() => window.track.readyState), "ended");
  await click("settings");
  await click("sound");
  await click("meterMode");
  await click("source:demo");
  console.log("PASS local level response, track stopped, room emoji, greeting");
  await click("person:0");
  await p.screenshot({ path: ".tmp-status.png" });
  assert(await p.isVisible("#heading .bitmap"));
  assert.equal(await p.locator(".modeArt").count(), 4);
  await click("mode:dnd");
  assert((await p.innerText(".explain")).includes("выключены"));
  await click("mode:open");
  await click("makePack");
  assert.equal(await p.locator(".fileTools button svg").count(), 2);
  const [grid] = await Promise.all([
    p.waitForEvent("download", { timeout: 15000 }),
    p.click("#getGrid"),
  ]);
  assert.equal(grid.suggestedFilename(), "EFIR-9x8.png");
  assert(await p.isHidden("#sheetFile"));
  assert((await p.inputValue("#promptText")).includes("референсы"));
  await p.screenshot({ path: ".tmp-maker.png" });
  assert(!(await p.inputValue("#promptText")).includes("Частые"));
  assert.equal(await p.locator("#gridPick").count(), 0);
  await p.click("#ready");
  assert(await p.isHidden("#promptText"));
  await p.fill("#packName", "Мой набор");
  await p.setInputFiles("#sheetFile", "preview/radio.png");
  await p.waitForFunction(() =>
    document.querySelector("#fileInfo").textContent.includes("пропорции"),
  );

  await p.setInputFiles("#sheetFile", "preview/retro.png");
  await p.waitForSelector("#sample [data-slot]");
  await p.click('[data-group="2"]');
  await p.click('[data-slot="1"]');
  await p.click('[data-group="0"]');
  await p.click('[data-slot="16"]');
  await p.click('[data-group="2"]');
  const moved = await p.locator('[data-slot="1"] i').getAttribute("style");
  await p.screenshot({ path: "release/preview/review.png" });
  await p.click("#addSheet");
  await click("tab:3");
  assert.equal(
    await p.locator('[data-act="emoji:🍕"] i').getAttribute("style"),
    moved,
  );
  assert.equal(await p.locator("#picks .imported").count(), 17);
  await p.selectOption("#packSelect", "pop");
  assert.equal(await p.locator("#picks .pop").count(), 17);
  await click("close");
  assert.equal(await p.locator(".seat .mood span .pop").count(), 4);
  await click("person:0");
  await p.selectOption("#packSelect", "retro");
  const moods = new Set();
  for (const i of [1, 2, 4, 3]) {
    await click("tab:" + i);
    assert.equal(
      await p.locator("#picks .pixel").count(),
      await p.locator("#picks .palette button").count(),
    );
    for (const title of await p
      .locator("#picks .palette button")
      .evaluateAll((nodes) => nodes.map((el) => el.title)))
      moods.add(title);
  }
  assert.equal(moods.size, 72);
  assert.equal(await p.locator("#picks .palette button").count(), 17);
  await click("emoji:🍕");
  assert.equal(await p.inputValue("#message"), "Обедаю");
  await p.fill("#message", "На созвоне");
  await p.selectOption("#packSelect", "pop");
  assert.equal(await p.inputValue("#message"), "Обедаю");
  await p.selectOption("#packSelect", "retro");
  assert.equal(await p.inputValue("#message"), "На созвоне");
  await click("mode:meeting");
  await p.keyboard.press("Escape");
  assert(await p.isDisabled("#ptt"));
  assert((await p.innerText(".seat")).includes("На созвоне"));
  await click("mute");
  await click("mode:focus");
  await p.mouse.click(5, 5);

  assert.equal(await p.locator('[data-act="channel:hall"]').count(), 0);
  await click("mini");
  await p.screenshot({ path: ".tmp-mini.png" });
  await p.locator('#mini [data-act="mute"]').click();
  assert((await p.innerText(".seat")).includes("Не беспокоить"));
  assert(await p.isDisabled("#ptt"));
  await click("mute");
  assert((await p.innerText(".seat")).includes("Фокус"));
  await click("mini");
  await click("today");
  await click("close");
  await click("settings");
  await click("rhythm");
  await p.click("summary");
  await p.locator("#scrub").evaluate((e) => {
    e.value = 30;
    e.dispatchEvent(new Event("input"));
  });
  await click("close");
  assert(await p.isVisible(".myDevice .standby"));
  assert(await p.isDisabled("#ptt"));
  await click("mini");
  await p.waitForSelector("#mini .miniBars", { timeout: 5000 });
  assert(await p.isVisible(".myDevice .soundArcs"));
  assert.equal(
    await p.getAttribute(".miniClock .bitmap", "aria-label"),
    "24:30",
  );
  await click("mute");
  assert.equal(
    await p.locator(".myDevice .headphones,#mini .miniBars").count(),
    0,
  );
  await click("mute");
  await click("mini");
  await click("today");
  await click("close");
  await click("settings");
  await click("rhythm");
  await p.click("summary");
  await click("return");
  await click("room:1");
  assert(await p.isDisabled("#ptt"));
  assert.equal(await p.locator(".seat").count(), 3);
  await click("settings");
  await click("design");
  await p.locator("#caseColor").evaluate((e) => {
    e.value = "#54c2be";
    e.dispatchEvent(new Event("input"));
  });
  assert.equal(await p.innerText("#caseHex"), "#54C2BE");
  await p.screenshot({ path: "release/preview/case.png" });
  await click("ui:soft");
  assert.equal(await p.innerText("#heading"), "Оформление");
  await click("ui:retro");
  await p.screenshot({ path: ".tmp-tones.png" });
  assert.equal(await p.locator('[data-act^="tone:"]').count(), 12);
  await click("tone:berry");
  await click("light:dark");
  await click("close");
  await p.waitForTimeout(350);
  await p.screenshot({ path: ".tmp-dark.png" });
  await click("today");
  await click("close");
  await click("settings");
  await click("rhythm");
  await p.click("summary");
  await p.locator("#scrub").evaluate((e) => {
    e.value = 30;
    e.dispatchEvent(new Event("input"));
  });
  assert((await p.innerText("#progress")).includes("паузе"));
  await p.locator("#scrub").evaluate((e) => {
    e.value = 120;
    e.dispatchEvent(new Event("input"));
  });
  assert((await p.innerText("#progress")).includes("25:00"));
  await click("return");
  assert((await p.getAttribute("#timer", "aria-label")).includes("25:00"));
  await click("room:0");
  await p.focus("#ptt");
  await p.keyboard.down("Space");
  assert((await p.innerText("#ptt")).includes("Говорю"));
  await p.keyboard.up("Space");
  await p.setViewportSize({ width: 360, height: 720 });
  assert(await p.evaluate(() => document.documentElement.scrollWidth <= 360));
  await p.reload();
  await click("settings");
  await click("sound");
  assert(await p.isChecked("#receiveAway"));
  assert.equal(await p.inputValue("#keyCapture"), "Ctrl + Shift + K");
  await p.click("#keyReset");
  assert.equal(await p.inputValue("#keyCapture"), "Ctrl + Shift + Пробел");
  await click("close");
  assert(await p.locator('.myDevice [fill="#54c2be"]').count());
  await click("person:0");
  assert.equal(await p.locator("#picks .palette button").count(), 1);
  await click("emoji:🍕");
  assert.equal(await p.inputValue("#message"), "Обедаю");
  await p.selectOption("#packSelect", "retro");
  assert.equal(await p.inputValue("#message"), "На созвоне");
  await p.fill("#message", "");
  await click("close");
  await click("person:0");
  await click("emoji:🍕");
  assert.equal(await p.inputValue("#message"), "Обедаю");
  const long = "Звонок с командой, вернусь к обеду";
  await p.fill("#message", long);
  await click("close");
  await p.click(".seat .mood");
  assert.equal(await p.innerText(".mood.reading"), long);
  await p.screenshot({ path: "release/preview/bubble.png" });
  await p.keyboard.press("Escape");
  await click("person:0");
  await p.fill("#message", "Ш".repeat(48));
  await click("close");
  await p.click(".seat .mood");
  const bubble = await p.locator(".reading").boundingBox(),
    device = await p.locator(".myDevice").boundingBox();
  assert(bubble.y + bubble.height <= device.y);
  await p.keyboard.press("Escape");
  await click("person:0");
  await p.fill("#message", long);
  await click("close");
  await click("mini");
  await p.click("#mini .pin");
  assert(await p.isVisible("#popup.docked"));
  assert.equal(await p.inputValue("#message"), long);
  await p.keyboard.press("Escape");
  await p.locator('#mini [data-act="mute"]').click();
  assert(!(await p.innerText("#mini")).includes("Без звука"));
  await p.keyboard.press("Escape");
  await click("today");
  assert.equal(await p.innerText("#dailyCount"), "4");
  await p.clock.setFixedTime(new Date(Date.now() + 86400000));
  await p.evaluate(() => window.dispatchEvent(new Event("focus")));
  assert.equal(await p.innerText("#dailyCount"), "0");
  await p.setViewportSize({width:1074,height:810});
  await p.screenshot({path:"release/preview/modes.png"});
  await click("close");
  if(!await p.isVisible("#mini"))await click("mini");
  await click("settings");
  await click("rhythm");
  await click("restMenu");
  await click("rest:warning");
  assert.equal(await p.innerText("#restBubble"),"Сделать перерыв");
  await p.screenshot({path:"release/preview/warning.png"});
  const base=await p.evaluate(()=>Date.now());
  await p.clock.setFixedTime(new Date(base+11000));
  await p.waitForSelector("body.overdue.remind");
  await p.waitForTimeout(6200);
  await p.clock.setFixedTime(new Date(base+131000));
  await p.waitForSelector("body.remind");
  await p.click("#restBubble");
  assert(await p.isVisible("#restTime"));
  await click("rest:done");
  await click("close");
  await click("settings");
  await click("rhythm");
  await click("restMenu");
  await click("rest:over");
  await click("today");
  await click("policy:paused");
  assert(!await p.isVisible("#timer strong"));
  await p.clock.setFixedTime(new Date(base+161000));
  await click("policy:quiet");
  await p.keyboard.press("Escape");
  await p.clock.setFixedTime(new Date(await p.evaluate(()=>Date.now()+125000)));
  await p.waitForTimeout(600);
  assert(!await p.isVisible("body.remind"));
  assert((await p.innerText("#timer")).includes("−"));
  await click("settings");
  await click("widgetSize");
  await click("size:tiny");
  assert(await p.isVisible("#mini .miniTalk"));
  assert.equal(await p.getAttribute("#timer .bitmap","aria-label"),"04:10");
  await p.screenshot({path:"release/preview/tiny.png"});
  await p.click("#mini .pin");
  await p.keyboard.press("Escape");
  await p.click(".miniClock");
  assert(!await p.isVisible("#mini"));
  await p.click("#breakNow");
  assert(await p.isVisible("#restTime"));
  await click("rest:done");
  await click("close");
  assert.deepEqual(errors, []);
  console.log("PASS studio");
} finally {
  await browser.close();
}
