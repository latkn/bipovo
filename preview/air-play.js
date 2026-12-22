function reactionPlay(fly, seat) {
 const records=new Map(), cooldown=new Map(), crowns=new Map();
 const peopleHere=()=>team.filter(p=>p.room===me.room&&!p.offline&&!p.away);
 const buttons=ids=>ids.map(id=>'<button class="airChoice" data-emote="'+id+'" aria-label="'+airIcons[id].label+'">'+airIcons[id].svg+'</button>').join("");
 const mine=[1,0,15,4,6,2,16,17,18,10,19,20], gifts=[21,30,7,31,32,5,12,22,23,24,25,26,27,28,29];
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
     const y=({playCrown:13,playBit:23})[cls];
     node.style.left=((screen.e+62*screen.a-box.left)/k)+"px";
     node.style.top=((screen.f+y*screen.d-box.top)/k)+"px";

   }
   setTimeout(()=>node.remove(),ms);
   return node;
 }
 const charm=(p,svg,ms,cls)=>attach(p,svg,ms,cls);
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
   if(id===1)chain("laugh"+house,3,p,()=>peopleHere().forEach((a,i)=>setTimeout(()=>{if(me.room===house)fly(a,1,a)},650+130*i)));
   if(id===15&&peopleHere().length>1)chain("clap"+house,peopleHere().length,p,()=>peopleHere().forEach(a=>rain(a,["#fdcb58","#ff8e9e","#92ffe4","#a7abff"],18)));
   setTimeout(()=>{
     if(house!==me.room||!seat(p))return;
     const machine=seat(p).querySelector(".machine");
     if(!reduced&&machine){
       const moves={1:["translateY(-7px)","translateY(0)"],0:["rotateX(22deg)","rotateX(0)"],4:["rotate(-10deg)","rotate(-5deg)"],28:["translateX(-14px) rotate(-23deg)","rotate(9deg)"],29:["rotate(-6deg)","rotate(6deg)"]};
       if(moves[id])machine.animate({transform:["none",...moves[id],"none"]},{duration:id===29?140:410,iterations:id===29?6:3});
     }
     if(id===32)crowns.set(p,Date.now()+60000);
     if(id===26)rain(p,["#fff7dd","#d4cfff"],16);
   },self?0:510);
 }
 setInterval(()=>{for(const [p,end] of crowns){
   if(Date.now()>end){crowns.delete(p);continue}
   if(seat(p)&&!seat(p).querySelector(".playCrown"))charm(p,airIcons[32].svg,end-Date.now(),"playCrown");
 }},300);
 let example=0;
 const dock=document.createElement("div");
 dock.className="playDock";
 dock.innerHTML='<button class="playToggle" aria-expanded="false">Цепные реакции ▴</button><div hidden></div>';
 const list=dock.lastChild;
 list.innerHTML=["Общий хохот","Аплодисменты","Три помидора","Снежок в меня","Деревянный щит","Мне машут","Снежная буря"].map((s,i)=>'<button>'+(i===4?shieldArt:airIcons[[1,15,5,24,29,21,24][i]].svg)+s+'</button>').join("")+'<label><input type="checkbox"> Принимать пакости</label>';
 list.querySelector("input").checked=!muted;
 list.onchange=e=>{muted=!e.target.checked;localStorage.setItem("air.play.safe",+muted)};
 dock.firstChild.onclick=()=>{list.hidden=!list.hidden;dock.firstChild.setAttribute("aria-expanded",!list.hidden)};
 list.querySelectorAll("button").forEach((b,i)=>b.onclick=()=>{
   const all=peopleHere(),others=all.filter(a=>a!==me);
   if(!others.length||i===0&&all.length<3){notice("Загляни в избу, где больше коллег");return}
   if(i>=2&&i!==5&&muted){notice("Пакости выключены");return}
   list.hidden=true;dock.firstChild.setAttribute("aria-expanded","false");
   // Each playground example starts with independent combo counters.
   records.clear();cooldown.clear();
   window.resetExample?.();
   for(const prop of foreground)prop.node.remove();
   const ids=[all.map(()=>1),all.map(()=>15),[5,5,5],[24],[22,25,26,29,5],[21],[24,24,24]][i];
   const run=++example;
   ids.forEach((id,j)=>setTimeout(()=>{if(run===example)send(i<2?all[j]:me,id,others[j%others.length])},i===4&&j===4?2130:j*320));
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
   burst(x,y);
   const fall=f.still?0:Math.max(0,(a-550)/680);
   if(fall<1.2){
     const squash=f.still?0:Math.max(0,1-a/200);
     stamp(25,x+f.sign*fall*14,y-7+fall*fall*52,55+12*squash,f.sign*(.32+fall*1.6),1+squash*.38);
   }
   if(a>450&&a<1750){
     ctx.save();ctx.globalAlpha*=.52*(1-(a-450)/1300);
     ctx.translate(x,y);ctx.rotate(f.sign*.32);
     for(let j=-9;j<=9;j+=4)rect(j,-4,3,9,"#f39970");
     rect(-14,-3,3,7,"#ffac80");rect(13,-3,3,7,"#ffac80");ctx.restore();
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
   // Three-quarter view: a steady far palm and a faster near hand.
   for(const near of [false,true]){
     ctx.save();
     ctx.translate(near?74+10*open:65-8*open,near?69+open*2:63+push*2);
     ctx.rotate(near?-.62+.46*open:-.62-.37*open);
     ctx.scale(1+push*.06,1-push*.06);
     const skin=near?"#ffca79":"#e79057", light=near?"#ffe7a7":"#ffbd73";
     const fingerTips=near?[-23,-28,-31,-29]:[-29,-31,-28,-23];
     // Stagger the four fingertips, shading the gaps at the knuckles.
     rect(-10,-17,20,16,ink);
     rect(-8,-5,16,7,ink);
     fingerTips.forEach((y,i)=>{
       const x=-10+i*5;
       rect(x,y+1,5,17,ink);rect(x+1,y,3,2,ink);
     });
     fingerTips.forEach((y,i)=>{
       const x=-9+i*5;
       rect(x,y+2,3,-y-14,skin);
       rect(x,y+2,3,5,light);
       rect(x,y+8,i===3?3:5,-y-19,skin);
     });
     rect(-8,-16,16,12,skin);rect(-6,-5,12,5,skin);
     rect(-8,-9,2,5,"#dc7849");rect(-6,-4,12,3,"#dc7849");
     ctx.scale(near?1:-1,1);
     rect(7,-14,6,9,ink);rect(10,-20,6,10,ink);
     rect(8,-13,3,7,skin);rect(11,-18,3,7,light);
     rect(6,-10,4,4,skin);
     rect(-9,0,18,9,ink);rect(-7,2,14,5,near?"#589dcc":"#38688c");
     rect(-7,2,14,2,"#baf4ff");rect(3,4,2,2,"#fff5ce");
     ctx.restore();
   }
   if(hit){
     const y=30-Math.floor((ms-138)/24);
     rect(60,y-6,4,8,"#ffe170");
     for(const d of [-1,1]){
       for(let j=0;j<3;j++)rect(60+d*(9+2*j),y+3-j*2,4,4,"#fff6bd");
       rect(60+d*21,y+12,6,3,"#ffbd42");
     }
   }
   return true;
 }
 if([1,0,4,6,2,16,17,18,10,19,20].includes(id)){
   if(id===17){for(const i of [35,83])for(let j=0;j<4;j++)rect(i+Math.sin(j+t/130)*2,25-(t/50+j*3)%14,4,4,"#fff5dc");}
   if(id===16)rect(45,39+u*14,4,6,"#82cffa");
   else if(id===19||id===2){for(const i of [35,79])rect(i,43,9,4,"#ff8fa0")}
   if(id===19)for(const d of [-1,1])stamp(21,62+d*15,37,26,d*w*.24);
   else stamp(id,93,15+w*3,30,w*.14);
   return true;
 }
 if(id===22||id===23||id===29){
   const color=id===29?"#72caff":id===23?"#ffb9cf":"#fff6d7";
   for(let i=-2;i<=2;i++)rect(x+i*7,y-9+Math.abs(i)*2,8,14+u*(11+7*Math.cos(i*4)),color);
   rect(x-9,y-7,19,15,id===22?"#ffbc32":color);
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
 if(id===32)return true;
 if(id===30||id===7){stamp(id,85,58+w*2,37);return true}
 return false;
}
