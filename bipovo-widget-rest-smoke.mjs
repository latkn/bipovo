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
  p.setDefaultTimeout(2800);
  for (const size of ["normal", "small", "tiny"]) {
    await p.goto(
      pathToFileURL("release/preview/Bipovo-15.html").href +
        "?widget=" +
        size +
        "&pause#music",
    );
    const cup = p.locator("#mini .miniPause");
    await cup.waitFor();
    for (const mode of ["warning", "over"]) {
      if (mode === "over") await p.evaluate(() => run("rest:over"));
      await p.waitForTimeout(190);
      const b = await p.locator("#mini").boundingBox();
      await p.screenshot({
        path: "release/preview/Cup-" + size + "-" + mode + ".png",
        clip: b,
      });
      const c = await cup.boundingBox(),
        t = await p.locator("#mini .miniClock").boundingBox();
      console.log(size, c, t);
      assert(Math.abs(c.y - t.y) < 5 && c.x + c.width <= t.x + 3);
    }
    await cup.click();
    await p.locator(".restScene").waitFor();
  }
} finally {
  await browser.close();
}
