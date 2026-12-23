import assert from "node:assert/strict";
import "../../src/game/pixi/silhouette.js";
import "../../src/game/pixi/contact.js";
const { profiles, outline, contact } = propShape;
function sample(id, picture) {
  const buf = new Uint8Array(picture.join("").length * 4);
  [...picture.join("")].forEach((c, i) => (buf[i * 4 + 3] = c === "#" ? 255 : 0));
  const args = [buf, picture[0].length, picture.length];
  profiles.set(id, { rows: outline(...args), columns: outline(...args, true), width: 50, height: 40 });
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
for (const dir of [-1, 1]) {
  const pair = [{ id: 2, x: 50, y: 50 - dir * 30 }, { id: 10, x: 50, y: 50 + dir * 20 }];
  const s = tableContact.begin({ objects: pair }, pair[0], { width: 700, height: 100 });
  for (const target of [50, 50 + dir * 50]) {
    tableContact.moveTo(s, 50, target);
    const [a, b] = s.items;
    const distance = 20 * (tableContact.scale(a.y) + tableContact.scale(b.y));
    assert(Math.abs(dir * (b.y - a.y) - distance) < 0.3, JSON.stringify(s));
    assert.equal(b.x, a.x);
  }
}
// Only the short ledge overlaps the narrow upright.
const ledge = { id: 3, x: 0, prevY: 0, y: 2 };
const post = { id: 1, x: 17, prevY: 21, y: 21 };
assert.equal(contact(ledge, post, 100, () => 1, true).overlap, propShape.depth);
