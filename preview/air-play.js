const personalReactions=[1,33,3,15,2,0,4,34,6,10,16,17,18,19,20];
function reactionPlay(fly, seat) {
 const records=new Map(), cooldown=new Map(), crowns=new Map();
 const peopleHere=()=>team.filter(p=>p.room===me.room&&!p.offline&&!p.away);
 const buttons=ids=>ids.map(id=>'<button class="airChoice" data-emote="'+id+'" aria-label="'+airIcons[id].label+'">'+airIcons[id].svg+'</button>').join("");
 const mine=personalReactions, gifts=[33,21,3,30,7,31,32,5,12,22,23,24,25,26,27,28,29];
 let muted=localStorage.getItem("air.play.safe")==="1";
 const reduced=matchMedia("(prefers-reduced-motion: reduce)").matches;
 function attach(p,html,ms,cls=""){
   const node=document.createElement("span");
   node.className="playCharm "+cls;node.innerHTML=html;
   const base=seat(p);
   base?.append(node);
   const screen=base?.querySelector("svg.machine")?.getScreenCTM();
   if(screen){
     const box=base.getBoundingClientRect(), k=box.width/base.offsetWidth;
     const y=23;
     node.style.left=((screen.e+62*screen.a-box.left)/k)+"px";
     node.style.top=((screen.f+y*screen.d-box.top)/k)+"px";

   }
   setTimeout(()=>node.remove(),ms);
   return node;
 }

 function chain(key,n,actor,fn){
   const now=performance.now(), recent=(records.get(key)||[]).filter(a=>now-a.time<3500);
   recent.push({time:now,actor});records.set(key,recent);
   if((actor?new Set(recent.map(x=>x.actor)).size:recent.length)<n||now<(cooldown.get(key)||0))return;
   cooldown.set(key,now+4000);records.delete(key);fn();
 }
 function rain(p,colors,n){
   if(reduced)return;
   for(let i=0;i<n;i++){
     const bit=attach(p,"",2300,"playBit");
     bit.style.background=colors[i%colors.length];
     bit.animate([{transform:"translate(0,0)"},{transform:"translate("+((Math.random()-.5)*140)+"px,-65px) rotate(140deg)",offset:.35},{transform:"translate("+((Math.random()-.5)*190)+"px,120px) rotate(400deg)",opacity:0}],{duration:900+Math.random()*800,delay:Math.random()*300,fill:"both"});
   }
 }
 // Keep interactive props above the full-screen face canvas, even when seats redraw.
 const foreground=new Set();
 function positionProps(now){
   const screens=new Map();
   for(const prop of foreground){
     const {node,p,room,x,y,width,until,draw}=prop;
     if(!screens.has(p))screens.set(p,seat(p)?.querySelector("svg.machine")?.getScreenCTM());
     const m=screens.get(p);
     if(!node.isConnected||!m||room!==me.room||now>=until||!$("town").hidden){
       node.remove();foreground.delete(prop);continue;
     }
     const scale=Math.hypot(m.a,m.b);
     node.style.left=(m.e+m.a*x+m.c*y)+"px";
     node.style.top=(m.f+m.b*x+m.d*y)+"px";
     node.style.width=width*scale+"px";
     node.style.rotate=Math.atan2(m.b,m.a)+"rad";
     draw?.(now);
   }
   if(foreground.size)requestAnimationFrame(positionProps);
 }
 function overlay(node,p,x,y,width,ms,draw){
   document.body.append(node);
   if(!foreground.size)requestAnimationFrame(positionProps);
   foreground.add({node,p,room:me.room,x,y,width,until:performance.now()+ms,draw});
 }
 const shieldArt='<svg viewBox="0 0 40 36" shape-rendering="crispEdges" aria-hidden="true">'+
   '<path fill="#291c32" d="M16 0h8v2h9v2h6v15h-2v5h-3v3h-4v3h-4v3h-4v2h-4v-2h-4v-3h-4v-3H6v-3H3v-5H1V4h6V2h9z"/>'+
   '<path fill="#75809c" d="M16 2h8v2h9v2h4v13h-2v4h-3v3h-4v3h-4v2h-8v-2h-4v-3H8v-3H5v-4H3V6h4V4h9z"/>'+
   '<path fill="#d2f3ff" d="M16 2h8v2h9v2h4v2h-6V6h-8V4h-6v2H9v2H5v11H3V6h4V4h9zM6 20h2v3H6zm24 3h3v2h-3z"/>'+
   '<path fill="#50283a" d="M17 5h6v2h7v2h4v10h-2v3h-4v3h-4v3h-8v-3h-4v-3H8v-3H6V9h4V7h7z"/>'+
   '<path fill="#ba5937" d="M7 10h5v10H9v-2H7zm6-2h6v16h-6zm8 0h6v16h-6zm7 2h5v8h-2v2h-3z"/>'+
   '<path fill="#f4964e" d="M7 10h5v3H7zm6-2h2v13h-2zm8 0h6v3h-6zm7 2h2v9h-2z"/>'+
   '<path fill="#38203a" d="M17 9h6v3h6v5h-3v7h-5v-4h-2v4h-5v-7h-3v-5h6z"/>'+
   '<path fill="#ffbd37" d="M19 10h2v3h2v1h5v2h-3v2h-1v4h-2v-3h-4v3h-2v-4h-1v-2h-3v-2h5v-1h2z"/>'+
   '<path fill="#fff5a2" d="M19 11h2v4h-2zm-6 3h5v2h-5zM4 9h2v2H4zm30 0h2v2h-2zM19 28h2v2h-2z"/></svg>';
 function deflect(node,id,from){
   const source=seat(from)?.querySelector(".machine")?.getBoundingClientRect();
   if(!source||reduced)return;
   const box=node.getBoundingClientRect();
   const dx=source.left+source.width/2-box.left-box.width/2;
   const dy=source.top+source.height/2-box.top-box.height/2;
   const side=Math.sign(dx)||1;
   const shot=document.createElement("span");
   shot.className="blockedProp";shot.innerHTML=airIcons[id].svg;
   node.append(shot);
   const flight=shot.animate([
     {transform:"translate("+dx+"px,"+dy+"px) rotate(170deg)"},
     {transform:"translate("+dx*.5+"px,-76px) rotate(75deg)",offset:.28},
     {transform:"translate(0,0) scale(1.25,.78)",offset:.56},
     {transform:"translate("+side*53+"px,-46px) rotate(120deg)",offset:.77,opacity:1},
     {transform:"translate("+side*90+"px,34px) rotate(260deg)",opacity:0}
   ],{duration:860,fill:"both"});
   flight.onfinish=()=>shot.remove();
   node.firstChild.animate([{transform:"none"},{transform:"translateX("+(-side*6)+"px) rotate("+(-side*13)+"deg) scale(.91)"},{transform:"rotate("+side*6+"deg)"},{transform:"none"}],{delay:465,duration:320});
 }
 const shields=new Map();
 function openShield(p){
   const node=document.createElement("span");
   node.className="playShield";
   node.innerHTML=shieldArt;
   shields.set(p,node);
   overlay(node,p,62,65,56,4400);
 }
 function freeze(p,effects){
   const ice=document.createElement("canvas");
   ice.className="playFrost";
   ice.width=96;ice.height=84;
   const c=ice.getContext("2d");
   function block(x,y,w,h,color){c.fillStyle=color;c.fillRect(x,y,w,h)}
   const snow="#efffff", blue="#86deff";
   // Frost the casing and keyboard, leaving the eyes visible through the ice.
   block(7,6,82,60,"#68caff88");
   block(17,14,62,36,"#85dcff66");
   block(7,68,82,9,"#a3edffbb");
   for(const [x,y,width] of [[5,4,86],[16,14,64],[6,64,84],[7,74,82]]){
     for(let i=0;i<width;i+=4){
       const h=2+Math.floor(Math.random()*4);
       block(x+i,y,4,h+2,blue);
       block(x+i,y,4,h,snow);
       if(Math.random()<.32)block(x+i+1,y+h,2,2+Math.floor(Math.random()*7),snow);
     }
   }
   for(let i=0;i<90;i++){
     const x=17+Math.floor(Math.random()*59),y=14+Math.floor(Math.random()*33);
     if(x<27||x>68||y<21||y>41)block(x,y,3,3,i%2?snow:blue);
   }
   for(const [x,y] of [[12,28],[71,38],[42,22],[27,44],[83,12],[53,57]]){
     block(x-5,y,11,1,snow);block(x,y-5,1,11,snow);
     for(const d of [-3,-2,2,3]){block(x+d,y+d,2,2,snow);block(x-d,y+d,2,2,snow)}
   }
   const start=performance.now()+1050;
   const hits=effects.filter(a=>a.to===p&&a.id===24&&a.sounded);
   let sweeping=false;
   overlay(ice,p,62,50,96,3050,now=>{
     if(now<start)return;
     if(!sweeping){sweeping=true;wipe(p,effects,start)}
     const angle=wipeAngle(Math.min(560,now-start));
     c.save();
     c.translate(17,14);
     clipWiperGlass(c,angle,true);
     c.clearRect(0,0,62,36);
     c.restore();
     for(const hit of hits){
       if(now-start>=560 || angle>=Math.atan2(hit.y-22,Math.min(hit.x-31,93-hit.x))){
         hit.snow?.remove();hit.life=0;
       }
     }
   });
 }
 function wipe(p,effects,start=performance.now()+345){
   const node=document.createElement("span");
   node.className="playWipe";
   const blade='<g><path fill="#211b32" d="M0 -1h12v-2h18v5H12V1H0z"/><path fill="#c6ecff" d="M12 -2h17v1H12z"/><path fill="#7894ac" d="M1 0h19v1H1z"/><path fill="#211b32" d="M-3 -3h6v6h-6z"/><path fill="#ffb750" d="M-2 -2h4v4h-4z"/></g>';
   node.innerHTML='<svg viewBox="0 0 62 36" shape-rendering="crispEdges">'+blade+'<g transform="translate(62 0) scale(-1 1)">'+blade+'</g></svg>';
   const arms=node.querySelectorAll("g:has(> path)");
   for(const old of effects)if(old.to===p&&old.id===5&&old.sounded)old.wipeStart=start;
   overlay(node,p,62,40,62,2650,now=>{
     const angle=wipeAngle(now-start);
     const rotation="rotate("+(angle*180/Math.PI)+")";
     for(const arm of arms)arm.setAttribute("transform",rotation);
   });
 }
 function landed(f,from,effects){
   const el=seat(f.to);
   if(!el)return;
   if(f.personal){
     const pc=el.querySelector("svg.machine");
     pc?.getAnimations().filter(a=>a.id==="cabin-emote"||a.id==="cabin-laugh").forEach(a=>a.cancel());
     const pose={
       34:[1530,-9,0,-6],0:[460,0,5,0],33:[530,-6,-2,0],15:[370,0,3,-2,4],
       4:[980,-8,-2,-7],6:[780,0,-12,0],2:[900,6,-5,2],
       16:[1260,0,4,0],17:[170,-3,0,3,6],18:[1650,-5,-5,3],
       10:[680,0,-9,0],19:[1850,6,4,6],20:[560,5,3,2,3]
     }[f.id];
     if(pc&&pose&&!f.still){
       const [duration,tilt,dy,dx,iterations=1]=pose;
       pc.animate([0,1,.65,0].map(v=>({transform:"translate("+dx*v+"px,"+dy*v+"px) rotate("+tilt*v+"deg)"})),
         {id:"cabin-emote",duration,iterations,easing:"ease-in-out"});
     }
   }
   if(f.id===1&&!f.still){
     const pc=el.querySelector("svg.machine");
     if(pc){
       pc.getAnimations().find(a=>a.id==="cabin-laugh")?.cancel();
       const hop=f.chorus?8:4;
       pc.animate([0,-1,0,-.7,0].map((v,i)=>({
         transform:"translateY("+Math.round(hop*v)+"px) rotate("+(i===1?-1:i===3?1:0)+"deg)"
       })),{id:"cabin-laugh",duration:704,iterations:2,easing:"ease-in-out"});
     }
   }
   if(f.id===32)wearCrown(f.to);
   const key=f.room+"-"+team.indexOf(f.to);
   if(f.id===24)chain("snow"+key,3,null,()=>freeze(f.to,effects));
   if(f.id===5)chain("wipe"+key,3,null,()=>wipe(f.to,effects));
   if(f.id===5||f.id===12||f.id>=22&&f.id<=29)
     chain("shield"+key,4,null,()=>{for(const hit of effects)if(hit.to===f.to&&hit.sounded&&[5,12,22,23,24,25,26,27,28,29].includes(hit.id)){hit.life=0;hit.snow?.remove()}openShield(f.to)});
   if(f.id===25&&!reduced){
     const machine=el.querySelector(".machine"),d=f.sign;
     machine?.animate(["none","translateX("+d*11+"px) rotate("+d*17+"deg) scale(1.09,.86)","rotate("+(-d*9)+"deg)","rotate("+d*4+"deg)","none"].map(transform=>({transform})),{duration:480,easing:"ease-out"});
   }
   if(!window.returnSnow&&f.to===me&&from!==me)miniSender(from.name,airIcons[f.id].svg);
   if(f.id===21){
     window.playVillageCue?.("wave");
     el.querySelector(".flyingHello")?.remove();
     const wave=document.createElement("span");
     wave.className="flyingHello";
     wave.setAttribute("role","status");
     wave.setAttribute('aria-label',from.name+' машет тебе');
     el.append(wave);setTimeout(()=>wave.remove(),2450);
     return;
   }
   if(f.id!==24||f.to!==me)return;
   const snow=document.createElement("button");
   f.snow=snow;
   snow.className="caughtSnow";snow.innerHTML=airIcons[24].svg;
   snow.setAttribute("aria-label","Бросить снежок обратно · "+from.name);
   overlay(snow,f.to,f.x,f.y,36,3700);
   snow.onclick=e=>{
     e.stopPropagation();
     if(!seat(from)||me.room!==f.room)return;

     const r=snow.getBoundingClientRect();
     snow.remove();f.life=0;
     if(window.returnSnow)return window.returnSnow(from.id);
     fly(from,24,me,true,{x:r.left+r.width/2,y:r.top+r.height/2});
   };
 }
 window.playLanding=landed;
 function send(p,id,from=me,audible=true){
   if(!seat(p)||p.room!==me.room||from.room!==me.room)return;
   const self=mine.includes(id), joke=id===5||id===12||id>=22&&id<=29;
   if(p===me&&joke&&muted)return;
   if(joke&&shields.get(p)?.isConnected)return deflect(shields.get(p),id,from);
   fly(p,id,from,audible);
   const house=me.room;
   if(id===1)chain("laugh"+house,3,p.id??p,()=>{
     const audience=peopleHere();
     const delay=Math.min(180,1200/audience.length);
     audience.forEach((a,i)=>setTimeout(()=>{
       if(me.room!==house)return;
       const current=peopleHere().find(b=>(b.id??b)===(a.id??a));
       if(!current)return;
       const laugh=fly(current,1,current,audible);
       if(laugh)laugh.chorus=true;
     },650+delay*i));
   });
   if(id===15&&peopleHere().length>1)chain("clap"+house,peopleHere().length,p,()=>peopleHere().forEach(a=>rain(a,["#fdcb58","#ff8e9e","#92ffe4","#a7abff"],18)));
   setTimeout(()=>{
     if(house!==me.room||!seat(p))return;
     const machine=seat(p).querySelector(".machine");
     if(!reduced&&machine){
       const moves={28:["translateX(-14px) rotate(-23deg)","rotate(9deg)"]};
       if(moves[id])machine.animate({transform:["none",...moves[id],"none"]},{duration:410,iterations:3});
     }


   },self?0:510);
 }
 let gold;
 const crownObserver=new MutationObserver(()=>{for(const entry of crowns.values())fitCrown(entry)});
 function fitCrown(entry){
   const machine=seat(entry.p)?.querySelector("svg.machine");
   if(!machine||entry.room!==me.room||entry.node.parentNode===machine)return;
   machine.append(entry.node);
 }
 function wearCrown(p){
   const key=p.id??p, old=crowns.get(key);
   if(old){clearTimeout(old.timer);old.node.remove()}
   if(!gold){
     const c=document.createElement("canvas");
     c.width=216;c.height=144;
     const ctx=c.getContext("2d");
     ctx.imageSmoothingEnabled=false;
     ctx.drawImage(goldCrownSprite(),0,0,c.width,c.height);
     gold=c.toDataURL();
   }
   const node=document.createElementNS("http://www.w3.org/2000/svg","image");
   for(const [k,v] of Object.entries({x:26,y:-36,width:72,height:48,href:gold,class:"playCrown"}))node.setAttribute(k,v);
   const entry={p,room:me.room,node};
   if(!crowns.size)crownObserver.observe(seat(p).closest("#desks,#mini")||seat(p),{childList:true,subtree:true});
   crowns.set(key,entry);
   fitCrown(entry);
   if(!reduced)node.animate([
     {transform:"translateY(0)"},{transform:"translateY(-7px)",offset:.27},
     {transform:"translateY(0)",offset:.58},{transform:"translateY(-2px)",offset:.78},{transform:"translateY(0)"}
   ],{duration:380,easing:"ease-out"});
   entry.timer=setTimeout(()=>{
     node.remove();crowns.delete(key);
     if(!crowns.size)crownObserver.disconnect();
   },12000);
 }

 let example=0;
 const dock=document.createElement("div");
 dock.className="playDock";
 dock.innerHTML='<button class="playToggle" aria-expanded="false">Цепные реакции ▴</button><div hidden></div>';
 const list=dock.lastChild;
 list.innerHTML=["Общий хохот","Аплодисменты","Три помидора","Снежок в меня","Деревянный щит","Мне машут","Снежная буря","Общий огонёк"].map((s,i)=>'<button>'+(i===4?shieldArt:airIcons[[1,15,5,24,29,21,24,3][i]].svg)+s+'</button>').join("")+'<label><input type="checkbox"> Принимать пакости</label>';
 list.querySelector("input").checked=!muted;
 list.onchange=e=>{muted=!e.target.checked;localStorage.setItem("air.play.safe",+muted)};
 dock.firstChild.onclick=()=>{list.hidden=!list.hidden;dock.firstChild.setAttribute("aria-expanded",!list.hidden)};
 list.querySelectorAll("button").forEach((b,i)=>b.onclick=()=>{
   const all=peopleHere(),others=all.filter(a=>a!==me);
   if(!others.length||i===0&&all.length<3){notice("Загляни в избу, где больше коллег");return}
   if(i>=2&&i!==5&&i!==7&&muted){notice("Пакости выключены");return}
   list.hidden=true;dock.firstChild.setAttribute("aria-expanded","false");
   // Each playground example starts with independent combo counters.
   records.clear();cooldown.clear();
   window.resetExample?.();
   for(const prop of foreground)prop.node.remove();
   const ids=[all.map(()=>1),all.map(()=>15),[5,5,5],[24],[22,25,26,29,5],[21],[24,24,24],others.slice(0,5).map(()=>3)][i];
   const run=++example;
   ids.forEach((id,j)=>setTimeout(()=>{if(run===example)send(i<2?all[j]:me,id,i===0?all[j]:others[j%others.length])},i===4&&j===4?2130:j*(i===7?720:320)));
 });
 document.body.append(dock);
 return {buttons,mine,gifts,send};
}
// Mirrored pivots at the top corners. Both effects use the same swept sector.
function clipWiperGlass(ctx,angle,cleared=false){
 ctx.beginPath();
 if(cleared)ctx.rect(0,0,62,36);
 for(const side of [0,1]){
   const edge=side*62;
   const y=Math.min(36,31*Math.tan(angle));
   const x=Math.min(31,36/Math.tan(angle));
   ctx.moveTo(edge,0);
   ctx.lineTo(edge+(side?-x:x),y);
   ctx.lineTo(edge+(side?-x:x),36);
   ctx.lineTo(edge,36);
   ctx.closePath();
 }
 ctx.clip("evenodd");
}
function wipeAngle(ms){
 const u=Math.max(0,Math.min(1,ms/2240));
 return (1-Math.cos(u*Math.PI*4))*Math.PI/4;
}
function playImpact(f,t,stamp,rect,ctx,sounds){
 const {id,x,y}=f,w=Math.sin(t/105),u=Math.min(1,t/900);
 const a=f.still?0:t,ink="#2a1930";
 const burst=(cx,cy)=>{
   if(a>310||f.still)return;
   for(let i=0;i<12;i++){
     const v=i*Math.PI/6, r=21+a*.076, l=1+6*(1-a/310);
     for(let j=0;j<l;j+=2)rect(cx+Math.cos(v)*(r+j),cy+Math.sin(v)*(r+j),3,3,i%2?"#fff6d2":"#ffba43");
   }
 };
 if(id===27){
   const pop=f.still?0:Math.exp(-a/185)*Math.sin(a/48);
   const cx=x,cy=y;
   burst(cx,cy);
   ctx.save();ctx.translate(cx,cy);ctx.scale(1+pop*.27,1-pop*.2);
   // The rubber seal stays put. Only the handle pivots at its socket.
   for(const [width,height,color] of [[34,10,ink],[30,16,ink],[24,22,ink],[30,8,"#8a2540"],[26,13,"#dd3542"],[20,18,"#ff6050"]])
     rect(-width/2,-height/2,width,height,color);
   rect(-12,-5,6,3,"#ffe4b2");rect(-9,-7,4,2,"#fff1c8");
   rect(-11,5,21,3,"#b32540");rect(-5,-5,10,11,ink);
   ctx.save();
   ctx.rotate(f.sign*(.83+(f.still?0:Math.sin(a/58)*.84*Math.exp(-a/870)+.08*Math.sin(a/150))));
   rect(-5,-41,10,41,ink);rect(-6,-42,12,8,ink);
   rect(-3,-39,6,37,"#c66d3a");rect(-3,-39,3,36,"#ffcc7b");rect(-4,-40,8,4,"#ffe39e");
   rect(-4,-7,8,6,"#b3293b");rect(-3,-6,5,2,"#ff7564");
   ctx.restore();ctx.restore();return true;
 }
 if(id===25){
   burst(62,39);
   ctx.save();ctx.translate(62,39);ctx.rotate(f.sign*.33);ctx.scale(f.sign,1);
   ctx.globalAlpha*=.59;
   slipperTread((x,y,w,h)=>rect(x,y,w,h,"#e6af77"));
   ctx.restore();
   const fall=Math.min(1,Math.max(0,(a-215)/555));
   if(fall<1){
     ctx.save();ctx.globalAlpha*=1-fall**3;
     ctx.translate(62+f.sign*29*fall,39-14*Math.sin(Math.PI*fall)+78*fall*fall);
     ctx.rotate(f.sign*(.33+fall*2.7));
     const hit=Math.sin(Math.PI*Math.min(1,a/186));
     ctx.scale(1+.22*hit,1+.32*hit);
     drawSlipper(ctx,f.sign,Math.min(1,fall*1.65));
     ctx.restore();
   }
   return true;
 }
 if(id===31){
   const settle=f.still?1:Math.min(1,a/340);
   const sway=f.still?0:Math.sin(a/132)*Math.exp(-a/1050)*.33;
   const cx=62+Math.sin(sway)*26,cy=43+40*settle+(f.still?0:Math.sin(a/70)*5*Math.exp(-a/510));
   for(const side of [-1,1]){
     const sx=62+side*30;
     for(const [size,color] of [[8,ink],[6,"#be253b"],[3,"#ff7963"]])for(let i=0;i<=26;i++){
       const q=i/26,px=sx+(cx-sx)*q,py=56+(cy-56)*q;
       rect(px-size/2,py-size/2,size,size,color);
     }
   }
   ctx.save();ctx.translate(cx,cy);ctx.rotate(sway);
   for(const [r,c] of [[16,ink],[14,"#d97322"],[13,"#ffec81"],[11,"#ef9b27"],[9,"#ffcf43"]]){
     rect(-r,-r+5,r*2,r*2-10,c);rect(-r+5,-r,r*2-10,r*2,c);rect(-r+2,-r+2,r*2-4,r*2-4,c);
   }
   rect(-2,-7,5,13,"#a85023");rect(-5,-5,4,3,"#a85023");rect(-5,5,11,3,"#a85023");
   rect(-2,-7,2,12,"#fff6b8");ctx.restore();
   const glint=2+Math.round(3*Math.abs(Math.sin(a/195)));
   rect(cx+9-glint,cy-11,glint*2,2,"#fff");rect(cx+8,cy-12-glint,2,glint*2,"#fff");
   return true;
 }
 if(id===15){
   // Wind up, snap shut, hold contact briefly, then recoil.
   const beat=Math.floor(t/370), ms=t%370;
   const open=ms<138?1-(ms/138)**3:ms<196?0:1-(1-Math.min(1,(ms-196)/150))**3;
   const hit=ms>=138&&ms<228;
   if(ms>=138&&ms<245&&f.clap!==beat){
     f.clap=beat;
     if(f.audible)sounds.hit(15);
   }
   const push=hit?Math.sin((ms-138)*Math.PI/90):0;
   // Hands approach from opposite sides, then overlap at the clap.
   for(const side of [-1,1]){
     ctx.save();
     ctx.translate(62+side*(10+21*open),84-7*(1-open)+2*push);
     ctx.scale(-side,1);
     ctx.rotate(.27+.33*open);
     const palm=side===1?"#ffca73":"#ee9853";
     const light=side===1?"#fff0bb":"#ffcf83";
     const shade=side===1?"#df7641":"#bf5039";
     rect(-12,-22,24,20,ink);rect(-9,-7,19,10,ink);
     const tips=[-29,-35,-38,-34];
     for(let i=0;i<4;i++){
       const x=-12+i*6, top=tips[i];
       rect(x,top+2,6,-top-20,ink);rect(x+1,top,4,3,ink);
       rect(x+1,top+2,4,-top-18,palm);
       rect(x+1,top+3,3,5,light);
     }
     rect(-10,-19,20,14,palm);rect(-7,-8,15,10,palm);
     rect(-10,-17,3,11,shade);rect(-7,-7,4,6,shade);
     rect(7,-15,9,10,ink);rect(12,-22,7,10,ink);
     rect(6,-14,8,7,palm);rect(14,-20,3,8,light);
     rect(11,-15,5,6,palm);rect(4,-11,2,6,shade);
     rect(-11,-1,23,11,ink);rect(-9,1,19,7,side===1?"#518cd6":"#42758e");
     rect(-9,1,19,2,"#baf4ff");rect(-6,4,3,3,"#fff5ce");
     ctx.restore();
   }
   if(hit){
     const y=33-Math.floor((ms-138)/24);
     rect(60,y-6,4,8,"#ffe170");
     for(const d of [-1,1]){
       for(let j=0;j<3;j++)rect(60+d*(9+2*j),y+3-j*2,4,4,"#fff6bd");
       rect(60+d*21,y+12,6,3,"#ffbd42");
     }
   }
   return true;
 }
 if([0,4,6,2,16,17,18,10,19,20].includes(id)){
   const rise=1-(1-Math.min(1,t/300))**3;
   const beat=Math.sin(t/145);
   const spark=(x,y,n,c)=>{
     rect(x-n,y-1,n*2,2,c);rect(x-1,y-n,2,n*2,c);
     rect(x-1,y-1,2,2,"#fffbea");
   };
   let angle=0, size=37, y=6;
   switch(id){
     case 0:
       size+=8*Math.sin(Math.PI*Math.min(1,t/390));
       if(t<450)spark(85,10-t/18,4,"#9fffd4");
       break;
     case 4:
       angle=-.23+.32*Math.sin(t/270);
       y-=5*Math.abs(beat);
       for(let i=0;i<3;i++)rect(76+i*5,19-i*4,3,3,"#ffe186");
       break;
     case 6: case 10:
       size+=4*beat;
       angle=id===6?Math.sin(t/250)*.32:0;
       for(let i=0;i<7;i++){
         const a=i*Math.PI*2/7+(id===6?t/820:0);
         spark(105+25*Math.cos(a),6+25*Math.sin(a),3+Math.sin(i+t/104)*2,"#ffd653");
       }
       break;
     case 2:
       size+=6*Math.max(0,Math.sin(t/95))**3;
       for(let i=0;i<3;i++){
         const v=(t/1250+i/3)%1;
         stamp(2,27+Math.sin(i*4+v*5)*8,50-66*v,13*Math.sin(Math.PI*v),v*.4);
       }
       break;
     case 16:{
       const tear=Math.min(1,Math.max(0,(t-380)/1140));
       const ty=39+13*tear;
       rect(76,ty-3,3,5,"#74dcff");
       rect(75,ty,5,4,"#74dcff");rect(76,ty,2,2,"#f4fcff");
       stamp(2,33+4*beat,24-32*Math.min(1,t/1800),14*rise);
       angle=.1*beat;size=43;
       break;
     }
     case 17:
       angle=.09*Math.sin(t/45);
       for(const x of [34,78])for(let j=0;j<5;j++){
         const v=(t/690+j*.2)%1;
         rect(x+Math.sin(v*8)*4,19-v*29,3+v*4,6,"#fff0d6");
       }
       break;
     case 18:
       y+=Math.sin(t/370)*6;angle=.18;
       for(let j=0;j<2;j++){
         const v=(t/1600+j*.5)%1, x=25-13*v, z=28-43*v;
         rect(x,z,9,2,"#ccbeff");rect(x,z+8,9,2,"#ccbeff");
         for(let k=1;k<4;k++)rect(x+8-k*2,z+2*k,3,2,"#ccbeff");
       }
       break;
     case 19:{
       // Blush, dip the head and bring both index fingers together.
       const tap=(1+Math.cos(t/128))*.5;
       for(const side of [-1,1]){
         ctx.save();
         ctx.translate(62+side*(1+7*tap+19*(1-rise)),65+8*(1-rise)+2*tap);
         ctx.scale(-side,1);
         rect(-23,-5,18,14,ink);rect(-16,-9,16,8,ink);
         rect(-21,-3,14,10,"#ed9551");rect(-15,-7,13,4,"#ffe5ac");
         rect(-19,-4,11,4,"#ffcc7b");rect(-17,1,9,2,"#ffcc7b");
         rect(-23,-4,4,12,"#72bde0");
         ctx.restore();
       }
       for(let i=0;i<3;i++){
         const v=(t-180-i*480)/1100;
         if(v<=0||v>=1)continue;
         const x=i%2?10:112,y=41-42*v;
         ctx.save();ctx.globalAlpha*=Math.sin(v*Math.PI);
         const pink="#ff799c";
         rect(x-6,y-3,5,5,pink);rect(x+1,y-3,5,5,pink);
         rect(x-4,y,8,5,pink);rect(x-2,y+5,4,2,pink);
         rect(x-5,y-2,2,2,"#fff1c1");ctx.restore();
       }
       return true;
     }
     case 20:{
       const progress=Math.min(.999,t/1550);
       rect(41,58,42,18,ink);rect(43,60,38,14,"#fff4cf");
       for(let i=0;i<3;i++)rect(46,62+i*4,24*Math.min(1,Math.max(0,progress*3-i)),2,"#697ab0");
       const tip=46+24*(progress*3%1),line=62+4*Math.min(2,Math.floor(progress*3));
       for(let j=0;j<7;j++)rect(tip+j*2,line-j*2,4,4,j===0?ink:"#ffb132");
       break;
     }
   }
   stamp(id,105,y+10*(1-rise),size*(.6+.4*rise),angle);
   return true;
 }
 if(id===34){
   const tilt=Math.min(1,t/290);
   stamp(34,103,7,30+12*tilt,-.17*tilt);
   stamp(4,21,6+3*w,23,w*.12);
   for(let j=0;j<3;j++){
     const v=(t/1100+j/3)%1;
     ctx.save();ctx.globalAlpha*=Math.sin(v*Math.PI);
     for(let k=-2;k<=2;k++)rect(52+32*v-Math.abs(k)*2,6+k*3,3,3,"#82e9fc");
     ctx.restore();
   }
   return true;
 }
 if(id===29){
   // Tip the pail first, then let a sheet of water break into drops.
   const tilt=Math.min(1,t/370), pour=Math.min(1,Math.max(0,(t-145)/250));
   const drain=Math.min(1,Math.max(0,(t-660)/340));
   if(t<1060){
     ctx.save();ctx.globalAlpha*=Math.min(1,(1060-t)/250);
     stamp(29,88,-27-8*drain,45,-tilt*2.15);
     ctx.restore();
   }
   const blue="#459ce6",ice="#bdf7ff";
   for(let j=0;j<3;j++){
     for(let y=Math.ceil(drain*13);y<pour*13;y++){
       const x=67-y*.65+j*4+Math.sin(y*.6+t/87);
       rect(x,y*3-18,5,4,j===1?ice:blue);
     }
   }
   const wet=t-360;
   if(wet>0){
     const splash=Math.min(1,wet/690);
     for(let j=0;j<14&&splash<1;j++){
       const d=j%2?1:-1;
       const x=62+d*(6+splash*(28+(j*13)%43));
       const y=13+splash*splash*91-splash*(93+(j*19)%72);
       rect(x,y,5,7,blue);rect(x+1,y,3,4,ice);
     }
     ctx.save();ctx.globalAlpha*=Math.min(.88,Math.max(0,(1820-wet)/560));
     const width=42*Math.min(1,wet/170);
     rect(62-width,10,2*width,6,blue);rect(62-width,10,2*width,2,ice);
     for(let j=0;j<9;j++){
       const x=24+j*9;
       const start=wet-16*Math.abs(4-j);
       if(start<0)continue;
       const len=Math.min(1,start/550)*(12+(j*23)%40);
       rect(x,16,5,len,"#63c4ff");rect(x,16,2,len*.8,ice);
       const drop=(start%740)/740;
       if(start>450)rect(x,16+len+drop*drop*36,4,6,ice);
     }
     ctx.restore();
   }
   return true;
 }
 if(id===23){
   const spread=1-(1-Math.min(1,a/208))**3;
   const cream="#fff4d9";
   ctx.save();ctx.beginPath();ctx.rect(31,22,62,36);ctx.clip();
   for(let j=0;j<9;j++){
     const px=34+6*j,py=26+Math.round(Math.cos(4*j)*3);
     const drip=Math.min(1,Math.max(0,(a-165-j*50)/1560));
     const h=Math.round((8+j%3*3)*spread+(j%4===0?17:5)*drip);
     rect(px,py,8,h,"#e87790");rect(px+1,py,6,h-2,cream);
     rect(px+2,py-2,4,4,"#ffccbc");rect(px+2,py+h-2,4,3,"#ffb3bb");
     if(j%2)rect(px+1,py+4,3,2,"#f0a04a");
   }
   ctx.restore();
   if(a<220){
     ctx.save();ctx.translate(62,39);ctx.scale(1+.5*spread,1-.94*spread);
     ctx.globalAlpha*=1-spread**3;drawBerryCake(ctx,a);ctx.restore();
   }
   for(let i=0;i<20;i++){
     const v=a/(540+(i%6)*112);
     if(v>=1)continue;
     const dx=(i%2?1:-1)*(19+v*(22+i%7*7));
     const dy=63*v*v-(15+i%5*11)*Math.sin(Math.PI*v);
     const size=Math.ceil((1-v)*(4+i%4));
     rect(62+dx,35+dy,size,size,[cream,"#ff90a7","#f8b25b"][i%3]);
   }
   const land=Math.min(1,a/630);
   const bounce=Math.abs(Math.sin(land*Math.PI*2))*(1-land)*40;
   const bx=62+f.sign*22*land,by=26-bounce;
   rect(bx-5,by-4,10,7,ink);rect(bx-4,by-5,8,7,"#ff4254");
   rect(bx-3,by-4,2,2,cream);rect(bx,by-7,5,3,"#8aca54");
   return true;
 }
 if(id===22){
   const color="#fff6d7";
   for(let i=-2;i<=2;i++)rect(x+i*7,y-9+Math.abs(i)*2,8,14+u*(11+7*Math.cos(i*4)),color);
   rect(x-9,y-7,19,15,"#ffbc32");
   return true;
 }
 if(id===21){
   // Continue the flight on the same canvas, above the monitor expression.
   const lift=1-Math.pow(1-Math.min(1,t/720),3);
   const angle=Math.sin(t/86)*.45;
   const size=34+10*lift;
   ctx.save();
   ctx.translate(x,y-48*lift-10*Math.min(1,t/2350)+size*.37);
   ctx.rotate(angle);
   stamp(id,0,-size*.37,size);
   ctx.restore();
   return true;
 }
 if(id===24){if(f.to===me)return true;for(let i=0;i<10;i++)rect(32+i*6,24,6,4+Math.sin(i*4)*3+u*5,"#acdeff");return false}
 if(id===33){
   const pop=Math.sin(Math.PI*Math.min(1,t/350));
   stamp(id,96,10-5*pop,35+7*pop,-.15*pop);
   return true;
 }
 if(id===32)return true;
 if(id===26){
   const fall=Math.min(1,Math.max(0,(t-155)/440));
   const puff=Math.sin(Math.PI*Math.min(1,t/210));
   if(fall<1){
     ctx.save();
     ctx.globalAlpha*=1-fall**3;
     stamp(26,x+f.sign*fall*25,y+fall*fall*83,104-36*fall,f.sign*fall*.8,1+.32*puff);
     ctx.restore();
   }
   for(let i=0;i<22;i++){
     const v=Math.min(1,t/(1300+107*(i%7)));
     if(v===1)continue;
     const side=i%2?1:-1, wave=v*10+i*2;
     ctx.save();
     ctx.translate(62+side*((28+i%6*12)*(1-(1-v)**4)+9*Math.sin(wave)),
       38-(34+(i*19)%72)*Math.sin(Math.PI*Math.sqrt(v))+94*v*v);
     ctx.rotate(.85*Math.sin(wave)+side*.4);
     ctx.globalAlpha*=Math.min(1,5*(1-v));
     ctx.scale(.45+.55*Math.abs(Math.cos(wave)),1);
     rect(-2,-4,4,7,"#b7a4da");rect(-1,-6,3,6,"#fffdf4");
     rect(-3,-3,3,3,"#fffdf4");rect(-1,1,1,5,"#fffdf4");
     ctx.restore();
   }
   return true;
 }
 if(id===7){
   const ease=n=>.5-.5*Math.cos(Math.PI*Math.min(1,Math.max(0,n)));
   const lift=ease((t-260)/450)-ease((t-1480)/480);
   const sip=lift*(.5-.5*Math.cos((t-720)/120));
   const cx=77-15*lift,cy=65-14*lift-2*sip;
   ctx.save();ctx.translate(cx,cy);ctx.rotate(-.08*lift-.18*sip);
   for(let i=0;i<3;i++){
     const h=(t/520+i/3)%1;
     ctx.save();ctx.globalAlpha*=1-h;
     rect(-9+6*i+2*Math.sin(h*8+i),-10-h*18,2,5,"#fff5ce");ctx.restore();
   }
   rect(10,-6,9,13,ink);rect(11,-4,6,9,"#f5ba74");rect(11,-2,4,5,ink);
   rect(-15,-10,28,18,ink);rect(-12,8,22,3,ink);
   rect(-13,-8,24,14,"#fff2c4");rect(-10,6,18,3,"#f6b971");
   rect(-11,-7,20,4,"#763e35");rect(-8,-7,9,1,"#d88651");
   rect(-4,-1,2,3,"#eb5d54");rect(0,-1,2,3,"#eb5d54");rect(-3,1,4,2,"#eb5d54");
   for(const side of [-1,1]){
     const px=side*15;
     rect(px-6,0,12,10,ink);rect(px-4,2,8,6,"#fff4dd");
     rect(px-3,-2,6,5,"#fff4dd");rect(px-3,6,6,2,"#dab0a6");
   }
   ctx.restore();
   if(lift>.85)for(const ex of [47,77]){
     rect(ex-7,30,14,12,"#243346");rect(ex-5,36,10,2,"#8fffe1");
     rect(ex-6,34,2,2,"#8fffe1");rect(ex+4,34,2,2,"#8fffe1");
   }
   return true;
 }
 if(id===30){
   const rise=1-(1-Math.min(1,t/390))**3;
   ctx.save();ctx.translate(62,78+12*(1-rise));ctx.rotate(.055*Math.sin(t/240));
   for(const i of [-2,2,-1,1,0]){
     const v=Math.min(1,Math.max(0,(t-70*Math.abs(i))/430));
     const bx=i*16*rise,by=-(48-8*Math.abs(i))*rise;
     for(let j=0;j<18;j++)rect(bx*j/18,by*j/18,3,4,"#469365");
     rect(bx*.64-5,by*.64,12,4,"#84d975");
     if(!v)continue;
     ctx.save();ctx.translate(bx,by);ctx.rotate(i*.3+Math.sin(t/240+i)*.12);
     const size=v+.24*Math.sin(v*Math.PI);ctx.scale(size,size);
     for(let j=0;j<6;j++){
       ctx.rotate(Math.PI/3);
       rect(-5,-13,10,11,ink);rect(-4,-12,8,10,["#ffaf50","#ff7b99","#ff565f","#ffdb69","#e598fa"][i+2]);
       rect(-3,-11,5,2,"#fff1c8");
     }
     rect(-5,-5,10,10,"#b95036");rect(-4,-4,8,8,"#ffcf41");rect(-3,-3,4,3,"#fff8b6");
     ctx.restore();
   }
   for(let j=0;j<7;j++)rect(-17+j*2,-20+j*3,34-j*4,4,j%2?"#ffc18a":"#ffdcac");
   rect(-9,-5,18,5,"#dd374e");rect(-3,-6,6,7,"#ff7981");
   for(let i=0;i<8;i++){
     const v=(t-430-i*165)/1200;
     if(v<0||v>1)continue;
     ctx.save();ctx.globalAlpha*=1-v;ctx.translate((i%2?1:-1)*(26+20*v)+6*Math.sin(v*8),-25-58*v);
     ctx.rotate(v*4);rect(-3,-2,7,5,i%2?"#ff8eaf":"#ffce67");ctx.restore();
   }
   ctx.restore();
   return true;
 }
 return false;
}
