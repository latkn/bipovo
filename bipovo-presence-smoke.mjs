import fs from "node:fs";
import { chromium } from "@playwright/test";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  channel: "msedge",
  args: ["--mute-audio"],
});
try {
  const p = await browser.newPage({ viewport: { width: 1100, height: 840 } });
  p.setDefaultTimeout(4000);
  p.on("pageerror", (e) => console.log(e.message));
  await p.goto(
    pathToFileURL("release/preview/Bipovo.html").href + "?presence#music",
  );
  await p.waitForTimeout(700);
  console.log(
    await p
      .locator("#desks .seat")
      .evaluateAll((a) => a.map((e) => [e.className, e.innerText])),
  );
  const rect = await p.locator("#desks .machine").first().boundingBox();
  await p.screenshot({
    path: "release/preview/Presence.png",
    clip: { x: 60, y: rect.y - 8, width: 980, height: rect.height + 74 },
  });
  assert.equal(await p.locator("#desks .idleFace").count(), 2);
  assert.equal(await p.locator("#desks .resting .breakFace").count(), 1);
  assert.equal(await p.locator("#desks .absent .standby").count(), 1);

  await p.route("http://localhost:14642/**", (r) => {
    const f = new URL(r.request().url()).pathname.slice(1);
    if (!/^[a-z0-9.-]+$/.test(f) || !fs.existsSync("public/studio/" + f))
      return r.abort();
    return r.fulfill({ path: "public/studio/" + f });
  });
  await p.goto("http://localhost:14642/index.html");
  const peers = ["online", "away", "break"].map((presence, i) => ({
    name: "peer" + i,
    room: "x",
    id: String(i),
    presence,
    look: "#ed9d86|||1",
    radio: true,
  }));
  const data = {
    title: "Bipovo",
    id: "0",
    rooms: { x: "Room" },
    icons: {},
    peers,
    speaking: [],
    scene: null,
    voice: true,
  };
  await p.evaluate((d) => efirUpdate(d), data);
  assert.equal(await p.locator("#desks .resting .breakFace").count(), 1);
  assert.equal(await p.locator("#desks .resting .headphones").count(), 0);
  assert.equal(await p.locator("#desks .absent .standby").count(), 1);
  peers[1].presence = "break";
  peers[2].presence = "online";
  peers[0].presence = "break";
  await p.evaluate((d) => efirUpdate(d), data);
  assert.equal(await p.locator("#desks .resting .breakFace").count(), 2);
  assert.equal(await p.locator("#desks .idleFace").count(), 0);
  console.log("Presence OK");
} finally {
  await browser.close();
}
