// Run under Node 24. No microphone, network or real clipboard access.
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {runInNewContext} from "node:vm";
import {installVoiceLabels,installVoiceReport,micFault,voiceFault,path,resetVoicePath} from "../src/voiceDiagnostics.ts";
const source=readFileSync("src/diagnostics.js","utf8").replaceAll("__VERSION__","0.9.15");
const key="bipovo.faults.v1";
const values=new Map();
let denied=false, report="";
const localStorage={
  getItem(k){if(denied)throw Error();return values.get(k)},
  setItem(k,v){if(denied)throw Error();values.set(k,v)}
};
const elements={faultList:{},wipeFaults:{},copyFaults:{},faultResult:{}};
function openWindow(widget=false){
  globalThis.window={addEventListener(){}};
  installVoiceLabels(false);
  if(!widget)installVoiceReport(()=>({connected:true,enabled:true,allowed:true,local:true,context:"suspended"}));
  runInNewContext(source,{window,document:{addEventListener(){}},show(){},$:id=>elements[id],localStorage,
    navigator:{clipboard:{writeText:async text=>{report=text}}}});
}
globalThis.window={};
voiceFault("voiceInit");
openWindow();
for(const [name,code] of [["NotAllowedError","micDenied"],["NotFoundError","micMissing"],
  ["OverconstrainedError","micSelection"],["NotReadableError","micDevice"]]){
  assert.equal(micFault({name,message:"PRIVATE_DEVICE"}),code);
  voiceFault(code);
  voiceFault(code);
}
window.bipFault("PRIVATE_DEVICE");
for(const code of ["voiceSuspended","voiceDecode","voiceSend","voiceSink"])voiceFault(code);
const rows=JSON.parse(values.get(key));
assert.equal(rows.length,9);
assert(rows.every(row=>Object.keys(row).sort().join()==="code,count,time,version"));
assert(!values.get(key).includes("PRIVATE_DEVICE"));
openWindow(true);
assert.equal(JSON.parse(values.get(key)).length,9);
openWindow();
window.openDiagnostics();
window.bipFault("sceneBall");
window.bipFault("sceneBall");
path.received=true;
await elements.copyFaults.onclick();
const [header,...entries]=report.split("\n").map(line=>JSON.parse(line));
assert.equal(header.schema,"bipovo.diagnostics.v2");
assert.equal(entries.find(row=>row.code==="sceneBall").count,2);
assert.equal(header.voice.received,true);
assert.equal(header.voice.decoded,false);
assert.equal(header.voice.played,false);
assert.equal(header.voice.audioContext,"suspended");
assert.match(report,/micDenied/);
assert(!report.includes("PRIVATE_DEVICE"));
resetVoicePath();
elements.wipeFaults.onclick();
assert.equal(values.get(key),"[]");
denied=true;
openWindow();
voiceFault("voiceSend");
window.openDiagnostics();
await elements.copyFaults.onclick();
assert.match(report,/voiceSend/);
assert.equal(JSON.parse(report.split("\n")[0]).voice.received,false);
console.log("Voice diagnostics: fault labels, early startup, shared log, privacy, copy, wipe, memory fallback OK");
