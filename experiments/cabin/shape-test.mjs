import assert from "node:assert/strict";
import "./silhouette.js";
import "./contact.js";
const { profiles, outline, contact } = propShape;
function sample(id, picture) {
  const buf = new Uint8Array(picture.join("").length * 4);
  [...picture.join("")].forEach((c, i) => (buf[i * 4 + 3] = c === "#" ? 255 : 0));
  profiles.set(id, { rows: outline(buf, picture[0].length, picture.length), width: 50, height: 40 });
}
sample(1, ["..#..", "..#..", "..#..", "..#.."]);
sample(2, ["#####", "#####", "#####", "#####"]);
sample(3, ["#####", "#####", "..#..", "..#.."]);
sample(4, ["..#..", "..#..", "#####", "#####"]);
const hit = (i, j, x, y = 0) => contact({ id: i, x: 0, y: 0 }, { id: j, x, y }, 100, () => 1);
assert(!hit(1, 1, 11));
assert(Math.abs(hit(1, 1, 8).overlap - 2) < 1e-6);
assert.equal(hit(2, 2, 48).overlap, 2);
assert(!hit(3, 4, 34)); // complementary ledges
assert.equal(hit(3, 3, 34).overlap, 16);
assert(!hit(2, 2, 0, 24));
const objects = [10, 20, 30].map((x, i) => ({ x, id: 10 + i, y: 50 }));
for (const o of objects) profiles.set(o.id, profiles.get(2));
const state = tableContact.begin({ objects }, objects[0], { width: 700, height: 100 });
tableContact.moveTo(state, 100, 50);
assert(state.items[0].x > 595);
assert(state.items[2].x <= 700);
for (let i = 1; i < 3; i++) assert(state.items[i].x - state.items[i - 1].x > 49);
console.log("Profiles, depth and chain contacts OK");
