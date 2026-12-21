import vm from "node:vm";
import fs from "node:fs";
import assert from "node:assert/strict";
const { makeParty, beginRound, partyMove, partyTick } = vm.runInNewContext(
  fs.readFileSync("preview/party-engine.js", "utf8") +
    ";({makeParty,beginRound,partyMove,partyTick})",
);
for (let k = 0; k < 10; k++) {
  const g = makeParty(k, "A", 0);
  g.players.push("B");
  beginRound(g, 0);
  assert(!partyMove(g, "viewer", 0, 10));
  const move = (name, x = 0, t = 200) =>
    assert(partyMove(g, name, x, t), k + " " + name + " " + x);
  switch (k) {
    case 0:
      assert(!partyMove(g, "A", 1, 100));
      [0, 3, 1, 4, 2].forEach((x, i) => move(i % 2 ? "A" : "B", x));
      break;
    case 1:
    case 2:
      move("A");
      assert(!partyMove(g, "A", 1, 230));
      move("B", 1);
      break;
    case 3:
    case 5:
      move("B", g.prize);
      break;
    case 4:
      assert(!partyMove(g, "A", 0, 300));
      move("B", 0, g.bite + 5);
      break;
    case 6:
      move("B", g.hole);
      break;
    case 7:
      for (let i = 0; i < g.limit; i++) move(i % 2 ? "A" : "B");
      break;
    case 8:
      for (let i = 0; i < 6; i++) {
        move("B", g.cards.indexOf(i));
        move("B", g.cards.lastIndexOf(i));
      }
      break;
    case 9:
      for (let i = 1; i <= 5; i++) move("B", 0, i * 500);
      break;
  }
  assert.equal(g.phase, "done");
  assert(!partyMove(g, "A", 0, 0));
  partyTick(g, 70000, []);
  assert.equal(g.phase, "spent");
}
const a = makeParty(0, "A", 0);
partyTick(a, 3600000, []);
assert.equal(a.phase,"wait");
a.players.push("B"); beginRound(a,3600000);
assert(partyMove(a,"B",0,3600001));
partyTick(a,7200000,[]);
assert.equal(a.phase,"play");
assert(partyMove(a,"A",3,7200001));
console.log("10 games, delayed join and resume OK");
for(const lose of [false,true]){
 const g=makeParty(11,"A",0);beginRound(g,0);
 assert.equal(g.until,30000);
 if(lose){
 const wrong=g.options.flatMap((v,i)=>v!==g.order[0]?[i]:[]);
 for(const i of wrong) assert(partyMove(g,"A",i,100));
 assert.equal(g.errors,2);
 }else partyTick(g,30000,[]);
 assert.equal(g.phase,"done");assert.equal(g.winners.length,0);
}
