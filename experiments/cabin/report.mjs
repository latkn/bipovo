import fs from "node:fs";
import assert from "node:assert/strict";

const summary = [];
for (const [file, scenario] of [
  [".tmp-native-results.json", "baseline"],
  [".tmp-paused.json", "paused"],
  [".tmp-still.json", "still"],
]) {
  const paused = scenario !== "baseline";
  const rows = JSON.parse(fs.readFileSync(file, "utf8"));
  for (const mode of paused ? ["dom", "pixi"] : ["dom", "translate", "pixi"]) {
    for (const phase of paused ? ["widget", "tray"] : ["idle", "moving", "widget", "tray"]) {
      const samples = rows.filter((r) => r.mode === mode && r.phase === phase);
      assert.deepEqual(
        samples.map((r) => r.round),
        [0, 1, 2],
      );
      const median = (key) => {
        const values = samples.map((r) => r[key]).sort((a, b) => a - b);
        assert(values.every(Number.isFinite));
        return +values[1].toFixed(2);
      };
      summary.push({
        mode,
        scenario,
        phase,
        fps: median("fps"),
        cpu: median("cpu"),
        gpu3d: median("gpu3d"),
        privateMiB: median("privateMiB"),
      });
    }
  }
}
console.table(summary);
