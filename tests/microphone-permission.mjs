import ts from "typescript";
import vm from "node:vm";
import fs from "node:fs";
import assert from "node:assert/strict";
import {micFault, path, resetVoicePath} from "../src/voiceDiagnostics.ts";
const {outputText}=ts.transpileModule(fs.readFileSync("src/radio.ts","utf8"),{
  compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS}
});
for(const mac of [true,false]){
  const radio={},error={value:""};
  let reply, requests=0, captures=0, transmissions=0, stops=0;
  let send, now=0, pulses=0, lastTrack;
  const ref=value=>({value});
  const state=ref({});
  let tick;
  const faults=[];
  const mocks={
    micFault,path,resetVoicePath,voiceFault:code=>faults.push(code),
    call(op){assert.equal(op,"signal");pulses++},signal:ref,error,t:(_,en)=>en,
    state,watch(source,callback){
      if(source===state){tick=callback;return ()=>{tick=undefined}}
    },
    Track:{Source:{Microphone:"microphone"}},RoomEvent:{},
    Room:class{
      on(){return this}
      async connect(){}
      async disconnect(){}
      localParticipant={
        audioTrackPublications:new Map(),
        async publishTrack(track){lastTrack=track}
      }
    },
    invoke:async op=>{
      assert.equal(op,"shortcuts");
    },
    HomeAudio:class{
      async resume(){} reset(){} stop(){} close(){}
      start(stream,callback){transmissions++;send=callback;lastTrack=stream.getAudioTracks()[0]}
    }
  };
  vm.runInNewContext(outputText,{
    exports:radio,require:()=>mocks,performance:{now:()=>now},clearTimeout,DOMException,
    window:{AudioEncoder:true,AudioDecoder:true,addEventListener(){},setTimeout:()=>assert.fail("unexpected PTT timeout")},
    document:{addEventListener(){}},localStorage:{getItem(){},setItem(){}},
    navigator:{userAgent:mac?"Macintosh":"Windows",mediaDevices:{
      getUserMedia(){requests++;return new Promise((resolve,reject)=>{reply=allowed=>{if(!allowed)return reject(new DOMException("Denied","NotAllowedError"));captures++;const track={readyState:"live",enabled:true,stop(){stops++}};resolve({getAudioTracks:()=>[track],getTracks:()=>[track]})}})}
    }}
  });
  await radio.activateHome(false,()=>{});
  assert.equal(requests,0);
  {
    let press=radio.press("room","test");
    reply(false);
    await press;
    if(mac)assert.match(error.value,/System Settings/);
    assert.deepEqual(faults,["micDenied"]);
    assert.equal(path.mic,false);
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
  assert.equal(requests,3);
  assert.equal(path.mic,true);
  assert.equal(transmissions,1);
  for(now=0;now<=90000;now+=20)send("frame");
  assert.equal(pulses,22);
  assert.equal(stops,1);
  radio.release("test");
  now+=5000;send("late");assert.equal(pulses,22);
  assert.equal(stops,2);
  const previous=lastTrack;
  const next=radio.press("room","test");
  reply(true);
  await next;
  previous.onended();
  previous.onmute();
  assert.ok(radio.transmitting.value);
  lastTrack.onmute();
  assert.deepEqual(faults,["micDenied","micLost"]);
  assert.equal(radio.transmitting.value,"");
  radio.closeRadio();
  radio.voice.value=true;
  await radio.connectRadio("room",{url:"wss://test.invalid",token:""});
  const liveKit=radio.press("room","test");
  reply(true);
  await liveKit;
  const initial=pulses;
  for(let second=1;second<=90;second++){now+=1000;tick()}
  assert.equal(pulses-initial,22);
  radio.release("test");
  assert.equal(tick,undefined);
  assert.equal(lastTrack.enabled,false);
}
console.log("Microphone permission flow OK");
