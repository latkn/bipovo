import assert from "node:assert/strict";
import "../src/game/cabin.js";

const { transition, unpack, pack, motion, accepts } = globalThis.BipovoCabin;
const duck = { id: 100, x: 10, y: 80, arrives: true };
const data = {
  title: "Test",
  id: "p",
  peers: [{ id: "p", room: "b" }],
  rooms: { b: "B", a: "A" },
  icons: { a: "x" },
  scene: { byRoom: { a: { objects: [duck] }, b: { objects: [], sky: 7 } } },
};
const update = transition(["a", "b"], 1, data);
assert(update.changed && update.switchedHut);
assert(!transition(update.ids, 0, data).switchedHut);
assert.equal(transition([], 0, { ...data, peers: [] }), null);
assert.equal(transition([], 0, { ...data, rooms: {} }), null);
const snapshot = unpack(data, update.ids);
assert.equal(snapshot.rooms[1].sky, 7);
assert.equal(snapshot.rooms[1].symbol, "x");
const saved = pack(data.title, update.ids, snapshot, (id) => [id]);
assert.deepEqual(saved.byRoom.b.objects, []);
assert.deepEqual(saved.byRoom.a.objects, [{ id: 100, x: 10, y: 80 }]);
assert.deepEqual(saved.byRoom.a.stickies, ["a"]);
assert.equal(duck.arrives, true);
const bounds = { left: 20, top: 50, width: 300, height: 100 };
const desk = { left: 0, right: 500, width: 500 };
const chest = { right: 62 };
assert.deepEqual(BipovoCabin.placement({ x: 0, y: 280 }, bounds, desk, chest), { x: 0, y: 100, tapeX: 20 });
assert.deepEqual(BipovoCabin.placement({ x: 550, y: 0 }, bounds, desk, chest), { x: 100, y: 0, tapeX: 92 });
assert.equal(BipovoCabin.placement({ x: 0, y: 0 }, { ...bounds, height: 0 }, desk, chest), null);
const packet = { ...motion(100, "a", 4, { x: 120, y: 99 }, bounds), room: 1 };
assert.equal(packet.x, 33.3);
assert.equal(packet.y, 49);
assert.equal(motion(100, "a", 4, { x: 0, y: 0 }, { ...bounds, width: 0 }), null);
assert(accepts(packet, update.ids, 1, 4));
assert(!accepts(packet, ["a", "b"], 1, 4));
assert(!accepts(packet, update.ids, 0, 4));
assert(!accepts(packet, update.ids, 1, 5));
assert(!accepts({ ...packet, y: Infinity }, update.ids, 1, 4));
console.log("Cabin identity, serialization and transient motion OK");
