import assert from "node:assert/strict";
import fs from "node:fs";
import ts from "typescript";
const js = ts.transpileModule(fs.readFileSync("src/homeAudio.ts","utf8").replace(/^import capture.*$/m,"")
  .replace(/^import .*voiceDiagnostics.*$/m,()=>fs.readFileSync("src/voiceDiagnostics.ts","utf8")),{
  compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}
}).outputText;
const { VoicePlayout, VoiceOrder, VoiceRepair, HomeAudio } = await import("data:text/javascript;base64,"+Buffer.from(js).toString("base64"));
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
// A synthetic long press with capture lagging playback by four percent.
// Keep the normal radio startup time, independently of music buffering.
const slowCapture = new VoicePlayout();
for(let i=0;i<3000;i++){
  const now=i*.02/.96;
  const prev=slowCapture.next;
  const slot=slowCapture.schedule(now,.02);
  if(i===0)assert.equal(slot.start,.32);
  else assert.equal(slot.start,prev);
  assert.ok(slot.start-now>.1 && slot.start-now<=.321);
  assert.ok(slot.rate>=.9299 && slot.rate<=1);
}
// A new speaker must prove stability before shortening the next phrase.
const first=new VoicePlayout();
for(let i=0;i<60;i++)first.schedule(i*.02,.02);
assert.equal(first.nextPhraseDelay(),.32);
for(let i=60;i<100;i++)first.schedule(i*.02,.02);
const fast=new VoicePlayout();
fast.target=first.nextPhraseDelay();
assert.equal(fast.target,.18);
for(let i=0;i<130;i++){
  const prev=fast.next;
  // Simulate a 100 ms delay, including the wait for a repair packet.
  const slot=fast.schedule(i>=90 && i<95?1.9:i*.02,.02);
  if(prev)assert.equal(slot.start,prev);
  assert.ok(Math.abs(slot.rate-1)<=.0151);
}
assert.ok(fast.nextPhraseDelay()>=.32);
assert.equal(new VoicePlayout().nextPhraseDelay(),.32);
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

const decoded=[];
const order=new VoiceOrder(bytes=>decoded.push(bytes[0]));
const put=(seq,n,marker=false)=>order.push(seq,marker,Uint8Array.of(n),320);
put(65534,2);put(65533,1,true);
put(0,4);put(1,5);put(1,5);
assert.deepEqual(decoded,[1,2]);
await new Promise(r=>setTimeout(r,55));
put(65535,3);
assert.deepEqual(decoded,[1,2,3,4,5]);
put(65534,2); // duplicate
put(3,7);put(5,9); // holes: no head-of-line stall after deadline
await new Promise(r=>setTimeout(r,190));
assert.deepEqual(decoded,[1,2,3,4,5,7,9]);
put(2,6);put(7,11);order.close();
await new Promise(r=>setTimeout(r,160));
assert.deepEqual(decoded,[1,2,3,4,5,7,9]);
console.log("Ordered late arrival, wrap, duplicate, timeout and cancel OK");

const ring = new VoiceRepair(), restored=[];
const playback = new VoiceOrder(data=>restored.push(data[0]));
const listener={ssrc:0,playout:{target:.32,next:0},order:playback};
const simulated={streams:new Map([["test",listener]]),ctx:{state:"running"}};
globalThis.window=globalThis;
for(let i=0;i<100;i++){
  const bytes=Buffer.alloc(13);
  bytes[0]=128;bytes[1]=111|(i===0?128:0);
  bytes.writeUInt16BE((65533+i)&65535,2);bytes[12]=i;
  const packet=bytes.toString("base64"), repair=ring.take(packet);
  if(i<3||i>=23&&i<28||i===45)continue;
  HomeAudio.prototype.receive.call(simulated,"test",packet,repair);
}
clearTimeout(listener.expires);
playback.close();
assert.deepEqual(restored,Array.from({length:100},(_,i)=>i));
console.log("Restored all 100 packets in order despite 9 lost originals");
