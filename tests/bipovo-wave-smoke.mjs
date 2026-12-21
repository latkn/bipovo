import { chromium } from "@playwright/test";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  channel: "msedge",
  args: ["--mute-audio"],
});
try {
  const p = await browser.newPage({ viewport: { width: 904, height: 680 } });
  p.on("pageerror", (e) => console.log(e.message));
  p.setDefaultTimeout(3000);
  await p.goto(
    pathToFileURL("release/preview/Bipovo.html").href + "?wave#music",
  );
  await p.waitForSelector("#desks .visitorWave");
  await p.waitForTimeout(700);
  await p.screenshot({ path: "release/preview/Wave.png" });
  for (const mode of ["normal", "small", "tiny"]) {
    await p.evaluate((mode) => {
      run("size:" + mode);
      miniSignal("wave", { name: "Регина" });
    }, mode);
    await p.waitForTimeout(500);
    const box = await p.locator("#mini").boundingBox(),
      wave = await p.locator("#mini .visitorWave").boundingBox();
    assert(
      wave.x >= box.x &&
        wave.y >= box.y &&
        wave.y + wave.height <= box.y + box.height &&
        wave.x + wave.width <= box.x + box.width,
    );
    await p
      .locator("#mini")
      .screenshot({ path: "release/preview/Wave-" + mode + ".png" });
  }
} finally {
  await browser.close();
}
