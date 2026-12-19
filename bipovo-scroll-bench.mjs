import { chromium } from "@playwright/test";
import { pathToFileURL } from "node:url";
const b = await chromium.launch({ channel: "msedge" });
for (const file of process.argv.slice(2)) {
  const p = await b.newPage({ viewport: { width: 904, height: 680 } });
  await p.goto(pathToFileURL(file).href);
  await p.waitForTimeout(800);
  console.log(
    file,
    await p.evaluate(async () => {
      const t = document.querySelector(".tableTrack"),
        d = [];
      let last = 0;
      for (let i = 0; i <= 100; i++) {
        const now = await new Promise(requestAnimationFrame);
        if (i > 10) d.push(now - last);
        last = now;
        t.scrollLeft =
          (50 - Math.abs(i - 50)) * ((t.scrollWidth - t.clientWidth) / 50);
      }
      d.sort((a, b) => a - b);
      return {
        width: t.scrollWidth,
        animations: document.getAnimations().length,
        medianMs: d[44],
        p95Ms: d[85],
        over32ms: d.filter((x) => x > 32).length,
        samples: d.length,
      };
    }),
  );
  await p.close();
}
await b.close();
