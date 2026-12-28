import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
const browser = await chromium.launch({
  channel: "msedge",
  args: ["--mute-audio", "--use-fake-device-for-media-stream"],
});
try {
  const page = await browser.newPage();
  page.setDefaultTimeout(5000);
  await page.goto(pathToFileURL("preview/output.css").href);
  await page.exposeFunction("allowFakeMic", () =>
    page.context().grantPermissions(["microphone"]),
  );
  await page.evaluate(() => {
    document.body.innerHTML = '<div id="anchor"></div>';
    window.notifyOutput = () => {};
    window.calls = 0;
    window.tones = [];
    const original = OscillatorNode.prototype.start;
    OscillatorNode.prototype.start = function (...args) {
      tones.push(this.frequency.value);
      return original.apply(this, args);
    };
    const open = navigator.mediaDevices.getUserMedia.bind(
      navigator.mediaDevices,
    );
    navigator.mediaDevices.getUserMedia = async (options) => {
      if (++calls === 1) throw new DOMException("Denied", "NotAllowedError");
      await allowFakeMic();
      window.fakeStream = await open(options);
      return fakeStream;
    };
  });
  await page.addScriptTag({ path: "preview/output.js" });
  await page.evaluate(() => outputPanel(document.querySelector("#anchor")));
  const select = page.locator(".soundOutput select").first();
  await select
    .locator('option[value="@access"]')
    .waitFor({ state: "attached" });
  assert.ok(await select.isEnabled());
  const firstOption = await select.locator("option").first().elementHandle();
  await page.locator(".soundOutput button").first().click();
  await page.waitForFunction(() => tones.length === 2);
  assert.deepEqual(await page.evaluate(() => [calls, ...tones]), [0, 523, 784]);
  // Sound feedback should leave the live output picker untouched.
  await page.waitForFunction(
    () => !document.querySelector(".soundOutput").dataset.feedback,
  );
  assert.ok(await firstOption.evaluate((option) => option.isConnected));
  await select.selectOption("@access");
  await page.waitForFunction(() =>
    document.querySelector("small").textContent.includes("Нет доступа"),
  );
  await select.selectOption("@access");
  await page.waitForFunction(
    () =>
      window.fakeStream &&
      !fakeStream.active &&
      document.querySelector("select").options.length > 1 &&
      !document.querySelector('option[value="@access"]'),
  );
  const outputs = await select.locator("option").count();
  await select.selectOption({ index: 1 });
  await page.waitForFunction(
    () => !!localStorage.getItem("bipovo.preview.output"),
  );
  console.log(
    "Permission denied, retry, mic stopped, output selected, two test tones OK",
    outputs,
  );
} finally {
  await browser.close();
}
