// Two isolated Edge pages. Local relay mirrors the negotiated Rust studio protocol.
// --rust uses the in-memory photo_pair example and shapes both directions.
// Count JSON payload bytes, never microphone data.
import {chromium} from "@playwright/test";
import {createRequire,stripTypeScriptTypes} from "node:module";
import {readFileSync} from "node:fs";
import {createServer} from "node:http";
import assert from "node:assert/strict";
const {wsServer}=createRequire(import.meta.url)("../../node_modules/playwright-core/lib/utilsBundle.js");
const http=createServer((req,res)=>{res.setHeader("Content-Type","text/html");res.end('<canvas width="720" height="480"></canvas><img>')});
const relay=new wsServer({server:http,perMessageDeflate:false});
await new Promise(r=>http.listen(0,"127.0.0.1",r));
const origin="http://127.0.0.1:"+http.address().port;
console.log("Local test relay", { origin, pid: process.pid, cwd: process.cwd(), started: new Date().toISOString() });
let browser;
const read=f=>readFileSync(f,"utf8");
let rx,mode,photo,rev,bytes,next,up,limit;
import {spawn} from "node:child_process";
import {createInterface} from "node:readline";
const rust=process.argv.includes("--rust");
const slow=rust||process.argv.includes("--slow");
let hub,sender,moves;
function relayTo(i,raw){
 hub.stdin.write("["+i+","+raw+"]\n");
}
function openPair(){
 return new Promise((resolve,reject)=>{
   hub=spawn("server/target/debug/examples/photo_pair",[],{stdio:["pipe","pipe","inherit"],windowsHide:true});
   hub.once("error",reject);
   hub.once("exit",()=>reject(Error("Pair failed to start")));
   createInterface({input:hub.stdout}).on("line",line=>{
     const msg=JSON.parse(line);
     if(msg.room)return resolve(msg.room);
     const [i,m]=msg,wire=JSON.stringify(m);
     if(m.type==="error")throw Error(m.msg);
     if(!i){
       if(m.type==="photoAck")ackBytes+=Buffer.byteLength(wire);
       return upAck(wire,()=>sender.send(wire));
     }
     if(m.type!=="rtp")bytes+=Buffer.byteLength(wire);
     if(m.photoBase!==undefined)moves+=Buffer.byteLength(wire);
     download(wire,()=>{
       rx.send(wire);
       if(!elapsed&&(m.end||m.type==="studio"))elapsed=performance.now()-startPhoto;
     });
   });
 });
}
let startPhoto,elapsed,ackBytes;
function lane(){
 let tail=0;
 const fifo=[];
 function drain(){
   while(fifo.length && fifo[0].at<=performance.now())fifo.shift().deliver();
   if(fifo.length)setTimeout(drain,Math.max(1,Math.ceil(fifo[0].at-performance.now())));
 }
 return (wire,deliver)=>{
   tail=Math.max(tail,performance.now())+Buffer.byteLength(wire)*8/limit;
   fifo.push({at:tail+10,deliver});
   if(fifo.length===1)drain();
 };
}
const upload=lane(),download=lane(),upAck=lane(),downAck=lane();
let sheet="",pos=0,seq=0;
function sendPart(){
 const data=sheet.slice(pos,pos+2048);
 pos+=data.length;
 const wire=JSON.stringify({type:"photoPart",seq:++seq,data,end:pos===sheet.length});
 bytes+=Buffer.byteLength(wire);
 download(wire,()=>rx.send(wire));
}
function accept(ws,raw){
 let m=JSON.parse(raw);
 if(m.op==="photoPart"){
   const ack=JSON.stringify({type:"photoAck",seq:m.seq});
   ackBytes+=ack.length;
   upAck(ack,()=>ws.send(ack));
   sheet+=m.data;
   if(!m.end)return;
   m=JSON.parse(sheet);
 }
 if(m.op==="studioSave"){
   sheet=JSON.stringify({type:"studio",data:{...m.data,rev:++rev}});
   if(mode==="chunks"){pos=seq=0;sendPart();return}
   bytes=Buffer.byteLength(sheet);
   download(sheet,()=>{rx.send(sheet);elapsed=performance.now()-startPhoto});
 }else download(raw,()=>rx.send(raw.toString()));
}
const queue=[];
function drain(){
  const now=performance.now();
  while(queue.length&&queue[0].at<=now)rx.send(queue.shift().wire);
  if(queue.length)setTimeout(drain,Math.max(1,Math.ceil(queue[0].at-now)));
}
relay.on("connection",(ws,req)=>{
 if(req.url==="/receive"){
   rx=ws;
   if(slow)ws.on("message",raw=>{
     ackBytes+=raw.length;
     if(rust)return downAck(raw,()=>relayTo(1,raw));
     downAck(raw,()=>{
       assert.equal(JSON.parse(raw).seq,seq);
       if(pos<sheet.length)sendPart();else elapsed=performance.now()-startPhoto;
     });
   });
   return;
 }
 ws.on("message",raw=>{
   const m=JSON.parse(raw);
   if(slow){
     if(m.op==="studioSave"||m.op==="photoPart"){
       if(!up)startPhoto=performance.now();
       up+=raw.length;
     }
     if(rust){
       sender=ws;
       if(m.op==="end")return setTimeout(()=>download(raw,()=>rx.send(raw.toString())),250);
       upload(raw,()=>relayTo(0,raw));
     }else upload(raw,()=>accept(ws,raw));
     return;
   }
   let message=m;
   if(m.op==="studioSave"){
     up+=raw.length;
     const item=m.data.library[0];
     if(item.printView)photo=item;
     else assert.equal(item.printRef,0);
     assert.equal(m.rev,rev);
     const compact=mode==="refs"&&rev>0;
     message={type:"studio",...(compact?{photoBase:rev}:{}),data:{...m.data,rev:++rev,library:[compact?{printRef:0}:photo]}};
   }
   const wire=JSON.stringify(message),n=Buffer.byteLength(wire);
   if(m.op==="studioSave")bytes+=n;
   const now=performance.now();
   next=Math.max(next,now)+n*8/limit;
   queue.push({wire,at:next});
   if(queue.length===1)drain();
 });
});
try{
 browser=await chromium.launch({channel:"msedge",args:["--mute-audio","--disable-background-timer-throttling","--disable-renderer-backgrounding"]});
 const [a,b]=await Promise.all([browser.newPage(),browser.newPage()]);
 for(const [page,path] of [[b,"receive"],[a,"send"]]){
   await page.goto(origin);
   await page.evaluate(path=>new Promise(resolve=>{
     window.link=new WebSocket(location.origin.replace("http","ws")+"/"+path);
     link.onopen=()=>resolve(true);
   }),path);
 }
 const home=read("src/homeAudio.ts");
 const code=home.slice(home.indexOf("const baseDelay"),home.indexOf("// Hold only packets"))+read("src/printRefs.ts")+read("src/photoLink.ts");
 for(const p of [a,b])await p.addScriptTag({content:stripTypeScriptTypes(code.replaceAll("export ",""))});
 await a.addScriptTag({path:"preview/print-view.js"});
 await a.evaluate(async()=>{
   const canvas=document.querySelector("canvas"),ctx=canvas.getContext("2d");
   const image=ctx.createImageData(720,480);
   let seed=5;
   for(let i=0;i<image.data.length;i+=4){
     seed=(Math.imul(seed,1664525)+1013904223)>>>0;
     const c=seed>>>24;
     image.data.set([c,170,c>>1,255],i);
   }
   ctx.putImageData(image,0,0);
   window.printed={...printImages(canvas),title:"Photo",trick:"jump"};
   window.packets=[];
   const repair=new VoiceRepair();
   const enc=new AudioEncoder({output:c=>{
     const data=new Uint8Array(12+c.byteLength),h=new DataView(data.buffer);
     data[0]=128;data[1]=111;h.setUint16(2,packets.length);h.setUint32(4,960*packets.length);h.setUint32(8,123);
     c.copyTo(data.subarray(12));
     const packet=btoa(String.fromCharCode(...data));
     packets.push({op:"rtp",scope:"room",room:"a",data:packet,repair:repair.take(packet)});
   },error:e=>{throw e}});
   enc.configure({codec:"opus",sampleRate:48000,numberOfChannels:1,bitrate:24000});
   for(let i=0;i<1600;i++){
     const data=Float32Array.from({length:960},(_,j)=>.15*Math.sin((i*960+j)*.035));
     const frame=new AudioData({format:"f32",sampleRate:48000,numberOfFrames:960,numberOfChannels:1,timestamp:i*20000,data});
     enc.encode(frame);frame.close();
   }
   await enc.flush();enc.close();
 });
 await b.evaluate(()=>{
   window.reset=(enabled)=>{
     const transport=new PhotoLink(packet=>link.send(JSON.stringify(packet)));
     transport.receive({type:"welcome",photoChunks:enabled});
     window.stats={frames:0,maxGap:0,stall:0};
     document.querySelector("img").removeAttribute("src");
     let cached=null,last=0;
     const player=new VoicePlayout();
     const dec=new AudioDecoder({output:frame=>{
       const now=performance.now();
       if(last)stats.maxGap=Math.max(stats.maxGap,now-last);
       last=now;
       if(player.next)stats.stall+=Math.max(0,now-player.next*1000);
       player.schedule(now/1000,.02);
       stats.frames++;frame.close();
     },error:e=>{throw e}});
     dec.configure({codec:"opus",sampleRate:48000,numberOfChannels:1});
     link.onmessage=async e=>{
       const m=transport.receive(JSON.parse(e.data));
       if(!m)return;
       if(m.op==="end"){await dec.flush();dec.close();stats.done=true;return}
       if(m.op==="rtp"||m.type==="rtp"){
         const p=unpack(m.data);
         dec.decode(new EncodedAudioChunk({type:"key",timestamp:p.seq*20000,data:p.data}));
       }else{
         if(m.photoBase!==undefined&&!restorePrints(m,cached))throw Error("broken reference");
         cached=m.data;
         const img=document.querySelector("img");
         if(img.src!==cached.library[0].printView)img.src=cached.library[0].printView;
         img.style.marginLeft=Object.values(cached.byRoom)[0].objects[0].x+"px";
         stats.rev=cached.rev;
       }
     };
   };
 });
 for(const [test,speed] of rust?[["chunks",1000],["chunks",256]]:slow?[["first",1000],["chunks",1000],["first",256],["chunks",256]]:["voice","first","legacy","refs","fast"].map(t=>[t,t==="fast"?5000:1000])){
   const room=rust?await openPair():"a";
   mode=test;limit=speed;
   sheet="";ackBytes=elapsed=0;
   const frames=rust?(limit===256?1500:600):slow?(limit===256?1100:480):170;
   bytes=up=rev=next=moves=0;
   await b.evaluate(enabled=>reset(enabled),test==="chunks");
   await a.evaluate(async ([test,frames,room,rust])=>{
     const transport=new PhotoLink(packet=>link.send(JSON.stringify(packet)));
     transport.receive({type:"welcome",photoChunks:test==="chunks"});
     link.onmessage=e=>transport.receive(JSON.parse(e.data));
     const send=m=>transport.send(m);
     let rev=0;
     const save=()=>send({op:"studioSave",rev,data:{title:"Village",library:[rev?{printRef:0}:printed],byRoom:{[room]:{sky:0,left:1,right:6,objects:[{id:112,x:50,y:45},{id:8,x:35+rev++*3,y:70}]}}}});
     if(test==="legacy"||test==="refs")save();
     await new Promise(r=>setTimeout(r,1500));
     const start=performance.now();
     for(let i=0;i<frames;i++){
       await new Promise(r=>setTimeout(r,Math.max(0,start+i*20-performance.now())));
       send({...packets[i],room});
       if(["first","fast","chunks"].includes(test)&&i===35)save();
       if(rust&&i>=frames-100&&i%20===0)save();
       if((test==="legacy"||test==="refs")&&i>=35&&i<135&&i%20===15)save();
     }
     send({op:"end"});
   },[test,frames,room,rust]);
   await b.waitForFunction(()=>stats.done,null,{timeout:16000});
   const result=await b.evaluate(async()=>{
     if(stats.rev)await document.querySelector("img").decode();
     return stats;
   });
   console.log(JSON.stringify({test,limit,up,bytes,moves,ackBytes,elapsed,...result}));
   if(rust){rev=6;hub.stdin.end();assert(moves>0&&moves<10000)}
   assert.equal(result.frames,frames);assert.equal(result.rev||0,rev);
   if(slow)assert(elapsed>0);
 }
} finally {
  hub?.stdin.end();
  try {
    await browser?.close();
  } finally {
    relay.close();
    await new Promise(resolve => http.close(resolve));
  }
}
