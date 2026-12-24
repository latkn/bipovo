function drawSlipper(ctx,side,flip){
  ctx.save();
  ctx.scale(side,1);
  const box=(x,y,w,h,color)=>{ctx.fillStyle=color;ctx.fillRect(x,y,w,h)};
  const ink="#321f39", rim="#ffcf82";
  const sole=flip>.5;
  ctx.scale(1,Math.max(.14,Math.abs(1-2*flip)));
  box(-25,-6,50,12,ink);box(-23,-9,45,18,ink);box(-20,-11,19,22,ink);
  box(-23,-5,46,10,rim);box(-21,-7,41,14,rim);box(-18,-9,16,18,rim);
  if(sole){
    box(-21,-5,41,10,"#93423f");box(-17,-8,15,16,"#93423f");
    box(-23,-3,3,6,"#93423f");box(18,-4,4,8,"#93423f");
    slipperTread((x,y,w,h)=>box(x,y,w,h,"#ffd18b"));
  }else{
    box(-23,-5,28,12,ink);box(-20,-9,23,18,ink);
    box(-21,-4,22,9,"#f55646");box(-18,-7,17,14,"#ff7850");
    box(-17,-6,9,2,"#ffb569");box(-3,-8,5,16,"#fff4cf");
    box(6,-4,12,8,"#e98e58");box(-15,-1,9,3,"#fff4ca");box(-12,-4,3,9,"#fff4ca");
  }
  ctx.restore();
}
function slipperTread(box){
  // Separate forefoot, arch and heel. The exact same lugs transfer to the glass.
  for(let i=0;i<4;i++){
    const x=-19+i*5;
    box(x,-2,3,4);
    for(const d of [-1,1]){
      box(x+1,d<0?-4:2,3,2);
      if(i!==0)box(x+2,d<0?-7:4,3,3);
    }
  }
  box(3,-4,3,3);box(3,1,3,3);
  for(let j=0;j<3;j++)box(9+j*4,-5+(j===2?1:0),2,10-(j===2?2:0));
  box(20,-3,2,6);box(-22,-3,2,6);
}
function leaveTread(machine,side){
  if(!machine)return;
  machine.querySelector(".solePrint")?.remove();
  const mark=document.createElementNS("http://www.w3.org/2000/svg","path");
  let d="";
  slipperTread((x,y,w,h)=>{d+="M"+x+" "+y+"h"+w+"v"+h+"h-"+w+"z"});
  mark.setAttribute("class","solePrint");
  mark.setAttribute("d",d);
  mark.setAttribute("stroke","none");
  mark.setAttribute("fill","#e6af77");
  mark.setAttribute("transform","translate(62 39) rotate("+side*19+") scale("+side+" 1)");
  mark.style.pointerEvents="none";
  machine.append(mark);
  mark.style.opacity=".59";
  const fade=mark.animate([{opacity:.59},{opacity:0}],{delay:7400,duration:1100,fill:"forwards"});
  fade.onfinish=fade.oncancel=()=>mark.remove();
}
function drawBerryCake(ctx,time){
  const box=(x,y,w,h,c)=>{ctx.fillStyle=c;ctx.fillRect(x,y,w,h)};
  const ink="#422034",cream="#fff5ce";
  box(-22,-11,44,25,ink);box(-19,-14,38,31,ink);
  box(-20,-9,40,21,"#a64448");box(-18,10,36,5,"#f48b52");
  for(const y of [-6,4]){
    box(-20,y,40,5,"#ffa55e");box(-20,y+4,40,3,cream);
    box(-20,y,4,4,"#d46447");box(15,y,5,4,"#d46447");
  }
  box(-20,-9,40,6,"#ff7793");box(-18,-12,36,6,"#ffc5bb");
  for(let i=0;i<6;i++){
    const x=-20+i*7;
    box(x,-7,5,5+(i%3)*2,"#ff9ea9");box(x,-11,5,4,cream);
    box(x+1,-13,3,3,cream);
  }
  for(const x of [-13,12]){
    box(x-4,-17,9,6,ink);box(x-3,-18,7,8,"#ed334d");
    box(x-2,-17,2,2,cream);box(x,-20,4,3,"#78be59");
  }
  box(-3,-25,6,14,ink);box(-2,-24,4,12,"#5ddace");
  for(let i=0;i<3;i++)box(-2,-23+4*i,4,2,cream);
  const flicker=Math.round(Math.sin(time/48)*2);
  box(-3,-31,6,6,"#ff802e");box(-1+flicker,-34,3,6,"#ffb52e");box(-1,-30,3,5,"#fff6a8");
}

// Shared by the airborne sprite and the resting SVG accessory.
function goldCrownSprite(){
 if(goldCrownSprite.image)return goldCrownSprite.image;
 const c=document.createElement("canvas");
 c.width=36;c.height=24;
 const g=c.getContext("2d");
 const ink="#552535", gold="#ffbb27", light="#fff197", shade="#db6a1a";
 const box=(x,y,w,h,color)=>{g.fillStyle=color;g.fillRect(x,y,w,h)};
 for(let i=0;i<2;i++){
   g.save();
   if(i){g.translate(36,0);g.scale(-1,1)}
   for(let j=0;j<13;j++){
     const x=2+j,y=6+j;
     box(x,y,3,14-j,ink);
     box(x+1,y+2,1,11-j,gold);
   }
   for(let j=0;j<9;j++){
     box(16-j,3+2*j,4+j,17-2*j,ink);
     if(j<7)box(17-j,5+2*j,2+j,14-2*j,gold);
   }
   box(4,11,3,8,gold);box(5,13,10,6,gold);
   box(7,12,2,2,shade);box(9,14,2,1,shade);
   box(4,10,1,5,light);box(5,14,1,3,light);
   box(1,4,5,5,ink);box(2,5,3,3,gold);box(2,5,2,2,light);
   g.restore();
 }
 box(15,1,6,5,ink);box(16,2,4,3,gold);box(16,2,3,1,light);
 box(17,6,2,9,gold);box(17,6,1,5,light);
 box(3,15,30,7,ink);box(4,16,28,5,shade);
 box(4,16,28,1,light);box(5,18,26,2,gold);box(6,20,24,1,light);
 for(const x of [9,27]){
   box(x-2,16,4,4,ink);box(x-1,17,2,2,"#50e6cf");box(x-1,17,1,1,"#eaffff");
 }
 for(let j=-4;j<=4;j++){
   const h=5-Math.abs(j);
   box(18+j,17-h,1,2*h,ink);
   if(h>1)box(18+j,18-h,1,2*h-2,j>0?"#ba1949":"#ff485a");
 }
 box(17,15,2,2,"#ffefdf");
 goldCrownSprite.image=c;
 return c;
}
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
 // Merge landed flames per monitor. Repeat sends refresh only that sender.
 function ignite(f,now){
   const last=effects.find(e=>e!==f&&e.fire&&e.room===f.room&&(e.to.id??e.to)===(f.to.id??f.to)&&e.life>0);
   f.fire=last?.fire||new Map();
   if(last)last.life=0;
   for(const [key,until] of f.fire)if(until<=now)f.fire.delete(key);
   f.fire.set(f.from.id??f.from,now+4200);
   f.launch=last?.launch;
   const voters=team.filter(p=>p.room===f.room&&!p.offline&&!p.away&&(p.id??p)!==(f.to.id??f.to));
   if(!f.launch&&voters.length>=2&&voters.every(p=>f.fire.has(p.id??p)))f.launch=now;
 }
 function drawThumb(x,y,size,angle,beat){
   ctx.save();
   ctx.translate(x,y);
   ctx.scale(size,size);
   ctx.rotate(angle);
   const snap=x=>3*Math.round(x/3);
   // Draw tapered strips from the base up. The bend travels towards the tip.
   function tongue(x,y,width,height,seed){
     const phase=beat*7+seed;
     const h=Math.max(6,snap(height*(1+.12*Math.sin(phase)+.08*Math.sin(phase*1.7))));
     for(let j=0;j<h;j+=3){
       const u=j/h, wave=Math.sin(phase-6*u);
       const center=x+snap(u*(wave*width*.61+Math.sin(phase*.56)*width*.36));
       const radius=Math.max(2,snap(width*(1-u)*(.87+.16*wave)));
       rect(center-radius,y-j-3,radius*2,4,"#d63236");
       if(radius>2)rect(center-radius+2,y-j-3,radius*2-4,4,"#ff6a20");
       if(u<.72){
         const hot=Math.max(1,snap(radius*(.72-u*.76)));
         rect(center-hot,y-j-3,2*hot,4,"#ffbf2b");
         if(u<.34)rect(center-hot*.5,y-j-3,hot,4,"#fff5a1");
       }
     }
   }
   tongue(-15,8,13,39,4);
   tongue(16,11,13,42,3);
   tongue(0,-7,14,42,2);
   for(let j=0;j<thumb.length;j++)for(let i=0;i<thumb[j].length;i++){
     const color=ink[thumb[j][i]];
     if(color)rect(i*3-25,j*3-24,4,4,color);
   }
   ctx.restore();
 }
 // Original pixel hand. The cuff stays below the thumb as it launches.
 const thumb=[
   "       ###",
   "      #wwy#",
   "      #wyy#",
   "      #yyyo#",
   "     #wyyyo#",
   "     #wyyyo#####",
   "    #wyyyywwwwwy#",
   "####wyyyyyyyyyyo#",
   "#bb#yyyyyyo#####",
   "#bb#yyyyyyyyyyyo#",
   "#bb#yyyyyyo#####",
   "#bb#yyyyyyyyyyo#",
   "#bw#oyyyyyo####",
   "#bb#ooyyyyyyyo#",
   "#######oooooo#",
   "       ######"
 ];
 const ink={"#":"#381d33",w:"#fff8ce",y:"#ffcf47",o:"#ed822d",b:"#439dff"};
 function blaze(f,now){
   let count=0;
   for(const until of f.fire.values())if(until>now)count++;
   if(!count)return;
   const beat=f.still?0:Math.floor(now/45)*.045;
   const finale=f.launch!=null;
   const t=f.still?700:now-(f.launch??(f.born+f.travel));
   const merge=finale?clamp((t-250)/320):0;
   const pop=Math.sin(Math.PI*clamp((t-(finale?450:0))/360));
   const fly=finale?clamp((t-1180)/1050):0;
   if(fly>=1)return;
   const size=.84+.55*merge+.18*pop;
   const y=-25-16*merge-185*fly*fly+3*Math.sin(beat*4);
   const x=62+6*Math.sin(fly*6);
   ctx.save();
   if(mini){ctx.translate(62,23);ctx.scale(.58,.58);ctx.translate(-62,0)}
   ctx.globalAlpha*=clamp((1-fly)*4);
   const n=Math.min(5,count);
   if(n>1&&merge<1){
     for(let i=0;i<n;i++){
       const side=(2*i/(n-1)-1)*(1-merge);
       drawThumb(x+side*(n>2?54:30),y+7*Math.abs(side),size*(n>2 ? .69 : .88),side*.24,beat+i);
     }
   }else drawThumb(x,y,size,.07*Math.sin(beat*4),beat);
   const burst=finale?clamp((t-510)/700):0;
   for(let i=0;i<(finale?14:4);i++){
     const angle=i*2.4, r=finale?38+burst*61:35+5*Math.sin(beat*6+i);
     const px=x+r*Math.cos(angle), py=y-8+r*.67*Math.sin(angle);
     const w=finale?Math.round(6*Math.sin(burst*Math.PI)):2+Math.sin(beat*6+i);
     if(w<1||py>0)continue;
     const c=["#fff4ad","#ffc23f","#ff9175"][i%3];
     rect(px-w,py-1,w*2,2,c);rect(px-1,py-w,2,w*2,c);
     rect(px-1,py-1,2,2,"#fffbea");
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
   touched:["watery","smile"],furious:["angry","zig"],sleepy:["closed","o"],shy:["closed","smile"],writing:["look","dash"],
   nod:["^^","smile"], giggle:["squint","laugh"], love:["heart","smile"],
   hot:["wide","o"], puzzled:["brow","hmm"], hit:["squint","zig"],
   cool:["wide","smirk"], wow:["star","o"], calm:["closed","smile"], duck:["look","o"],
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
   if(id===34){mood="puzzled";look=3;lift=-2}
   else if(id===29){mood=t<360?"watch":t<980?"hit":"relieved"}
   else if(id===3){mood=f.launch!=null?"cool":"wow";lift=-1}
   else if(t<0){
     mood="dodge";look=Math.sign(f.start.x-locationOf(to).x)*4;lift=-2;
   }else if(!f.still){
     if(t<115)mood="blink";
     else if(!f.personal&&id!==1&&f.volley&&t<1450)mood="dizzy";
     else if(f.juicy&&t>1050)mood=t>f.life-250?"relieved":"peek";
     else if(t>f.life-160)mood="relieved";
     if(f.juicy)shift=-side*(Math.abs(f.x-62)>8?5:1);
     if(mood==="writing"){look=Math.floor(t/160)%4-2;lift=3}
     if(mood==="shy"){
       lift=1+Math.round(3*Math.sin(Math.min(1,t/2100)*Math.PI));
       shift=Math.round(3*Math.sin(t/370));
     }
     if(mood==="peek")look=side*3;
     if(mood==="duck"){look=side*Math.round(4*(1-clamp(t/1250)));lift=t>350?2:0}
     if(mood==="launch"){look=Math.min(4,Math.round(t/250));lift=-look/2}
     if(mood==="bat")look=Math.round(4*Math.sin(t*f.speed/1000));
     if(mood==="nod")lift=3*Math.abs(Math.sin(Math.min(t/750,1)*Math.PI*2));
     if(mood==="giggle")lift=-2*Math.abs(Math.sin(t/112));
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
     if(mood==="shy"){
       const peek=!f.still&&t>1280&&t<1690;
       if(peek){line(-4,0,9,2);line(-1,1,4,4)}
       else {line(-5,1,8,2);line(2,-1,3,3)}
       const width=f.still?11:Math.round(12*clamp((t-110)/260));
       if(width){
         line(2,6,width,5,"#fa6881");
         for(let j=0;j<width-1;j+=4)line(2+j,7,2,3,"#ffb2b1");
       }
     }else if(eyes==="watery"){
       rect(x-5,eyeY-5,10,10,mint);rect(x-4,eyeY-4,8,7,"#275166");
       rect(x-3,eyeY-4,4,4,"#fff");rect(x+1,eyeY+1,2,2,"#fff");
       rect(x-5,eyeY+4,10,2,"#70d6ff");
     }else if(eyes==="angry"){
       line(-5,-1,9,4,"#ff8065");line(1,-4,6,3,"#ffab69");
     }else if(eyes==="squint"){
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
     if(["love","hug","relieved","giggle","sour","calm","touched"].includes(mood)){
       line(1,7,8,3,peach);line(2,7,2,2,"#ffd1ac");
     }
   }
   if(mood==="cool"){
     const age=f.still?1500:f.born+f.travel+t-f.launch;
     const drop=clamp(age/450);
     const top=28-Math.round(44*(1-drop*drop))+Math.round(2*Math.sin(Math.PI*clamp((age-450)/145)));
     const black="#0c0a1c";
     rect(cx-30,top,60,4,black);
     for(const side of [-1,1]){
       const x=cx+side*13;
       rect(x-12,top,24,7,black);
       rect(x-10,top+7,20,4,black);
       rect(x-8,top+11,16,3,black);
       rect(x-9,top+2,18,2,"#353351");
       const shine=Math.round(10*clamp((age-610)/310));
       for(let j=0;j<4;j++){
         rect(x-2+shine-j*2,top+2+j*2,3,2,"#f8f6df");
         rect(x-6+shine-j*2,top+2+j*2,2,2,"#9cb6df");
       }
     }
   }
   if(speaking){
     const bars=voiceTrails.get(to===me?"__microphone":to.speaking?to.id:"demoSpeaker")?.values||[];
     for(let i=0;i<7;i++){
       const h=2+Math.round((bars[i]||0)*8);
       rect(cx-13+i*4,49-h/2,3,h,mint);
     }
   }else if(mouth==="smirk"){
     rect(cx-6,48,11,3,mint);rect(cx+4,46,5,3,mint);rect(cx+8,44,3,3,mint);
   }else if(mouth==="laugh"){
     const open=f.still?4:Math.round(5*Math.abs(Math.sin(t/112)));
     rect(cx-8,43,16,5+open,mint);
     rect(cx-6,45,12,3+open,"#352037");
     rect(cx-4,46+open,8,3,peach);
   }else if(mouth==="smile"){
     rect(cx-7,45,3,4,mint);rect(cx+4,45,3,4,mint);rect(cx-5,48,10,3,mint);

   }else if(mood==="sleepy"){
     const h=f.still?4:Math.round(5*Math.sin(Math.PI*clamp(t/1900)));
     rect(cx-5,47-h,10,4+h*2,mint);rect(cx-3,48-h,6,2+h*2,bg);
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
 // Keep pixel reactions at 30 Hz even on high-refresh monitors. Motion,
 // hit sounds and expiry are all based on elapsed time, not frame count.
 let nextFrame=0;
 function paint(timestamp){
   if(timestamp+1<nextFrame){requestAnimationFrame(paint);return}
   const interval=1000/30;
   nextFrame=(timestamp-nextFrame>interval?timestamp:nextFrame)+interval;
   // An event can arrive after the frame timestamp but before this callback.
   // Use the same live clock as fly() so zero-travel reactions land immediately.
   const now=performance.now();
   if(layer.width!==innerWidth||layer.height!==innerHeight){layer.width=innerWidth;layer.height=innerHeight}
   ctx.clearRect(0,0,layer.width,layer.height);ctx.imageSmoothingEnabled=false;
   const targets=new Map(), expressions=new Map();
   for(const f of effects){
     const t=now-f.born-f.travel;
     if(!targets.has(f.to))targets.set(f.to,locationOf(f.to));
     const m=targets.get(f.to);
     if(!m||me.room!==f.room||t< -220||t>=f.life+(f.still||f.id===25||f.id===32?0:900))continue;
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
     if(f.id===25&&!f.still&&m&&me.room===f.room&&f.life>0&&t>=f.life&&t<f.life+300)
       leaveTread(seat(f.to)?.querySelector("svg.machine"),f.sign);
     if(!m||me.room!==f.room||t>=f.life+(f.still||f.id===25||f.id===32?0:900)){effects.splice(effects.indexOf(f),1);continue}
     ctx.save();
     if(t<0){
       ctx.translate(m.x,m.y);ctx.scale(m.k,m.k);
       const u=clamp(1+t/f.travel),arc=4*u*(1-u);
       const dx=(f.start.x-m.x)/m.k+62,dy=(f.start.y-m.y)/m.k+38;
       const x=dx+(f.x-dx)*u+f.bend*arc,y=dy+(f.y-dy)*u-f.height*arc;
       if(f.id===25||f.id===23){
         ctx.translate(x,y);
         const scale=.58+.42*u+.4*arc;
         ctx.scale(scale,scale);
         if(f.id===25){
           ctx.rotate(f.sign*(.33+.84*arc));
           drawSlipper(ctx,f.sign,1-clamp((u-.28)/.48));
         }else{
           ctx.rotate(f.sign*.38*Math.sin(2*Math.PI*u));
           drawBerryCake(ctx,now);
         }
       }else if(f.id===32){
         const ease=u*u*(3-2*u);
         // Ease the arc and perspective to zero before the SVG takes over.
         const lift=4*ease*(1-ease);
         const turn=Math.sin(2*Math.PI*ease);
         const size=.55+.45*ease+.33*lift;
         ctx.translate(dx+(62-dx)*ease,dy+(6-dy)*ease-(mini?14:76)*lift);
         ctx.rotate(f.sign*.14*turn);
         ctx.scale(size*(1-.15*turn*turn),size);
         const crown=goldCrownSprite();
         if(scene)scene.crown(ctx.getTransform(),crown);
         else ctx.drawImage(crown,-36,-42,72,48);
       }
       else if(f.id===3){
         const top=mini?8:-25;
         drawThumb(dx+(62-dx)*u,dy-60+(top-dy+60)*u-f.height*arc*.45,.45+.37*u,.15*arc,now/1000);
       }
       else {
         nativeDrawing=!!scene;
         stamp(f.id,x,y,17+11*arc,f.spin*u,1+.12*arc);
         nativeDrawing=false;
       }
     }else{
       monitorSpace(m);
       if(!f.sounded){
         if(f.id===3)ignite(f,now);
         f.sounded=true;
         if(t<240&&f.audible){
           if(f.id===3)sounds.hit(f.launch===now?"flare":"fire");
           else sounds.hit(f.id);
         }
       }
       ctx.globalAlpha=(f.id===25||f.id===32?1:clamp((f.life-t)/460))*(f.juicy?1-.56*clamp((t-700)/1200):1);
       if(t>=f.life){ctx.restore();continue}
       if(f.id===1){
         const pulse=f.still?0:Math.abs(Math.sin(t/112));
         const size=(f.chorus?40:34)+5*pulse;
         stamp(1,107,6-7*pulse,size,f.still?0:Math.sin(t/170)*.16);
         if(!f.still)for(const d of [-1,1]){
           const u=(t/520+(d>0 ? .4 : 0))%1;
           const px=62+d*(18+13*u),py=36-7*Math.sin(u*Math.PI)+18*u;
           rect(px-1,py,4,5,"#5ccaff");rect(px,py,2,2,"#eaffff");
           if(f.chorus){
             const ray=24+5*pulse;
             for(const j of [-1,0,1]){
               rect(107+d*ray,2+j*10-7*pulse,5,3,"#ffca4e");
               rect(107+d*(ray+4),2+j*13-7*pulse,4,3,"#fff2a1");
             }
           }
         }
       }else if(f.id===32){
         nativeDrawing=!!scene;
         if(!f.still&&t>380&&t<1030){
           const u=(t-380)/650,w=8*Math.sin(u*Math.PI),gx=38+48*u;
           rect(gx-w,0,2*w,2,"#fff4a8");rect(gx,-w,2,2*w,"#fffde6");
           rect(gx-1,-1,4,4,"#fff");
         }
         if(!f.still&&t<780){
           const u=t/780;
           for(let i=0;i<13;i++){
             const a=i*2.4,r=22+u*(29+i%4*6);
             const x=62+r*Math.cos(a),y=-10+r*.65*Math.sin(a)-24*u;
             const w=(1-u)*(i%3?4:7);
             rect(x-w,y-1,w*2,2,"#ffbf35");rect(x-1,y-w,2,w*2,"#fff4aa");
           }
         }
         nativeDrawing=false;
       }else if(f.id===3)blaze(f,f.still?f.born:now);else if(f.still)stamp(f.id,f.x,f.y,16);else impact(f,t);
     }
     ctx.restore();
   }
   scene?.present(layer,effects.some(f=>f.id!==32));
   if(!scene)layer.style.visibility="";
   if(effects.length)requestAnimationFrame(paint);else layer.remove();
 }
 return function fly(to,id,from=me,audible=true){
   const start=locationOf(from);if(!start||!locationOf(to))return;
   if(mini){
     start.x=(Math.random()<.5?15:innerWidth-15)-62*start.k;
     start.y=(start.tiny?15:Math.max(16,start.y+12))-38*start.k;
   }
   if(audible)sounds.ready(id);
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
   const f={id,to,from,start,audible,volley,room:me.room,still,juicy,sign,born:performance.now(),
     x:x+rand(-3,3),y:y+rand(-2,2),size:rand(8,11),travel:still?0:rand(380,650),
     height:mini?(start.tiny?2:8):rand(38,88),bend:mini?0:rand(-27,27),spin:sign*rand(2,7),speed:rand(8,15),tilt:rand(-.28,.28),
     life:id===3?4200:still?1200:juicy?rand(3700,5100):id===9?1650:rand(1700,2600),
     blots:[{x:0,y:0,w:1},...Array.from({length:13},()=>({x:rand(-1.35,1.35),y:rand(-.9,.9),w:rand(.16,.59)}))],
     drips:Array.from({length:3},(_,j)=>({x:j*6-7,w:rand(2,4),len:rand(10,24),speed:rand(570,2150)})),
     seeds:Array.from({length:5},()=>({x:rand(-.85,.85),y:rand(-.5,.5)})),
     bits:Array.from({length:juicy?20:9},()=>({vx:rand(-43,43),vy:rand(-58,6),w:rand(1.7,4.7),color:pick(colors),life:rand(300,820)}))};
   if(id===32&&!still)f.life=1040;
   if(id===25||id===23){
     f.x=62;f.y=39;
     if(!still){
       if(to!==from)f.travel=mini?440:id===25?590:740;
       f.life=id===25?1050:2660;
     }
   }
   if(id===32&&!still&&to!==from)f.travel=mini?560:940;
   f.personal=(from.id??from)===(to.id??to)&&personalReactions.includes(id);
   if(f.personal){
     for(let i=effects.length-1;i>=0;i--){
       const old=effects[i];
       if(old.personal&&(old.to.id??old.to)===(to.id??to))effects.splice(i,1);
     }
     f.x=100;f.y=8;
     if(!still&&id!==15&&id!==3)f.life=2400;
   }
   if(id===29&&!still){f.x=88;f.y=-27;f.life=2450;f.spin=0;f.height=49}
   if(id===33){f.x=96;f.y=10;f.spin=0;f.life=1600}
   if(id===1){
     // A chorus takes over the existing laugh, including its lingering face.
     const previousLaugh=effects.findIndex(e=>e.id===1&&(e.to.id??e.to)===(to.id??to));
     if(previousLaugh>=0)effects.splice(previousLaugh,1);
     f.travel=0;
     f.life=2050;
   }
   if(!effects.length&&!layer.isConnected){document.body.append(layer);requestAnimationFrame(paint)}
   if(effects.length>=24)effects.shift();
   // Immediate reactions must land before the next gesture can replace them.
   if(!f.travel)nextFrame=0;
   effects.push(f);
   return f;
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
