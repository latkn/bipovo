import { chromium } from "@playwright/test";
import fs from "node:fs";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "msedge" });
try {
  const p = await browser.newPage({ viewport: { width: 904, height: 680 } });
  const errors = [];
  p.on("pageerror", (e) => {
    errors.push(e.message);
    console.error(e.message);
  });
  p.setDefaultTimeout(4500);

  const policy = JSON.parse(
    fs.readFileSync("src-tauri/tauri.conf.json", "utf8"),
  ).app.security.csp;
  const csp = policy.replace(
    "style-src 'self'",
    "style-src 'self' 'nonce-Ymlwb3Zv'",
  );
  await p.route("http://localhost:14642/**", async (route) => {
    const name = new URL(route.request().url()).pathname.slice(1);
    if (!/^[a-z0-9.-]+$/.test(name)) return route.abort();
    const file = "public/studio/" + name;
    if (name === "index.html")
      return route.fulfill({
        contentType: "text/html; charset=utf-8",
        headers: { "Content-Security-Policy": csp },
        body: fs
          .readFileSync(file, "utf8")
          .replace("<style>", '<style nonce="Ymlwb3Zv">'),
      });
    if (!fs.existsSync(file)) return route.abort();
    return route.fulfill({ path: file });
  });
  await p.goto("http://localhost:14642/index.html");
  await p.evaluate(() => {
    window.eventsOut = [];
    window.addEventListener("efir-studio", (e) => eventsOut.push(e.detail));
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
    window.data = {
      engine,
      rooms: { a: "Общая", b: "Кухня", c: "Мастерская", d: "Клуб" },
      icons: {},
      peers: [
        { id: "1", name: "Саша", room: "a", presence: "online", radio: true },
        { id: "2", name: "Аня", presence: "online", room: "a", radio: true },
      ],
      id: "1",
      voice: true,
      admin: true,
      title: "Привет",
      speaking: [],
      scene: null,
    };
    efirUpdate(data);
  });
  await p.evaluate(()=>{data.peers[1].breakDeadline=Date.now()+10000;efirUpdate(data)});
  assert.equal(await p.locator("#desks .breakCountdown").count(),1);
  await p.evaluate(()=>{delete data.peers[1].breakDeadline;efirUpdate(data)});
  assert.equal(await p.locator("#desks .breakCountdown").count(),0);
  await p.waitForTimeout(500);
  await p.evaluate(()=>{
    window.beforeOverrun=data.engine;
    efirNotify("tick",{...data.engine,overrun:120,used:[0,1620,0]});
  });
  assert.equal(await p.locator("#timer strong svg").getAttribute("aria-label"),"−02:00");
  assert.equal(await p.locator("body.remind").count(),0);
  await p.evaluate(()=>efirNotify("tick",window.beforeOverrun));
  for(const mode of ["focus","dnd","meeting"]){
    await p.evaluate(mode=>{
      data.airSupported=true;
      Object.assign(data.peers[1],{availability:mode,canNudge:true});
      efirUpdate(data);
    },mode);
    await p.locator("#desks .seat .machine").nth(1).click();
    const call=p.locator(".airMenu .quietCall");
    if(mode!=="dnd"){
      assert.equal(await call.count(),0);
      await p.keyboard.press("Escape");
    }else{
      assert.equal(await call.textContent(),"Тихо позвать");
      await call.hover();
      assert.equal(await p.locator(".airMenu small").count(),0);
      await call.click();
      assert.equal(await p.evaluate(()=>eventsOut.pop().value),"2");
    }
  }
  await p.evaluate(()=>{
    Object.assign(data.peers[1],{availability:"available",canNudge:false});
    data.airSupported=false;
    efirUpdate(data);
  });
  await p.click("#tools [data-act=quickAudio]");
  await p.locator('.voiceList input').fill('145');
  assert.equal(await p.evaluate(()=>eventsOut.findLast(e=>e.op==="peerVolume").value.level),145);
  await p.keyboard.press("Escape");
  await p.evaluate(()=>{efirNotify("wave","2");efirUpdate(data)});
  assert.match(await p.locator("#desks .visitorWave").getAttribute("aria-label"),/Аня/);
  assert.equal(await p.locator("body [title]").count(),0);
  await p.evaluate(()=>{const copy={...data,peers:data.peers.slice(0,1)};efirUpdate(copy)});
  assert.ok(await p.isEnabled("#ptt"));
  await p.evaluate(()=>efirUpdate(data));
  await p.screenshot({ path: ".tmp-room6.png" });

  await p.evaluate(() => run("person:0"));
  assert.equal(await p.inputValue("#packSelect"),"retro");
  assert.equal(await p.inputValue("#message"),"Я тут новенький");
  assert.equal(await p.evaluate(()=>me.emoji),"👋");
  assert.equal(await p.evaluate(()=>status(team[1])),"Я тут новенький");
  await p.selectOption("#packSelect","cute");
  await p.fill("#message","На созвоне");
  await p.dispatchEvent("#message","keydown",{key:"Enter",isComposing:true});
  assert(await p.isVisible("#message"));
  await p.press("#message","Enter");
  assert(!(await p.isVisible("#popup")));
  await p.evaluate(()=>run("person:0"));
  assert.equal(await p.inputValue("#message"),"На созвоне");
  assert.equal(await p.inputValue("#packSelect"),"cute");
  const badge = await p
    .locator("#popup .pixel")
    .first()
    .evaluate((el) => [
      getComputedStyle(el).backgroundSize,
      getComputedStyle(el).backgroundImage.slice(0, 20),
    ]);
  console.log("Badge", badge);
  assert.ok(badge[0].includes("%") && badge[1] !== "none");
  await p.screenshot({ path: ".tmp-status061.png" });
  await p.keyboard.press("Escape");
  await p.evaluate(() => run("settings"));
  assert.equal(await p.locator('#popup [data-act="furnish"]').count(), 0);
  await p.click('[data-act="appPrefs"]');
  await p.click('[data-act="diagnostics"]');
  await p.click("#wipeFaults");
  await p.keyboard.press("Escape");
  await p.evaluate(() => run("manage"));
  await p.click('[data-act="network"]');
  await p.waitForSelector('[data-act="network"] small[role=status]');
  await p.click('[data-act="roomEdit:0"]');
  assert.equal(await p.locator(".houseGallery button svg").count(), 36);
  await p.screenshot({ path: ".tmp-icons061.png" });
  await p.keyboard.press("Escape");
  const toy = p.locator(".placed:not(.boardProp)").first();
  const b = await toy.boundingBox();
  await p.mouse.move(b.x + 20, b.y + 20);
  await p.mouse.down();
  await p.mouse.move(530, 409, { steps: 6 });
  await p.mouse.up();
  await p.waitForTimeout(100);
  const moved = await toy.boundingBox();
  console.log("Toy", b, moved);
  assert.ok(moved.x > 470 && Math.abs(moved.x - b.x) > 50);
  await p.evaluate(() => {
    data.scene = {
      ...eventsOut.findLast((e) => e.op === "scene").value.data,
      rev: 1,
    };
    efirUpdate(data);
  });
  await p.click(".boardProp");
  await p.click("#takePaper");
  await p.fill("#pinForm textarea", "Собраться в 15:00");
  await p.click("#submitPin");
  await p.evaluate(() => {
    const scene = eventsOut.findLast((e) => e.op === "scene").value.data;
    if (!scene.byRoom.a.stickies.notes.length) throw Error("no sticky");
    data.scene = { ...scene, rev: 2 };
    efirUpdate(data);
  });
  await p.keyboard.press("Escape");
  await p.click("#village");
  const pane = slot=>p.locator(`[data-cabin-slot="${slot}"] .windowPane`).first();
  const light = slot=>pane(slot).evaluate(el=>getComputedStyle(el).fill);
  const smoke = slot=>p.locator(`[data-cabin-slot="${slot}"] .puff:visible`).count();
  assert.ok(await smoke(0));
  assert.equal(await smoke(1),0);
  assert.equal(await light(0),"rgb(255, 173, 99)");
  assert.equal(await light(1),"rgb(41, 41, 66)");
  await p.evaluate(()=>{data.peers[1].room="b";efirUpdate(data)});
  assert.equal(await light(1),"rgb(255, 173, 99)");
  assert.ok(await smoke(1));
  await p.evaluate(()=>{data.peers[1].room="a";efirUpdate(data)});
  assert.equal(await smoke(1),0);
  assert.equal(await light(1),"rgb(41, 41, 66)");
  await p.screenshot({ path: ".tmp-map061.png" });
  await p.click(".villagePages button:last-child");
  assert.equal(await light(0),"rgb(41, 41, 66)");
  assert.equal(await smoke(0),0);
  await p.click("#enterTown");
  assert.equal(
    await p.evaluate(() => eventsOut.findLast((e) => e.op === "move").value),
    3,
  );
  assert.deepEqual(errors, []);
  console.log("Board and room routing OK");
} finally {
  await browser.close();
}
