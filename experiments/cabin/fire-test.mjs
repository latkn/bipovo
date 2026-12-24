import {chromium} from "@playwright/test";
import assert from "node:assert/strict";
import {pathToFileURL} from "node:url";
const browser=await chromium.launch({channel:"msedge",args:["--mute-audio"]});
try{
 const p=await browser.newPage({viewport:{width:1080,height:780}});
 const errors=[];
 p.on("pageerror",e=>errors.push(e.message));
 p.setDefaultTimeout(7500);
 await p.goto(pathToFileURL("release/preview/Bipovo-Desk.html").href);
 await p.click(".playToggle");
 await p.evaluate(()=>{
   Object.assign(me,{mode:"open",mute:false,away:false});
   window.hits=[];window.rates=[];
   const land=window.playLanding, start=AudioBufferSourceNode.prototype.start;
   window.playLanding=(f,...args)=>{
     if(f.id===3)hits.push([f.fire.size,f.launch??null]);
     return land(f,...args);
   };
   AudioBufferSourceNode.prototype.start=function(...args){
     if(this.buffer?.duration>1.25&&this.buffer.duration<1.4)rates.push(this.playbackRate.value);
     return start.apply(this,args);
   };
   const here=team.filter(p=>p.room===me.room);
   const fly=installThrows(airIcons,p=>document.querySelectorAll("#desks .seat")[here.indexOf(p)]);
   const others=here.filter(p=>p!==me&&!p.away&&!p.offline);
   window.vote=i=>fly(me,3,others[i]);
 });
 for(const i of [0,0,1,1]){
   const n=await p.evaluate(i=>{vote(i);return hits.length},i);
   await p.waitForFunction(n=>hits.length>n,n);
 }
 const [hits,rates]=await p.evaluate(()=>[window.hits,window.rates]);
 console.log(hits,rates);
 assert.deepEqual(hits.map(h=>h[0]),[1,1,2,2]);
 assert(!hits[1][1]&&hits[2][1]&&hits[2][1]===hits[3][1]);
 assert(rates.some(x=>x>=1)&&rates.filter(x=>x<1).length===1);
 assert.deepEqual(errors,[]);
}finally{await browser.close()}
