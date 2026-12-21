import assert from "node:assert/strict";
import fs from "node:fs";
import ts from "typescript";
const js = ts.transpileModule(fs.readFileSync("src/homeAudio.ts","utf8").replace(/^import capture.*$/m,""),{
  compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}
}).outputText;
const { VoicePlayout } = await import("data:text/javascript;base64,"+Buffer.from(js).toString("base64"));
const steady = new VoicePlayout(), remote = new VoicePlayout();
let gaps = 0, oldGaps = 0, oldNext = 0, peak = 0;
for(let i=0;i<2000;i++){
  const sent=i*.02;
  const regular=steady.schedule(sent,.02);
  assert.equal(regular.rate,1);
  assert.ok(Math.abs(regular.start-sent-.08)<1e-8);
  // One ordered stream stalls for 140 ms every two seconds, then recovers.
  const now=sent<10 && i%100>=50 && i%100<57 ? (i-i%100+57)*.02 : sent;
  const prev=remote.next;
  const result=remote.schedule(now,.02);
  assert.ok(result);
  assert.ok(result.start>=prev && result.start>=now);
  assert.ok(Math.abs(result.rate-1)<=.0151);
  if(prev) gaps+=result.start-prev;
  if(oldNext<now+.005){
    if(oldNext) oldGaps+=now+.08-oldNext;
    oldNext=now+.08;
  }
  oldNext+=.02;
  peak=Math.max(peak,remote.target);
}
assert.ok(peak>.15 && peak<=.2);
assert.ok(gaps<oldGaps);
assert.equal(remote.target,.08);
assert.equal(steady.target,.08);
const burst = new VoicePlayout();
assert.ok(Array.from({length:50},()=>burst.schedule(1,.02)).filter(Boolean).length<=19);
console.log({peak,gaps,oldGaps});
