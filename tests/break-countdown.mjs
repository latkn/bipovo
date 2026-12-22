import assert from "node:assert/strict";
const cues = [];
globalThis.window = {playVillageCue: name => cues.push(name)};
await import("../src/desktop-rest.js");
const tick = window.villageBreakTick;
const state = {current:null, day:{done:0}, cfg:{stats:true}};
for (let left=11; left>0; left--) {
  tick(state,left,true);
  tick(state,left,true);
}
assert.deepEqual(cues,Array(10).fill("prepare"));
tick({...state,current:1},300,true);
assert.equal(cues.pop(),"breakStart");
cues.length=0;
for (let left=11; left>0; left--) tick(state,left,false);
for (let left=11; left>0; left--) tick({...state,away:true},left,true);
assert.deepEqual(cues,[]);
