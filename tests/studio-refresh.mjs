import assert from "node:assert/strict";

export async function checkSoloPrint(page) {
  await page.waitForFunction(() => model.solo && !waitingScene);
  const url = await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 2;
    const url = canvas.toDataURL();
    const state = snapshot();
    state.library = [...state.library, { title: "Test", url, printView: url }];
    if (!sendScene(state)) throw Error("First solo save failed");
    return url;
  });
  await page.waitForFunction(() => !waitingScene && model.scene.library.at(-1)?.printView);
  assert.ok(await page.evaluate(() => sendScene(snapshot())));
  await page.waitForFunction(() => !waitingScene);
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("bipovo.solo")));
  assert.equal(saved.scene.library.at(-1)?.printView, url);
}

// Use the connected host from welcome.mjs. A synthetic payload has the same
// copying cost as an image-heavy layout without loading or storing any photos.
export async function checkStudioRefresh(page) {
  const result = await page.evaluate(async () => {
    const scene = { ...model.scene, padding: "x".repeat(600_000) };
    receive({ type: "studio", data: scene });
    await Promise.resolve();
    const first = model.scene;
    const refresh = () => receive({ type: "ball", ball: null });
    const durations = [];
    for (let pass = 0; pass < 5; pass++) {
      const start = performance.now();
      for (let i = 0; i < 50; i++) refresh();
      durations.push(performance.now() - start);
    }
    const reused = first === model.scene;
    // A replacement may have the same rev after a correction or reconnect.
    receive({ type: "studio", data: { ...scene, padding: "changed" } });
    await Promise.resolve();
    const replaced = first !== model.scene && model.scene.padding === "changed";

    const engine = structuredClone(model.engine);
    engine.cfg.mode = "studio";
    engine.cfg.enabled = [false, true, false];
    const tick = () => efirNotify("tick", engine);
    tick();
    const face = () => document.querySelector("#timer strong").firstChild;
    const original = face();
    const label = () => document.querySelector("#timer").getAttribute("aria-label");
    const before = label();
    const write = Storage.prototype.setItem;
    let writes = 0;
    sendProfile();
    try {
      Storage.prototype.setItem = function (key, value) {
        if (key.startsWith("efir.profile.")) writes++;
        return write.call(this, key, value);
      };
      for (let i = 0; i < 20; i++) {
        tick();
        sendProfile();
      }
    } finally {
      Storage.prototype.setItem = write;
    }
    const sameFace = original === face();
    engine.used[1]++;
    tick();
    return {
      msPer50: durations.sort((a, b) => a - b)[2],
      loaded: first.padding?.length === 600_000,
      reused,
      replaced,
      writes,
      sameFace,
      advanced: before !== label() && original !== face(),
    };
  });
  console.log("Studio refresh", result);
  // Timings are diagnostic. Only deterministic properties gate the test.
  assert.ok(result.loaded && result.reused && result.replaced);
  assert.equal(result.writes, 0);
  assert.ok(result.sameFace && result.advanced);
}
