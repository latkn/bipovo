import { chromium } from "@playwright/test";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  channel: "msedge",
  args: ["--mute-audio"],
});
try {
  const p = await browser.newPage({ viewport: { width: 904, height: 680 } });
  p.setDefaultTimeout(2300);
  const errors = [];
  p.on("pageerror", (e) => {
    errors.push(e.message);
    console.log(e.message);
  });
  await p.goto(pathToFileURL("release/preview/Bipovo.html").href + "#music");
  const open = () => p.click("#tools [data-act=quickAudio]");
  await open();
  await p.click("#radioQuick .soundOutput button");
  await p
    .locator("#radioQuick")
    .screenshot({ path: "release/preview/Output.png" });
  await p.evaluate(() => {
    window.outputs = [
      { kind: "audiooutput", deviceId: "phones", label: "Тестовые наушники" },
    ];
    navigator.mediaDevices.enumerateDevices = async () => outputs;
    window.routed = [];
    AudioContext.prototype.setSinkId = async function (id) {
      routed.push(id);
    };
    navigator.mediaDevices.dispatchEvent(new Event("devicechange"));
  });
  await p.selectOption("#radioQuick .soundOutput select", "phones");
  await p.waitForFunction(() => routed.includes("phones"));
  await p.click(".allAudio");
  await p.waitForSelector("#popup .soundOutput select");
  assert.equal(await p.inputValue("#popup .soundOutput select"), "phones");
  await p.evaluate(() => {
    outputs = [];
    navigator.mediaDevices.dispatchEvent(new Event("devicechange"));
  });
  await p.waitForFunction(
    () =>
      routed.at(-1) === "" &&
      localStorage.getItem("bipovo.preview.output") === "",
  );
  await p.keyboard.press("Escape");
  await open();
  const voice = p.locator(".voiceList input").first();
  await voice.fill("145");
  await p.keyboard.press("Escape");
  await open();
  assert.equal(await voice.inputValue(), "145");
  await open();
  assert.equal(await voice.isVisible(), false);
  await open();
  await p.click(".normalize");
  assert.equal(await voice.inputValue(), "100");
  await p.keyboard.press("Escape");
  for (const op of [
    "settings",
    "rhythm",
    "widgetSize",
    "manage",
    "person:0",
    "sound",
  ]) {
    await p.evaluate((op) => {
      run("close");
      run(op);
    }, op);
    await p.waitForTimeout(140);
    if (op === "rhythm")
      assert(
        await p
          .locator(".duration .selected")
          .evaluate(
            (b) =>
              getComputedStyle(b).backgroundColor !==
              getComputedStyle(b.parentElement.firstChild).backgroundColor,
          ),
      );
    if (op === "settings") {
      assert.equal(await p.locator("#caseColor").count(), 1);
      assert.equal(await p.locator("[data-act=design]").count(), 0);
      await p.fill("#caseColor", "#e6bd77");
      await p.click("#resetCase");
    }
    if (op === "person:0") {
      const checkTabs = async (n) => {
        const tabs = p.locator(".moodTabs button");
        assert.equal(await tabs.count(), n);
        assert(
          await tabs.evaluateAll((items) =>
            items.every(
              (b, i) =>
                !i ||
                Math.abs(
                  b.getBoundingClientRect().left -
                    items[i - 1].getBoundingClientRect().right,
                ) < 1,
            ),
          ),
        );
      };
      await checkTabs(4);
      await p.locator("#popup .palette button").nth(1).click();
      await p.evaluate(() => {
        run("close");
        run("person:0");
      });
      await checkTabs(5);
      await p.locator(".moodTabs button").first().click();
      await p
        .locator("#popup")
        .screenshot({ path: "release/preview/Settings-frequent.png" });
      await p.locator(".moodTabs button").nth(1).click();
    }
    if (op === "sound") await p.click("#villageTones summary");
    await p.locator("#popup").screenshot({
      path: "release/preview/Settings-" + op.split(":")[0] + ".png",
    });
  }
  await p.evaluate(() => {
    run("close");
    team.splice(1);
    draw();
  });
  assert(await p.locator("#ptt").isEnabled());
  await p.hover("#ptt");
  await p.mouse.down();
  assert(await p.evaluate(() => !!tx));
  await p.mouse.up();
  await p.goto(
    pathToFileURL("release/preview/Bipovo.html").href + "?widget#music",
  );
  await p.waitForSelector("#mini:not([hidden])");
  for (const mode of ["normal", "small", "tiny", "warning", "over"]) {
    if (mode !== "normal")
      await p.evaluate(
        (mode) =>
          run((["warning", "over"].includes(mode) ? "rest:" : "size:") + mode),
        mode,
      );
    const b = await p.locator("#mini").boundingBox();
    await p.screenshot({
      path: "release/preview/Widget-" + mode + ".png",
      clip: {
        x: b.x - 12,
        y: b.y - 12,
        width: b.width + 24,
        height: b.height + 24,
      },
    });
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
