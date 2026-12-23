// Coordinates are in the monitor's SVG viewBox. Re-read its position during a throw.
function installThrows(icons,seat,mini=false) {
 const rand=(a,b)=>a+Math.random()*(b-a), pick=a=>a[Math.floor(Math.random()*a.length)];
 const clamp=v=>Math.max(0,Math.min(1,v));
 const sounds=airSounds();
 const effects=[], previous=new Map(), hiddenFaces=new Map();
 const sprites=icons.map(({svg})=>{
   const img=new Image();
   img.src="data:image/svg+xml;charset=utf-8,"+encodeURIComponent(svg.replace("<svg ",'<svg xmlns="http://www.w3.org/2000/svg" width="52" height="52" '));
   return img;
 });
 const layer=document.createElement("canvas"),ctx=layer.getContext("2d");
 layer.className="throwLayer";layer.setAttribute("aria-hidden","true");
 function locationOf(p){
   if(mini&&$("mini").dataset.size==="tiny"){
     const k=.74;
     return {x:30-62*k,y:17-40*k,k,tiny:true};
   }
   const el=seat(p)?.querySelector("svg.machine");
   const m=el?.getScreenCTM();
   if(!m||m.a<=0||!el.getBoundingClientRect().width)return;
   return {x:m.e,y:m.f,k:Math.hypot(m.a,m.b),matrix:m,face:el.querySelector('g[stroke="#acffda"]')};
 }
 let scene, nativeDrawing=false;
 function rect(x,y,w,h,color){
   if(nativeDrawing)return scene.pixel(ctx.getTransform(),Math.round(x),Math.round(y),Math.ceil(w),Math.ceil(h),color);
   ctx.fillStyle=color;ctx.fillRect(Math.round(x),Math.round(y),Math.ceil(w),Math.ceil(h));
 }
 function stamp(id,x,y,size,angle=0,stretch=1){
   if(!sprites[id].naturalWidth)return;
   if(nativeDrawing)return scene.icon(ctx.getTransform(),sprites[id],x,y,size,angle,stretch);
   ctx.save();ctx.translate(x,y);ctx.rotate(angle);ctx.scale(stretch,1/stretch);
   ctx.drawImage(sprites[id],-size/2,-size/2,size,size);ctx.restore();
 }
 function splash(f,t){
   const melon=f.id===12, a=melon?"#ff537b":"#ef4031",b=melon?"#c21d56":"#ab2029",light=melon?"#ffabb5":"#ff9160";
   const size=f.size*(.65+.35*clamp(t/110)+.18*Math.sin(Math.PI*clamp(t/210)));
   ctx.save();ctx.beginPath();ctx.rect(31,22,62,36);ctx.clip();
   ctx.translate(f.x,f.y);
   for(const drop of f.drips){
     const len=Math.min(58-f.y,drop.len*clamp((t-110)/drop.speed));
     if(len>0){
       rect(drop.x,0,drop.w,len,b);rect(drop.x,0,drop.w-1,len-1,a);
       rect(drop.x-1,len-2,drop.w+2,3,a);rect(drop.x,len-1,1,1,light);
     }
   }
   for(const dot of f.blots){
     const x=dot.x*size,y=dot.y*size,w=dot.w*size;
     rect(x-w,y-w*.63,w*2,w*1.35+1,b);
     rect(x-w,y-w*.7,w*2,w*1.3,a);
   }
   for(const bit of f.seeds)rect(bit.x*size,bit.y*size,2,melon?3:1.5,melon?"#401b39":"#ffcf6a");
   rect(-size*.62,-size*.44,4,2,light);rect(-size*.8,-size*.28,2,3,light);
   if(melon){
     for(let j=0;j<5;j++){
       const y=5-Math.abs(j-2)+clamp(t/900)*4;
       rect(j*3-6,y,3,4,"#46b963");rect(j*3-6,y,3,1,"#e8eb94");
     }
   }else{
     rect(-4,-7,8,2,"#5caa49");rect(-1,-10,2,6,"#a7d853");rect(3,-9,3,2,"#88c450");
   }
   ctx.restore();
 }
 function impact(f,t){
   const {x,y,id,sign}=f,sec=t/1000,bump=Math.sin(Math.PI*clamp(t/175)),wave=Math.sin(sec*f.speed);
   const mini=(i,dx,dy,s)=>stamp(i,x+dx,y+dy,s);
   if(f.juicy)splash(f,t);
   else {
     let dx=0,dy=0,angle=f.tilt,stretch=1+bump*.34,scale=1;
     switch(id){
       case 0: angle*=1-clamp(t/100);scale=1+.38*bump;break;
       case 1: angle+=wave*.31;dy=-Math.abs(wave)*6;break;
       case 2: case 13:
         scale=1+.17*Math.sin(t/85);dy=-sec*5;
         for(let j=0;j<3;j++)mini(2,Math.sin(sec*4+j*4)*10,-(sec*18+j*9)%27,7);
         break;
       case 3:scale=1+wave*.15;stretch=1+wave*.09;break;
       case 4: angle+=wave*.24;dy=-clamp(t/480)*6;break;
       case 6: angle+=sign*sec*3;scale=1+.2*wave;break;
       case 7:
         for(let j=0;j<3;j++){const h=(sec*12+6*j)%16;rect(x-5+4*j+Math.sin(h)*1.5,y-7-h,2,3,"#fff5dc");}
         break;
       case 8: dx=(62-x)*clamp(t/1250);dy=(49-y)*clamp(t/400)-Math.abs(wave)*4;angle=wave*.18;break;
       case 9: dx=sec*sec*24;dy=-sec*sec*24;angle=0;mini(3,dx-6,dy+6,10+wave*3);break;
       case 10:scale=1+.12*wave;angle=0;break;
       case 11:dx=wave*7;dy=-Math.abs(wave)*5;angle=-wave*.24;break;
       case 14:dx=Math.sign(Math.sin(sec*6))*4;stretch=Math.abs(wave)>.97?1.6:1;break;
     }
     stamp(id,x+dx,y+dy,18*scale,angle,stretch);
   }
   for(const p of f.bits){
     const u=t/p.life;if(u>1)continue;
     const xx=x+p.vx*u,yy=y+p.vy*u+(id===3?-22:32)*u*u;
     const w=p.w*(1-u*.7);
     rect(xx,yy,w,w,p.color);
     if(!f.juicy&&p.w>3){rect(xx-w*.6,yy+w*.3,w*2,.9,p.color);rect(xx+w*.3,yy-w*.6,.9,w*2,p.color)}
   }
 }
 // One expression per screen. The next impact takes over, older splats stay put.
 const faces = {
   nod:["^^","smile"], giggle:["squint","laugh"], love:["heart","smile"],
   hot:["wide","o"], puzzled:["brow","hmm"], hit:["squint","zig"],
   wow:["star","o"], calm:["closed","smile"], duck:["look","o"],
   launch:["wide","o"], idea:["star","smile"], bat:["look","zig"],
   sour:["wink","zig"], hug:["^^","smile"], watch:["wide","hmm"],
   dodge:["look","o"], blink:["closed","dash"], dizzy:["cross","zig"],
   peek:["wink","hmm"], relieved:["^^","smile"]
 };
 const moods=["nod","giggle","love","hot","puzzled","hit","wow","calm","duck","launch","idea","bat","sour","hug","watch"];
 function emote(f,t){
   const {id,to}=f, speaking=to===me?tx:(to.speaking||to===window.demoSpeaker)&&!tx;
   if(to.offline||to.onBreak||to.away)return;
   const side=Math.sign(f.x-62)||1;
   let mood=moods[id],look=0,lift=0,shift=0;
   if(t<0){
     mood="dodge";look=Math.sign(f.start.x-locationOf(to).x)*4;lift=-2;
   }else if(!f.still){
     if(t<115)mood="blink";
     else if(f.volley&&t<1450)mood="dizzy";
     else if(f.juicy&&t>1050)mood=t>f.life-250?"relieved":"peek";
     else if(t>f.life-160)mood="relieved";
     if(f.juicy)shift=-side*(Math.abs(f.x-62)>8?5:1);
     if(mood==="peek")look=side*3;
     if(mood==="duck"){look=side*Math.round(4*(1-clamp(t/1250)));lift=t>350?2:0}
     if(mood==="launch"){look=Math.min(4,Math.round(t/250));lift=-look/2}
     if(mood==="bat")look=Math.round(4*Math.sin(t*f.speed/1000));
     if(mood==="nod")lift=3*Math.abs(Math.sin(Math.min(t/750,1)*Math.PI*2));
     if(mood==="giggle")lift=2*Math.sin(t/54);
     if(mood==="dizzy")shift+=Math.round(Math.sin(t/110)*3);
     if(f.juicy&&t<380)shift+=Math.sin(t/23)*4*(1-t/380);
   }
   const [eyes,mouth]=faces[mood],cx=62+Math.round(shift),y=35+Math.round(lift);
   const mint="#a9ffe0",peach="#ff978e",bg="#203a40";
   rect(32,26,60,28,bg);
   rect(36,23,52,4,bg);rect(36,53,52,4,bg);
   rect(34,26,2,6,"#426064");rect(34,25,21,2,"#426064");
   for(const dir of [-1,1]){
     const x=cx+dir*13, eyeY=y+(eyes==="brow"&&dir===1?-3:0);
     const line=(a,b,w,h,c=mint)=>rect(x+dir*a-(dir<0?w:0),eyeY+b,w,h,c);
     if(eyes==="squint"){
       line(-5,-1,5,3);line(0,-3,4,3);line(0,1,4,3);line(4,-5,2,3);line(4,3,2,3);
     }else if(eyes==="^^"){
       line(-5,-1,3,4);line(-3,-3,6,3);line(3,-1,3,4);
     }else if(eyes==="cross"){
       for(let j=-4;j<=4;j+=2){line(j,j,3,3);line(j,-j,3,3)}
     }else if(eyes==="closed"||eyes==="wink"&&dir===side){
       line(-4,1,9,3);
     }else if(eyes==="heart"||eyes==="star"){
       stamp(eyes==="heart"?2:6,x,eyeY,f.still?13:14+Math.sin(t/110)*1.5);
     }else{
       const wide=eyes==="wide"||eyes==="look";
       rect(x-3+look,eyeY-4,wide?7:5,wide?10:8,mint);
       if(wide)rect(x-1+look,eyeY-1,3,5,bg);
       if(eyes==="brow")line(-4,-9,10,2,"#ffdd8e");
     }
     if(["love","hug","relieved","giggle","sour","calm"].includes(mood)){
       line(1,7,8,3,peach);line(2,7,2,2,"#ffd1ac");
     }
   }
   if(speaking){
     const bars=voiceTrails.get(to===me?"__microphone":to.speaking?to.id:"demoSpeaker")?.values||[];
     for(let i=0;i<7;i++){
       const h=2+Math.round((bars[i]||0)*8);
       rect(cx-13+i*4,49-h/2,3,h,mint);
     }
   }else if(mouth==="smile"||mouth==="laugh"){
     rect(cx-7,45,3,4,mint);rect(cx+4,45,3,4,mint);rect(cx-5,48,10,3,mint);
     if(mouth==="laugh")rect(cx-4,45,8,4,peach);
   }else if(mouth==="o"){
     rect(cx-3,45,7,7,mint);rect(cx-1,47,3,3,bg);
   }else if(mouth==="zig"){
     for(let j=0;j<5;j++)rect(cx-8+j*3,46+(j%2)*2,4,3,peach);
   }else rect(cx-4+(mouth==="hmm"?4:0),47,9,3,mint);
 }
 // Keep the original SVG face out of the picture until the last reaction ends.
 function syncFaces(expressions){
   const active=new Set();
   for(const {m} of expressions.values()){
     if(!m.face)continue;
     active.add(m.face);
     if(!hiddenFaces.has(m.face)){
       hiddenFaces.set(m.face,m.face.style.display);
       m.face.style.display="none";
     }
   }
   for(const [face,display] of hiddenFaces){
     if(active.has(face))continue;
     face.style.display=display;
     hiddenFaces.delete(face);
   }
 }
 function monitorSpace(m){
   if(m.matrix)ctx.setTransform(m.matrix);
   else {ctx.translate(m.x,m.y);ctx.scale(m.k,m.k)}
 }
 function paint(now){
   if(layer.width!==innerWidth||layer.height!==innerHeight){layer.width=innerWidth;layer.height=innerHeight}
   ctx.clearRect(0,0,layer.width,layer.height);ctx.imageSmoothingEnabled=false;
   const targets=new Map(), expressions=new Map();
   for(const f of effects){
     const t=now-f.born-f.travel;
     if(!targets.has(f.to))targets.set(f.to,locationOf(f.to));
     const m=targets.get(f.to);
     if(!m||me.room!==f.room||t< -220||t>=f.life+(f.still?0:900))continue;
     const last=expressions.get(f.to);
     if(!last||t>=0&&(last.t<0||t<last.t))expressions.set(f.to,{m,f,t});
   }
   scene=mini?null:window.cabinActors?.begin();
   syncFaces(expressions);
   nativeDrawing=!!scene;
   for(const {m,f,t} of expressions.values()){
     ctx.save();monitorSpace(m);
     if(m.tiny){
       rect(29,19,66,42,"#241c32");rect(31,21,62,38,me.color||"#b399da");
       rect(32,23,60,34,"#203a40");
     }
     emote(f,t);ctx.restore();
   }
   nativeDrawing=false;
   for(const f of [...effects]){
     const t=now-f.born-f.travel;
     if(!targets.has(f.to))targets.set(f.to,locationOf(f.to));
     const m=targets.get(f.to);
     if(!m||me.room!==f.room||t>=f.life+(f.still?0:900)){effects.splice(effects.indexOf(f),1);continue}
     ctx.save();
     if(t<0){
       ctx.translate(m.x,m.y);ctx.scale(m.k,m.k);
       const u=clamp(1+t/f.travel),arc=4*u*(1-u);
       const dx=(f.start.x-m.x)/m.k+62,dy=(f.start.y-m.y)/m.k+38;
       const x=dx+(f.x-dx)*u+f.bend*arc,y=dy+(f.y-dy)*u-f.height*arc;
       nativeDrawing=!!scene;
       stamp(f.id,x,y,17+11*arc,f.spin*u,1+.12*arc);
       nativeDrawing=false;
     }else{
       monitorSpace(m);
       if(!f.sounded){f.sounded=true;if(t<240&&f.audible)sounds.hit(f.id)}
       ctx.globalAlpha=clamp((f.life-t)/460)*(f.juicy?1-.56*clamp((t-700)/1200):1);
       if(t>=f.life){ctx.restore();continue}
       if(f.still)stamp(f.id,f.x,f.y,16);else impact(f,t);
     }
     ctx.restore();
   }
   scene?.present(layer,effects.length>0);
   if(!scene)layer.style.visibility="";
   if(effects.length)requestAnimationFrame(paint);else layer.remove();
 }
 return function fly(to,id,from=me,audible=true){
   const start=locationOf(from);if(!start||!locationOf(to))return;
   if(mini){
     start.x=(Math.random()<.5?15:innerWidth-15)-62*start.k;
     start.y=(start.tiny?15:Math.max(16,start.y+12))-38*start.k;
   }
   if(audible)sounds.ready();
   const still=matchMedia("(prefers-reduced-motion: reduce)").matches;
   const juicy=id===5||id===12;
   const spots=[[36,26],[88,28],[62,52],[36,52],[87,51],[61,24]];
   const last=previous.get(to.id??to)||[];
   const index=pick(spots.map((_,i)=>i).filter(i=>!last.includes(i)));
   if(previous.size>128)previous.clear();
   previous.set(to.id??to,[index,...last.slice(0,3)]);
   const [x,y]=spots[index],sign=pick([-1,1]);
   const colors=juicy?(id===5?["#f3382a","#ff7852","#ffcb52"]:["#ff6186","#351632","#67da70"]):[icons[id].color,"#ffdf89","#fffad3"];
   const volley=effects.filter(e=>(e.to===to||to.id&&e.to.id===to.id)&&performance.now()-e.born<1700).length>=2;
   const f={id,to,start,audible,volley,room:me.room,still,juicy,sign,born:performance.now(),
     x:x+rand(-3,3),y:y+rand(-2,2),size:rand(8,11),travel:still?0:rand(380,650),
     height:mini?(start.tiny?2:8):rand(38,88),bend:mini?0:rand(-27,27),spin:sign*rand(2,7),speed:rand(8,15),tilt:rand(-.28,.28),
     life:still?1200:juicy?rand(3700,5100):id===9?1650:rand(1700,2600),
     blots:[{x:0,y:0,w:1},...Array.from({length:13},()=>({x:rand(-1.35,1.35),y:rand(-.9,.9),w:rand(.16,.59)}))],
     drips:Array.from({length:3},(_,j)=>({x:j*6-7,w:rand(2,4),len:rand(10,24),speed:rand(570,2150)})),
     seeds:Array.from({length:5},()=>({x:rand(-.85,.85),y:rand(-.5,.5)})),
     bits:Array.from({length:juicy?20:9},()=>({vx:rand(-43,43),vy:rand(-58,6),w:rand(1.7,4.7),color:pick(colors),life:rand(300,820)}))};
   if(!effects.length){document.body.append(layer);requestAnimationFrame(paint)}
   if(effects.length>=24)effects.shift();
   effects.push(f);
 };
}

// Short-lived, outside the mini layout so clock and talk controls never move.
function miniSender(name, icon, standalone=false) {
 const mini=$("mini");
 if(!mini||mini.hidden||!name)return;
 document.querySelector(".miniSender")?.remove();
 const node=document.createElement("div");
 node.className="miniSender";
 node.setAttribute("role","status");
 const label=document.createElement("span");
 label.textContent=name;
 node.innerHTML=icon;
 node.append(label);
 const tiny=mini.dataset.size==="tiny";
 const r=mini.getBoundingClientRect();
 const machine=mini.querySelector(".miniMe .machine")?.getBoundingClientRect();
 const left=standalone ? innerWidth/2 : r.left+r.width/2;
 const top=standalone ? (tiny?16:21) : Math.max(16,(tiny?r.top:machine?.top??r.top)-11);
 node.style.left=left+"px";
 node.style.top=top+"px";
 if(tiny&&standalone)node.classList.add("tinySender");
 document.body.append(node);
 setTimeout(()=>node.remove(),2450);
}
