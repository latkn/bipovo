// Local, disposable football demo. Run from repository root after building photo_pair.
import {chromium} from "@playwright/test";
import {createRequire} from "node:module";
import {spawn} from "node:child_process";
import {createServer} from "node:http";
import {createInterface} from "node:readline";
import {readFileSync,existsSync} from "node:fs";
import {once} from "node:events";
import {setTimeout as delay} from "node:timers/promises";
import assert from "node:assert/strict";
const {wsServer}=createRequire(import.meta.url)("../../node_modules/playwright-core/lib/utilsBundle.js");
const show=process.argv.includes("--show");
const clients=[new Set(),new Set()],pages=[],browsers=[];
const hub=spawn("server/target/debug/examples/photo_pair",["--football"],{windowsHide:true,stdio:["pipe","pipe","inherit"]});
const lines=createInterface({input:hub.stdout});
let initial,origin,heartbeat;
const send=(i,m)=>hub.stdin.write(JSON.stringify([i,m])+"\n");
function boot(i){
  const sock=new WebSocket(location.origin.replace("http","ws")+"/"+i);
  let state;
  addEventListener("efir-studio",({detail:{op,value}})=>{
    if(op==="kick"&&sock.readyState===1)sock.send(JSON.stringify(value));
  });
  sock.onmessage=e=>{
    const packet=JSON.parse(e.data);
    if(packet.rooms){
      const [a,b]=packet.rooms;
      const rooms={[a]:"Общая",[b]:"Кухня"};
      const peers=packet.rooms.map((room,j)=>({room,id:String(j+1),name:["Саша","Аня"][j],presence:"online",radio:true}));
      state={rooms,peers,id:String(i+1),title:"Бипово",icons:{},speaking:[],voice:true,scene:{
        rev:1,byRoom:Object.fromEntries([a,b].map((r,j)=>[r,{objects:[{id:j?108:3,x:18,y:55},{id:j?5:104,x:85,y:47}],ballSpot:{x:47,y:52}}]))
      },engine:{cfg:{idle:30,idle_reset:120,every:[600,1500,7200],duration:[30,300,1200],enabled:[false,true,false],mode:"studio"},day:{done:0,active:0},used:[0,0,0],current:null,left:1500}};
      document.title="Бипово · "+rooms[packet.rooms[i]];
    }
    state.ball=packet.ball;
    efirUpdate(state);
  };
  sock.onclose=()=>document.title="Бипово · Соединение закрыто";
}
const http=createServer((req,res)=>{
  res.setHeader("Permissions-Policy","microphone=(), camera=()");
  const path=req.url.slice(1);
  if(path==="0"||path==="1"){
    res.setHeader("Content-Type","text/html; charset=utf-8");
    return res.end(readFileSync("public/studio/index.html","utf8").replace("<html ", '<html data-studio="office" ').replace("</body>",()=>'<script src="cabin-pixi.js"></script><script>('+boot+")("+path+")</script></body>"));
  }
  if(!/^[a-z0-9.-]+\.(js|css|woff2|png|svg|mp3)$/i.test(path)||!existsSync("public/studio/"+path)){
    res.writeHead(404);res.end();return;
  }
  res.setHeader("Content-Type",({"js":"text/javascript","css":"text/css","png":"image/png","svg":"image/svg+xml","woff2":"font/woff2","mp3":"audio/mpeg"})[path.split(".").at(-1)]);
  res.end(readFileSync("public/studio/"+path));
});
const ws=new wsServer({server:http,perMessageDeflate:false,maxPayload:1024});
ws.on("connection",(socket,req)=>{
  if(req.headers.origin!==origin||!/^\/[01]$/.test(req.url))return socket.close();
  const i=+req.url.slice(1);
  clients[i].add(socket);
  socket.on("close",()=>clients[i].delete(socket));
  socket.on("error",()=>socket.close());
  socket.send(JSON.stringify(initial));
  socket.on("message",raw=>{
    try{
      const {rev,target,shot}=JSON.parse(raw);
      if(initial.rooms.includes(target)&&typeof rev==="string")send(i,{op:"kick",rev,target,shot});
    }catch{socket.close()}
  });
});
try{
  const signal=AbortSignal.timeout(12000);
  initial=JSON.parse((await once(lines,"line",{signal}))[0]);
  assert(initial.ball?.rev);
  heartbeat=setInterval(()=>{for(const i of [0,1])send(i,{op:"ping"})},12000);
  lines.on("line",line=>{
    const [i,packet]=JSON.parse(line);
    if(packet.type!=="ball")return;
    initial.ball=packet.ball;
    for(const c of clients[i])if(c.readyState===1)c.send(JSON.stringify(packet));
  });
  await new Promise(resolve=>http.listen(0,"127.0.0.1",resolve));
  origin="http://127.0.0.1:"+http.address().port;
  console.log({cwd:process.cwd(),started:new Date().toISOString(),pid:process.pid,hub:hub.pid,origin});
  let screen;
  for(let i=0;i<2;i++){
    const browser=await chromium.launch({channel:"msedge",headless:!show,args:["--autoplay-policy=no-user-gesture-required",...show?[]:["--mute-audio"]]});
    browsers.push(browser);
    const p=await browser.newPage({viewport:show?null:{width:880,height:760}});
    pages.push(p);
    if(show){
      screen??=await p.evaluate(()=>[window.screen.availWidth,window.screen.availHeight]);
      const session=await p.context().newCDPSession(p);
      const {windowId}=await session.send("Browser.getWindowForTarget");
      const width=Math.floor(screen[0]/2);
      await session.send("Browser.setWindowBounds",{windowId,bounds:{left:i*width,top:0,width,height:screen[1]}});
    }
    p.setDefaultTimeout(9500);
    p.on("pageerror",err=>console.error(err.message.slice(0,125)));
    if(!show)await p.addInitScript(()=>{
      window.hits=[];
      const play=HTMLMediaElement.prototype.play;
      HTMLMediaElement.prototype.play=function(){
        const promise=play.call(this);
        if(this instanceof HTMLAudioElement)promise.then(()=>hits.push([this.duration,this.volume,this.playbackRate]));
        return promise;
      };
    });
    await p.goto(origin+"/"+i);
    await p.waitForSelector(".studio .web-layer");
    console.log("loaded",i,await p.title());
  }
  const ball=p=>p.locator(".deskTray .football");
  await ball(pages[0]).waitFor();
  if(show){
    console.log("READY");
    await Promise.race([Promise.all(pages.map(p=>once(p,"close"))),once(hub,"exit")]);
  }else{
    for(const i of [0,1]){
      const p=pages[i],q=pages[1-i];
      const b=await ball(p).boundingBox(),x=b.x+b.width/2,y=b.y+b.height/2;
      await p.mouse.move(x,y);await p.mouse.down();
      await p.mouse.move(x+(i?108:-105),y+66,{steps:6});
      console.log(await p.locator(".kickAim b").innerText());
      await p.mouse.up();
      await q.waitForSelector("body > .football");
      assert.equal(await ball(p).count(),0);
      await ball(q).waitFor();
      await delay(350);
      assert.equal(await ball(q).count(),1);
      console.log("Audio",i,await p.evaluate(()=>hits));
      assert(await p.evaluate(()=>hits.some(([d,v,r])=>d>0.3&&d<0.45&&v>.06&&v<=.071&&r<1.1)));
      assert(await q.evaluate(()=>hits.some(([d,v,r])=>d>0.3&&d<0.45&&v>0&&v<=.031&&r>1.1)));
    }
    console.log("PASS");
  }
}finally{
  clearInterval(heartbeat);
  for(const b of browsers)await b.close();
  for(const s of ws.clients)s.terminate();
  ws.close();http.close();http.closeAllConnections();
  hub.stdin.end();
  if(hub.exitCode===null)await Promise.race([once(hub,"exit"),delay(1500)]);
  if(hub.exitCode===null)hub.kill();
}
