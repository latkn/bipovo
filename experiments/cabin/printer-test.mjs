import { chromium } from "@playwright/test";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  channel: "msedge",
  args: ["--mute-audio"],
});
try {
  const p = await browser.newPage({ viewport: { width: 980, height: 740 } });
  const errors = [];
  p.on("pageerror", (e) => {
    errors.push(e.message);
    console.error(e.stack);
  });
  p.setDefaultTimeout(16000);
  await p.goto(
    pathToFileURL("release/preview/Bipovo-Village-Pixi.html").href + "#map",
  );
  const map = () => p.waitForSelector("#town.pixi-town .pixi-map");
  const cabin = () => p.waitForSelector(".studio:not(.pixi-away) .web-layer");
  await map();

  await p.locator(".door").nth(1).click();
  await cabin();
  await p.click(".chest");
  const src = p.locator('[data-act="toy:112"]');
  await src.scrollIntoViewIfNeeded();
  const mat = await p.locator(".playmat").boundingBox();
  await src.hover();
  await p.mouse.down();
  await p.mouse.move(mat.x + mat.width * 0.5, mat.y + mat.height * 0.65, {
    steps: 10,
  });
  await p.mouse.up();
  const printer = p.locator('.placed[data-prop="112"]');
  for (const [kind, dest] of [
    ["paste", "shelf"],
    ["drop", "board"],
    ["file", "desk"],
  ]) {
    await printer.click();
    await p.waitForSelector(".photoLab");
    await p.evaluate(async (kind) => {
      const canvas = document.createElement("canvas");
      canvas.width = 100;
      canvas.height = 70;
      const c = canvas.getContext("2d");
      c.fillStyle = "#237f73";
      c.fillRect(0, 0, 100, 70);
      const data = new DataTransfer();
      data.items.add(
        new File([await new Promise((r) => canvas.toBlob(r))], "test.png", {
          type: "image/png",
        }),
      );
      const target = document.querySelector(".photoDrop");
      if (kind === "paste")
        target.dispatchEvent(
          new ClipboardEvent("paste", { clipboardData: data, bubbles: true }),
        );
      else if (kind === "drop")
        target.dispatchEvent(
          new DragEvent("drop", { dataTransfer: data, bubbles: true }),
        );
      else {
        const input = document.querySelector(".photoLab input");
        input.files = data.files;
        input.dispatchEvent(new Event("change"));
      }
    }, kind);
    await p.click('[data-place="' + dest + '"]');
    await p.click(".photoLab .primary");
    await p.waitForSelector(".photoLab", { state: "hidden" });
    if (dest === "shelf") await p.waitForSelector(".placed.onRack img");
    if (dest === "board") {
      await p.click(".boardProp");
      await p.click(".boardPrints button");
      await p.waitForSelector(".placed:not(.onRack) img");
    }
    console.log(kind, dest, "OK");
  }
  assert.equal(await p.locator(".placed img:first-child").count(), 3);
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
