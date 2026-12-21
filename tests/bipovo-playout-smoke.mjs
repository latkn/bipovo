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
  assert.ok(Math.abs(regular.start-sent-.32)<1e-8);
  // One ordered stream stalls for 280 ms every two seconds, then recovers.
  const now=sent<10 && i%100>=50 && i%100<64 ? (i-i%100+64)*.02 : sent;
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
assert.ok(peak>.32 && peak<=.8);
assert.ok(gaps<1e-8 && gaps<oldGaps);
assert.equal(remote.target,.32);
assert.equal(steady.target,.32);
const burst = new VoicePlayout();
const scheduled=Array.from({length:100},()=>burst.schedule(1,.02)).filter(Boolean);
assert.ok(scheduled.length>=50 && scheduled.length<=55);
const poor=new VoicePlayout();
let holes=0;
for(let i=0;i<500;i++){
  const t=i*.02, before=poor.next;
  const slot=poor.schedule(i>=100 && i%100<25 ? t+(25-i%100)*.02 : t,.02);
  assert.ok(slot);
  if(before && slot.start-before>.001) holes++;
}
assert.equal(holes,1);
assert.ok(poor.target>=.5);
console.log({holes,delayedTarget:poor.target});
console.log({peak,gaps,oldGaps});
