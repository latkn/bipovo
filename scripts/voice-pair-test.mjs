import {readFileSync} from "node:fs";
import {chromium} from "@playwright/test";
import {build} from "esbuild";
import {spawn} from "node:child_process";
import {createInterface} from "node:readline";
import assert from "node:assert/strict";
import {once} from "node:events";

// Exercise the application codec and Rust room router. No microphone, network or audio files.
const bundle=await build({entryPoints:["src/homeAudio.ts"],bundle:true,format:"iife",globalName:"voiceTest",write:false,
  plugins:[{name:"capture",setup(b){b.onResolve({filter:/capture\.js\?/},()=>({path:"worklet",namespace:"test"}));
    b.onLoad({filter:/.*/,namespace:"test"},()=>({contents:'export default "data:text/javascript;base64,'+readFileSync("src/capture.js","base64")+'"'}));}}]});
const browser=await chromium.launch({channel:"msedge",args:["--mute-audio","--disable-background-timer-throttling","--disable-renderer-backgrounding","--autoplay-policy=no-user-gesture-required"]});
const hub=spawn("server/target/debug/examples/photo_pair",[],{windowsHide:true,stdio:["pipe","pipe","inherit"]});
const done=once(hub,"exit");
const lines=createInterface({input:hub.stdout})[Symbol.asyncIterator]();
const faults=[];
const stalls=process.argv.includes("--stalls");
const sudden=process.argv.includes("--sudden");
let stopping=false;
try {
  const {room,ids}=JSON.parse((await lines.next()).value);
  const pages=await Promise.all([browser.newPage(),browser.newPage()]);
  for(const [i,page] of pages.entries()){
    await page.route("**/*",route=>route.fulfill({body:"<!doctype html><title>Voice test</title>",contentType:"text/html"}));
    await page.goto("http://localhost/");
    page.on("pageerror",()=>faults.push("page"));
    await page.exposeFunction("sendFrame",(data,repair)=>{
      if(!stopping)hub.stdin.write(JSON.stringify([i,{op:"rtp",room,scope:"room",data,repair}])+"\n");
    });
    if(process.argv.includes("--fast"))await page.evaluate(()=>localStorage.setItem("bipovo.fastVoice","1"));
    await page.addScriptTag({content:bundle.outputFiles[0].text});
    await page.evaluate(async hz=>{
      const s=window.stats={sent:0,received:0,played:0,ended:0,errors:0};
      const h=window.home=new voiceTest.HomeAudio(()=>1,()=>{},(id,level)=>{
        if(id!=="local" && level>0.01){s.played++;s.last=performance.now();s.first??=s.last-s.arrival;}
      },()=>s.errors++);
      await h.resume();
      const create=h.ctx.createBufferSource.bind(h.ctx);
      h.ctx.createBufferSource=()=>{
        const node=create(),start=node.start.bind(node);
        node.start=when=>{
          if(s.end!==undefined)s.gap+=Math.max(0,when-s.end)*1000;
          s.end=when+node.buffer.duration/node.playbackRate.value;
          node.addEventListener("ended",()=>s.ended++);
          start(when);
        };
        return node;
      };
      const tone=h.ctx.createOscillator(),stream=h.ctx.createMediaStreamDestination();
      tone.frequency.value=hz;
      tone.connect(stream);
      tone.start();
      const meter=h.ctx.createAnalyser();
      meter.fftSize=8192;
      h.outputLimiter.connect(meter);
      window.peak=()=>{
        const bins=new Uint8Array(meter.frequencyBinCount);
        meter.getByteFrequencyData(bins);
        return bins.indexOf(Math.max(...bins))*h.ctx.sampleRate/meter.fftSize;
      };
      window.talk=()=>{s.begin=performance.timeOrigin+performance.now();return h.start(stream.stream,(data,repair)=>{s.encode??=performance.timeOrigin+performance.now();s.sent++;window.sendFrame(data,repair)},()=>true,"local")};
    },i?880:440);
  }
  await pages[0].waitForTimeout(1200);
  let held=false,round=0;
  const counts=[0,0];
  const route=async()=>{
    for await(const line of lines){
      if(stopping)break;
      const [i,m]=JSON.parse(line);
      if(m.type!=="rtp")continue;
      if(m.from!==ids[1-i]){faults.push("sender");continue}
      if((stalls || (sudden && round>=3)) && !held && ++counts[i]===52){
        held=true; // Pause the shared bridge only once per round, even in duplex.
        await new Promise(r=>setTimeout(r,280));
      }
      await pages[i].evaluate(m=>{stats.arrival??=performance.now();stats.received++;home.receive(m.from,m.data,m.repair)},m);
    }
  };
  route().catch(()=>{if(!stopping)faults.push("router")});
  for(const active of [[0],[1],[0,1],[0,1]]){
    await Promise.all(pages.map(p=>p.evaluate(()=>{delete stats.arrival;delete stats.first;delete stats.encode;delete stats.end;stats.gap=0})));
    round++;
    held=false;
    counts.fill(0);
    const before=await Promise.all(pages.map(p=>p.evaluate(()=>stats.played)));
    await Promise.all(active.map(i=>pages[i].evaluate(()=>talk())));
    await pages[0].waitForTimeout(3300);
    const clocks=await Promise.all(pages.map(p=>p.evaluate(()=>({...stats,origin:performance.timeOrigin}))));
    for(const i of [0,1]){
      const result=await pages[i].evaluate(()=>({...stats,hz:peak()}));
      const played=result.played-before[i];
      if(active.includes(1-i)){
        const tx=clocks[1-i],rx=clocks[i];
        const arrival=rx.origin+rx.arrival;
        console.log("ms",JSON.stringify({receiver:i,capture:Math.round(tx.encode-tx.begin),bridge:Math.round(arrival-tx.encode),play:Math.round(rx.first),total:Math.round(arrival+rx.first-tx.begin),gap:Math.round(rx.gap)}));
      }
      assert.equal(result.errors,0);
      if(active.includes(1-i)){
        assert(played>80);
        assert(Math.abs(result.hz-(i?440:880))<30,"peak "+result.hz);
      }else assert.equal(played,0);
    }
    await Promise.all(active.map(i=>pages[i].evaluate(()=>home.stop())));
    const stop=Date.now();
    for(const i of active){
      const sent=await pages[i].evaluate(()=>stats.sent);
      await pages[1-i].waitForFunction(n=>stats.received>=n && stats.ended===n && performance.now()-stats.last>100,sent,{timeout:4500});
    }
    console.log("drain including 100ms silence",Date.now()-stop);
    const totals=await Promise.all(pages.map(p=>p.evaluate(()=>stats)));
    for(const [i,t] of totals.entries()){
      assert.equal(t.errors,0);
      assert.equal(t.received,totals[1-i].sent);
      console.log("totals",i,t.sent,t.received,t.ended);
    }
  }
  assert.deepEqual(faults,[]);
}finally{
  stopping=true;
  hub.stdin.end();
  await browser.close();
  await done;
}
