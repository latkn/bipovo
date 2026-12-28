import assert from "node:assert/strict";
import { PhotoLink } from "../src/photoLink.ts";

const sent = [];
const link = new PhotoLink(packet => sent.push(packet));
const photo = { printView: "" };
const scene = { op: "studioSave", data: { library: [photo] } };
// Put the first half of a surrogate pair on the fragment boundary.
const prefix = JSON.stringify(scene).indexOf('""') + 1;
photo.printView = "x".repeat(2047 - prefix) + "📷" + "y".repeat(2200);

link.receive({ type: "welcome", photoChunks: false });
link.send(scene);
assert.equal(sent.shift(), scene);
link.receive({ type: "welcome", photoChunks: true });
const reference = { op: "studioSave", data: { title: "x".repeat(3000), library: [{ printRef: 0 }] } };
link.send(reference);
assert.equal(sent.shift(), reference);
link.send(scene);
assert.equal(sent[0].data.length, 2047);
assert.equal(sent[0].seq, 1);
link.receive({ type: "photoAck", seq: 2 });
assert.equal(sent.length, 1);

const edit = { op: "studioSave", data: { title: "before" } };
link.send(edit);
edit.data.title = "after";
for (const op of ["rtp", "music", "ping"]) {
  const live = { op, data: "test" };
  link.send(live);
  assert.equal(sent.pop(), live);
  const reply = { type: op, data: "test" };
  assert.equal(link.receive(reply), reply);
}
let raw = "";
let seq = 0;
while (sent[0]?.op === "photoPart") {
  assert.equal(sent.length, 1);
  const part = sent.shift();
  assert.equal(part.seq, ++seq);
  assert.ok(part.data.isWellFormed() && part.data.length <= 2048);
  raw += part.data;
  link.receive({ type: "photoAck", seq });
}
assert.deepEqual(JSON.parse(raw), scene);
assert.equal(sent.shift().data.title, "before");
assert.equal(sent.length, 0);

for (const start of [1, 3]) {
  const head = { type: "photoPart", seq: start, data: '{"type":"studio",', end: false };
  assert.equal(link.receive(head), null);
  assert.deepEqual(sent.shift(), { op: "photoAck", seq: start });
  const finish = { ...head, seq: start + 1, data: '"data":{}}', end: true };
  assert.deepEqual(link.receive(finish), { type: "studio", data: {} });
  assert.deepEqual(sent.shift(), { op: "photoAck", seq: start + 1 });
}
assert.throws(() => link.receive({ type: "photoPart", seq: 9, data: "" }), /Invalid photo fragment/);
console.log("PhotoLink OK");
