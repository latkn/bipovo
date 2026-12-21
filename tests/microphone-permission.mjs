import ts from "typescript";
import vm from "node:vm";
import fs from "node:fs";
import assert from "node:assert/strict";
const {outputText}=ts.transpileModule(fs.readFileSync("src/radio.ts","utf8"),{
  compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS}
});
for(const mac of [true,false]){
  const radio={},error={value:""};
  let reply, requests=0, captures=0, transmissions=0, stops=0;
  const ref=value=>({value});
  const mocks={
    watch(){},ref,shallowRef:ref,error,t:(_,en)=>en,
    invoke:async op=>{
      assert.equal(op,"shortcuts");
    },
    HomeAudio:class{
      resume(){} reset(){} stop(){}
      start(){transmissions++}
    }
  };
  vm.runInNewContext(outputText,{
    exports:radio,require:()=>mocks,performance,clearTimeout,DOMException,
    window:{AudioEncoder:true,AudioDecoder:true,addEventListener(){},setTimeout:()=>0},
    document:{addEventListener(){}},localStorage:{getItem(){},setItem(){}},
    navigator:{userAgent:mac?"Macintosh":"Windows",mediaDevices:{
      getUserMedia(){requests++;return new Promise((resolve,reject)=>{reply=allowed=>{if(!allowed)return reject(new DOMException("Denied","NotAllowedError"));captures++;const track={stop(){stops++}};resolve({getAudioTracks:()=>[track],getTracks:()=>[track]})}})}
    }}
  });
  await radio.activateHome(false,()=>{});
  assert.equal(requests,0);
  if(mac){
    let press=radio.press("room","test");
    reply(false);
    await press;
    assert.match(error.value,/System Settings/);
    press=radio.press("room","test");
    radio.release("test");
    reply(true);
    await press;
    assert.equal(captures,1);
    assert.equal(stops,1);
    assert.equal(transmissions,0);
  }
  const press=radio.press("room","test");
  reply(true);
  await press;
  assert.equal(requests,mac?3:1);
  assert.equal(transmissions,1);
  radio.release("test");
  assert.equal(stops,mac?2:1);
}
console.log("Microphone permission flow OK");
