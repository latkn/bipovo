import { chromium } from "@playwright/test";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  channel: "msedge",
  args: ["--mute-audio"],
});
try {
  const p = await browser.newPage({ viewport: { width: 950, height: 650 } });
  await p.goto(pathToFileURL("release/preview/Bipovo-15.html").href + "#music");
  await p.evaluate(() => {
    for (const s of [30, 60, 120, 300]) {
      const seen = [];
      for (let i = 0; i < 100; i++) {
        const idea = restIdea(s);
        if (
          seen.includes(idea) ||
          !restIdeas.some(([min, list]) => min <= s && list.includes(idea))
        )
          throw Error(idea);
        seen.push(idea);
        if (seen.length > 6) seen.shift();
      }
    }
    run("rest:active");
  });
  const tip = p.locator(".restScene p");
  const text = await tip.innerText({ timeout: 3000 });
  await p.waitForTimeout(1200);
  assert.equal(await tip.innerText(), text);
  console.log(text, await p.locator("#restBar").getAttribute("max"));
  await p.evaluate(() => restScene("active", 30, false));
  assert.equal(await tip.count(), 0);
} finally {
  await browser.close();
}
