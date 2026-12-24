(()=>{
const styles=["Утро у реки","Закат у мельницы","Зимняя деревня","Яблоневый сад","Бали · рисовые террасы","По сезонам"];
const items=["Монстера","Аквариум","Кот","Кактус","Книги","Ёлка","Магнитофон","Пусто"];
// Paint each panorama once. Only its original numeric slot travels over the wire.
const landscapes = [];
const still=matchMedia("(prefers-reduced-motion: reduce)");
// Keep the path above the monitors, in the same coordinates as the cabin doors.
const doorstep=n=>48+(n%2)*2;
const pathY=56;
let catWalk;
window.catOutside=(delay=0)=>{
  const start=performance.now()+Math.max(0,delay);
  catWalk={room:me.room,start};
  if(rooms.length===1)Object.assign(catWalk,{target:-1,duration:5400});
};
window.catDestination=(room,start)=>{
  if(!catWalk||catWalk.target!=null||room<0||start<=Date.now())return;
  const now=performance.now();
  catWalk.start=Math.max(now,catWalk.start);
  catWalk.target=room===catWalk.room?-1:room;
  catWalk.duration=Math.max(1,Math.min(8000,start-Date.now()-(catWalk.start-now)));
  // A wide village has six visible plots. Keep the actual destination in view.
  const layer=document.querySelector(".studio .vistaLife");
  if(layer && room!==catWalk.room && !landscapes[+layer.dataset.sky]?.ids.includes(room)){
    layer.parentElement.style.backgroundImage="url("+landscape(+layer.dataset.sky)+")";
  }
};
function drawLife(layer,i,now){
  const scene=landscapes[i], c=layer.getContext("2d");
  c.clearRect(0,0,288,96);
  const t=still.matches?0:now/1000;
  const hover=document.querySelector("#nextHouse:hover,#prevHouse:hover");
  const hint=hover && scene.ids.indexOf(Number(hover.dataset.roomHint));
  if(hover && hint>=0){
    const x=scene.plots[hint]+7,y=doorstep(hint)-33;
    for(let n=0;n<5;n++){
      c.fillStyle="#492337";c.fillRect(x-5+n,y+n,11-n*2,2);
      c.fillStyle="#ffe99c";c.fillRect(x-4+n,y+n,9-n*2,1);
    }
  }
  const dot=(x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(Math.round(x),Math.round(y),w,h)};
  if(i===1){
    const x=scene.mx;
    for(let n=0;n<4;n++){
      const a=t*Math.PI/19+0.65+n*Math.PI/2;
      for(let j=1;j<=19;j++){
        const dx=x+j*Math.cos(a),dy=39+j*Math.sin(a);
        if(j>6)dot(dx-2*Math.sin(a),dy+2*Math.cos(a),3,3,"#a66449");
        dot(dx,dy,2,2,"#573145");
      }
    }
    dot(x-1,38,4,4,"#f4b855");
  }
  for(const [x,y] of scene.chimneys)for(let k=0;k<4;k++){
    const u=(t/12+x*.02+k*.25)%1;
    dot(x+10*u+Math.sin(7*u),y-19*u,2+Math.floor(u*6),2,"rgba(255,244,218,"+(.56*(1-u))+")");
  }
  if(i===2)for(let n=0;n<38;n++){
    const y=(n*31+t*(2+n%4))%96;
    dot((n*83+6*Math.sin(t*.33+n))%288,y,1,1,"#fff9e6aa");
  }
  if(!catWalk || still.matches || catWalk.room!==me.room)return;
  if(catWalk.target==null)return;
  const u=(now-catWalk.start)/catWalk.duration;
  if(u>=1){catWalk=null;return}
  if(u<0)return;
  const pos=scene.ids.indexOf(catWalk.target);
  const visiting=pos>=0;
  const door=visiting?scene.plots[pos]+13:296;
  const ground=doorstep(pos);
  const from=door<144?228:62;
  const step=Math.floor(t*5)%2;
  const ink="#432639",fur="#ff994c",cream="#ffe2a6";
  // Use exactly the five-by-ten opening painted by cottage().
  if(visiting && u>=.64){
    dot(door-2,ground-9,5,10,"#653843");
    dot(door-2,ground-8,5,9,"#ffcf78");
  }
  if(!visiting || u<.68){
    const x=Math.round(from+(door-from)*u/(visiting ? .68 : 1));
    c.save();
    c.translate(x,pathY);
    if(from<door)c.scale(-1,1);
    if(window.tabbyFrame){
      c.imageSmoothingEnabled=false;
      c.drawImage(window.tabbyFrame("walk",Math.floor(t*12)),-10,-10,20,13);
      c.restore();
      return;
    }
    dot(-5,1,10,1,"#3d263655");
    dot(-4,-4,8,5,ink);dot(-3,-3,6,3,fur);
    dot(-5,-6,5,5,ink);dot(-5,-7,1,1,ink);dot(-1,-7,1,1,ink);
    dot(-4,-5,3,3,"#ffbc74");dot(-4,-4,1,1,ink);
    dot(4,-6+step,2,5,ink);dot(4,-5+step,1,3,fur);dot(4,-6+step,1,1,cream);
    dot(-4+step,0,2,2,ink);dot(2-step,0,2,2,ink);
    c.restore();
    return;
  }
  // Turn away from the viewer and walk through the doorway without fading.
  const feet=Math.round(pathY+2+(ground-1-pathY-2)*Math.min(1,(u-.68)/.25));
  c.save();
  c.translate(door,feet);
  dot(-2,-6,5,6,ink);dot(-2,-7,1,1,ink);dot(2,-7,1,1,ink);
  dot(-1,-5,3,5,fur);dot(-2,-3,5,2,fur);
  dot(-2,-step,2,1,ink);dot(1,step-1,2,1,ink);
  const tail=step?1:-1;
  dot(0,-6,1,5,ink);dot(tail,-8,1,3,ink);
  dot(tail,-8,1,1,cream);dot(0,-4,1,1,"#be5838");
  c.restore();
  const closed=Math.round(5*Math.max(0,(u-.92)/.08));
  if(closed)dot(door+3-closed,ground-9,closed,10,"#803d39");
}
function attachLife(el,i,custom){
  let layer=el.querySelector(".vistaLife");
  if(custom){layer?.remove();return}
  if(!layer){
    layer=document.createElement("canvas");
    layer.width=288;layer.height=96;layer.className="vistaLife";
    layer.setAttribute("aria-hidden","true");el.append(layer);
  }
  layer.dataset.sky=i;
  drawLife(layer,i,performance.now());
}
setInterval(()=>{
  if(document.hidden||document.documentElement.classList.contains("visuals-off")||still.matches||document.querySelector("#town:not([hidden])"))return;
  const layer=document.querySelector("#popup[open] .vistaLife")||document.querySelector(".studio .vistaLife");
  if(layer && layer.getClientRects().length)drawLife(layer,+layer.dataset.sky,performance.now());
},200);

function landscape(i) {
  const ids=rooms.map((_,id)=>id).filter(id=>id!==me.room);
  if(ids.length>6){
    ids.splice(0,ids.length,...[-3,-2,-1,1,2,3].map(d=>(me.room+rooms.length+d)%rooms.length));
    const target=catWalk?.room===me.room?catWalk.target:null;
    if(target!=null && target>=0 && target!==me.room && rooms[target] && !ids.includes(target))ids[0]=target;
  }
  const lit=ids.map(id=>team.some(p=>p.room===id&&!p.offline));
  const stamp=ids.join()+":"+lit.join();
  if (landscapes[i]?.stamp===stamp) return landscapes[i].url;
  const canvas = document.createElement("canvas");
  canvas.width = 288; canvas.height = 96;
  const ctx = canvas.getContext("2d");
  const [sky,light,haze,hill,meadow,shade,tree,leaf,roof,wood] = [
    ["#739fc7","#ffe3ae","#acb6a1","#79a990","#93bf75","#42685b","#35685b","#649151","#bc5946","#e6a761"],
    ["#905c96","#ffb65e","#cc7560","#a55c61","#d3954d","#653b51","#563651","#9f5042","#763847","#c26e45"],
    ["#202253","#856eb1","#645b94","#4d5387","#9faede","#3c3764","#2d345f","#4c6291","#9eacd9","#865373"],
    ["#5d9bb5","#ffecd0","#a6b691","#7da579","#b2c96c","#494657","#326156","#628844","#a05359","#f1b779"],
    ["#459acc","#ffe4aa","#75afb0","#288a82","#81bb58","#273d4c","#145451","#469655","#c67738","#d88f54"]
  ][i];
  const box=(x,y,w,h,c)=>{ctx.fillStyle=c;ctx.fillRect(Math.round(x),Math.round(y),w,h)};
  const disc=(x,y,r,c)=>{
    for(let j=-r;j<=r;j++){
      const n=Math.floor(Math.sqrt(r*r-j*j));box(x-n,y+j,2*n+1,1,c);
    }
  };
  let seed=119+i;
  const rand=n=>Math.floor((seed=seed*16807%2147483647)/2147483647*n);
  box(0,0,288,96,sky);
  const sun=[91,177,116,174][i];
  disc(sun,i===1?29:22,9,"#fff4c2");
  if(i===2){
    disc(sun+4,19,8,"#514880");
    for(let n=0;n<65;n++)box(rand(288),rand(44),1,1,"#fff2cd");
  }else{
    for(let n=0;n<9;n++){
      const x=rand(255),y=14+rand(27);
      box(x,y,28,2,light);box(x+6,y-2,14,2,light);box(x+10,y-4,6,2,light);
    }
    for(let n=0;n<4;n++){
      const x=125+rand(29),y=26+rand(9);
      box(x,y,2,1,shade);box(x+2,y+1,1,1,shade);box(x+3,y,2,1,shade);
    }
  }
  for(let x=0;x<288;x+=2){
    box(x,33+6*Math.cos(x*Math.PI/48+i),2,55,haze);
    box(x,41+4*Math.sin(x*Math.PI/36),2,50,hill);
  }
  box(0,47,288,49,meadow);
  for(let n=0;n<130;n++)box(rand(288),48+rand(48),2+rand(6),1,n%2?hill:light);
  function pine(x,y,h){
    box(x-1,y-h,2,h,shade);
    for(let a=0;a<3;a++)for(let b=0;b<6;b++){
      const w=a+Math.floor(b*.8);
      box(x-w,y-h+a*4+b,w*2+1,1,tree);
      box(x-w,y-h+a*4+b,w,1,i===2&&b<3?"#d2daff":leaf);
    }
  }
  if(i===4){
    for(let n=0;n<36;n++)box(185-n*2,18+n,4+n*4,1,n<5?"#c0dace":"#49959a");
    for(let x=0;x<288;x+=2){
      const offset=4*Math.sin(x*Math.PI/72);
      for(let j=0;j<6;j++){
        const y=45+offset+j*7;
        box(x,y,2,7,j%2?"#72aa47":"#96c257");box(x,y,2,2,"#347656");box(x,y+2,2,1,"#b8d85c");
      }
    }
  }else for(let x=1;x<286;x+=5+rand(8))pine(x,46+rand(5),15+rand(10));
  const chimneys=[];
  function cottage(x,y,n){
    const glow=lit[n], trim=["#bc564c","#419181","#7760a0","#4676a4","#b77946","#8a5465"][ids[n]%6];
    const tiles=i===2?"#e5e9ff":trim;
    if(glow)chimneys.push([x+21,y-24]);
    box(x-3,y,35,2,hill);box(x,y-13,28,14,shade);
    for(let j=0;j<6;j++)box(x+1,y-12+j*2,26,1,wood);
    box(x+19,y-23,4,9,shade);
    for(let j=0;j<10;j++){
      box(x+6-j,y-23+j,16+2*j,2,shade);
      box(x+7-j,y-23+j,14+2*j,1,tiles);
      if(j%3===2)box(x+10,y-23+j,9,1,shade+"55");
      box(x+7-j,y-23+j,2,1,light);
    }
    // Front gable, attic, carved eaves and shutters.
    for(let j=0;j<11;j++){
      box(x+7-j,y-25+j,2*j+1,1,shade);
      if(j>1)box(x+8-j,y-24+j,2*j-1,1,wood);
      box(x+6-j,y-25+j,2,1,light);
      box(x+8+j,y-25+j,2,1,light);
    }
    box(x+5,y-19,5,5,shade);box(x+6,y-18,3,3,glow?"#ffd478":tree);
    box(x-1,y-14,30,1,tiles);box(x+18,y-24,6,2,shade);
    for(const k of [3,18]){
      box(x+k-2,y-11,11,8,trim);box(x+k-1,y-3,9,1,light);
      box(x+k,y-11,7,8,shade);
      box(x+k+1,y-10,5,6,glow?"#ffd673":"#303253");box(x+k+3,y-10,1,6,shade);box(x+k,y-8,6,1,shade);if(glow){box(x+k+1,y-6,5,2,"#fff4ad");box(x+k-2,y-13,11,12,"#ffc94430");}
    }
    box(x+11,y-9,5,10,shade);box(x+14,y-5,1,1,light);
  }
  const plots=[[],[199],[59,199],[51,131,201],[45,123,162,207],[40,76,138,174,210],[34,68,132,162,192,222]][ids.length];
  plots.forEach((x,n)=>cottage(x,doorstep(n),n));
  if(i===0){
    for(let y=0;y<28;y++){
      const x=118+23*Math.sin(y/7);box(x-y,61+y,17+2*y,1,"#629fb5");
      box(x+rand(12),61+y,rand(9),1,"#bde6da");
    }
    box(94,71,77,4,shade);box(94,70,77,2,wood);
    for(let x=97;x<171;x+=14)box(x,66,2,12,shade);
    box(96,66,74,1,wood);
  }
  if(i===1){
    const mx=ids.length>=5?116:101;
    for(let j=0;j<31;j++)box(mx-5-(j>>3),36+j,11+2*(j>>3),1,wood);
    for(let j=0;j<9;j++)box(mx-j,29+j,2*j+1,1,roof);
    box(mx-2,51,5,8,shade);box(mx-1,52,3,6,light);
    box(mx-9,46,19,2,shade);
  }
  if(i===3)for(const x of [28,112,253,272]){
    box(x-2,41,5,35,shade);
    for(const dx of [-8,8,0]){
      const y=dx?47:38;
      disc(x+dx,y,12,tree);disc(x+dx-2,y-3,10,leaf);
      for(let n=0;n<16;n++)box(x+dx-8+rand(15),y-10+rand(15),2,2,n%2?"#ffc3cd":"#fff1da");
    }
  }
  if(i===4)for(const x of [22,89,201,263]){
    const h=x===89?34:27;
    for(let j=0;j<43;j++)box(x+6*Math.sin(j/14),h+j,3,2,j%4?shade:wood);
    for(const dir of [-1,1])for(let n=0;n<3;n++)for(let j=0;j<19;j++){
      const y=h+(n-1)*j*.68+j*j*.045-5*Math.sin(j/7);
      box(x+dir*j,y,2,j%3?4:6,tree);box(x+dir*j,y-1,2,2,leaf);
    }
    box(x,h+3,4,4,wood);
  }else for(const x of [15,25,253,272,282])pine(x,82,30+rand(17));
  for(let x=0;x<288;x+=9){box(x,81,3,14,shade);box(x,81,3,2,i===2?light:wood)}
  box(0,85,288,2,shade);box(0,91,288,2,shade);
  const url=canvas.toDataURL();
  landscapes[i]={stamp,canvas,chimneys,url,ids,plots,mx:ids.length>=5?116:101};
  return url;
}
const inventoryKey="efir.workshop.rooms.v1";
let furniture=[],backup,officeTitle="Наш офис";
window.remapFurniture=layouts=>{furniture=layouts};
window.setVillageTitle = title => { if (title) officeTitle = title; };
function layout(i){
  return furniture[i]??={sky:furniture[0]?.sky??5,left:[0,1,2][i%3],right:6};
}
function sprite(id){
  const ink="#232e42",cream="#ffefc4",yellow="#ffbd58",teal="#6ad3bd",red="#ff775f";
  const r=(x,y,w,h,c=ink)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}"/>`;
  let art=r(3,30,34,2,"#733d4533");
  if(id===6){
    art+=r(8,6,24,7)+r(10,8,20,5,"#db9661")+r(12,9,16,5)+r(4,10,5,3)+r(32,10,4,3)+r(1,12,38,18)+r(3,14,34,14,yellow)+r(3,26,34,2,"#d97847")+r(14,15,12,5)+r(15,16,10,2,teal)+r(20,15,1,4,red)+r(14,21,12,6)+r(15,22,10,4,"#8992a3")+r(16,23,8,2)+r(17,23,2,2,cream)+r(21,23,2,2,cream)+r(31,11,3,1,red);
    for(const x of [4,27])art+='<g class="woofer">'+r(x,18,9,6)+r(x+1,16,7,10)+r(x+2,18,5,6,"#53617b")+r(x+3,19,3,4)+r(x+3,19,1,1,cream)+'</g>';
    art+='<g class="vibes" fill="none" stroke="currentColor" stroke-width="1.3"><path d="M0 17h-1v2h-1v4h1v2h1M40 17h1v2h1v4h-1v2h-1"/><path d="M-3 15h-1v2h-1v2h-1v4h1v2h1v2h1M43 15h1v2h1v2h1v4h-1v2h-1v2h-1"/></g>';
    art+='<g class="notes"><path fill="#253448" d="M33 8V2h6v5h-3V5h2V4h-4v5h-3V7h2zM3 7V2h4v2H4v5H1V7z"/></g>';
  }else if(id===1){
    art+=r(2,9,36,22)+r(4,11,32,16,"#80e2e8")+r(4,17,32,10,"#39afcd")+r(4,25,32,2,yellow)+r(5,12,29,1,cream)+r(8,19,2,6,"#19806f")+r(10,17,2,6,"#28a580")+r(30,21,2,4,"#378059")+r(26,14,2,2,cream)+r(24,17,1,1,cream)+r(14,17,3,5,red)+r(17,18,9,4,red)+r(18,17,6,6,yellow)+r(22,18,2,2)+r(6,29,28,1,"#485678");
  }else if(id===2){
    art+=r(5,26,30,4)+r(7,20,25,9)+r(8,17,17,11,"#ef9b52")+r(16,12,17,14)+r(16,8,4,6)+r(29,8,4,6)+r(18,14,13,10,yellow)+r(19,18,3,1)+r(27,18,3,1)+r(24,20,2,1)+r(20,22,9,2,cream)+r(3,23,13,5)+r(4,24,11,3,yellow)+r(6,24,2,3,"#bd6639")+r(11,24,2,3,"#bd6639")+r(18,26,13,2,cream);
  }else if(id===4){
    [teal,red,cream].forEach((c,j)=>{const x=3+j%2*4,y=25-j*5;art+=r(x,y,29,6)+r(x+1,y+1,27,4,c)+r(x+6,y+2,21,2,cream)});
    art+=r(13,7,12,8)+r(25,8,4,5)+r(14,8,10,6,cream)+r(16,10,1,2)+r(21,10,1,2);
  }else if(id!==7){
    art+=r(12,21,16,10)+r(14,22,12,8,"#e17d57")+r(10,20,20,5)+r(11,21,18,2,cream);
    if(id===5){
      for(let j=0;j<5;j++)art+=r(17-j*2,4+j*3,6+4*j,5)+r(18-j*2,5+j*3,4+4*j,3,"#369572")+r(19+(j%2?j:-j),6+j*3,2,2,j%2?yellow:red);
      art+=r(19,0,2,5,yellow)+r(17,2,6,2,yellow);
    }else if(id===3){
      art+=r(16,4,8,17)+r(18,5,4,15,teal)+r(9,10,5,8)+r(12,15,6,3)+r(23,12,7,3)+r(27,8,4,6)+r(19,3,4,4,red)+r(18,10,1,2)+r(21,10,1,2);
    }else{
      art+=r(19,8,2,13);
      for(const [x,y,c] of [[5,10,"#53ab71"],[16,1,"#8ac760"],[24,7,"#47a982"],[14,10,"#60c289"]])art+=r(x,y+2,12,7)+r(x+2,y,8,11)+r(x+1,y+3,10,5,c)+r(x+3,y+1,6,9,c)+r(x+5,y+2,1,6,"#247059");
    }
  }
  return '<svg class="toy" viewBox="0 0 40 32" shape-rendering="crispEdges" aria-hidden="true">'+(id===7?'':art)+'</svg>';
}
const chestArt='<svg class="toy" viewBox="0 0 40 32" shape-rendering="crispEdges" aria-hidden="true"><path fill="#352c39" d="M3 9h3V6h28v3h3v20H3z"/><path fill="#af5941" d="M5 10h3V8h24v2h3v6H5zm0 8h30v9H5z"/><path fill="#ef9355" d="M6 11h28v3H6zm1 8h26v3H7z"/><path fill="#ffd47a" d="M8 8h3v8H8zm21 0h3v8h-3zM8 18h3v9H8zm21 0h3v9h-3zM16 14h8v8h-8z"/><path fill="#392f43" d="M19 16h2v4h-2z"/><path fill="#fff3ac" d="M4 1h2v6H4zM2 3h6v2H2zm32-2h2v4h-2z"/></svg>';
const promptText="Преврати предмет или питомца с приложенного фото в маленький предмет для пиксельного офиса. Сохрани узнаваемую позу, окрас и особые приметы. Один объект целиком, вид спереди с чуть видимой верхней гранью, как на столе. Пиксель-арт 48 × 48, тёмный ступенчатый контур, 8–12 цветов, свет сверху слева. Прозрачный фон PNG, без текста, рамок, пола, людей и декора. Центрируй объект, оставь по краям 2 пикселя.";
function dayKey(){const d=new Date();return d.toDateString()}
function turnDuck(obj){
  if(obj && (obj.id===100 || obj.id===600 || (obj.id>=1100 && obj.id<1484 && (obj.id-1100)%3===1)))
    obj.duckRight=Math.random()<0.5;
  return obj;
}
function placed(id,x=50,y=65){return turnDuck({id,x,y})}
let library=[],dragging=null,previousRoom=-1;
const basketEnabled=false;
// These belong to each room, independent of the daily toy allocation.
const roomTools=[112,106,110,109,6,199];
const lampAvailable=!!globalThis.createEvening||document.documentElement.dataset.studio==="office";
function ensure(d){
  if(d.spent?.some(id=>roomTools.includes(id)))
    d.spent=d.spent.filter(id=>!roomTools.includes(id));
  if(d.objects?.some(o=>o.id===600))d.objects=d.objects.filter(o=>o.id!==600);
  if(d.slots?.includes(600))d.slots=d.slots.map(id=>id===600?null:id);
  if(!basketEnabled){
    if(d.objects?.some(o=>o.id===113))d.objects=d.objects.filter(o=>o.id!==113);
    if(d.slots?.includes(113))d.slots=d.slots.map(id=>id===113?null:id);
  }
  if(!d.objects)d.objects=[d.left,d.right].flatMap((id,k)=>id<6?[placed(id,k?78:13,65)]:[]);
  if(d.day&&d.day!==dayKey()){d.objects=[];delete d.tapeX;delete d.tapeY;}
  if(new Set(d.objects.map(o=>o.id)).size!==d.objects.length)d.objects=[...new Map(d.objects.map(o=>[o.id,o])).values()];
  for(const item of d.objects)if(item.id===101||item.id===108)delete item.magic;
  if(!d.lampReady && lampAvailable){
    d.lampReady=true;
    const a=d.slots??=[];
    if(!d.objects.some(o=>o.id===111)&&a[7]==null&&a[6]!==110&&!window.breakClockOccupies?.(6)){
      d.objects.push(placed(111,90,60));
      a[7]=111;
    }
  }
  d.day=dayKey();
  return d;
}
const collectibles=[
  ["Резиновый утёнок",[
    "   ####", "  #yyyy#", " #ywy#yy#", " #yyy#yy#", "##oyyyyy#    ##", "#oooyyy#####yy#", " ###yyyyyyyyyy#", "  #yyyyoooyyy#", "  #yyyyyyyyo#", "   #ooooooo#", "    #######"]],
  ["Гриб-мухомор",[
    "     #####","   ##rrwwr##","  #wwrrwwrrr#"," #rwwrrrrrwwr#"," #rrrrwwrrwwr#","#rwwrrwwrrrrrr#","#rwwrrrrrrrwwr#"," #ror#####ror#","  ###wcccw###","    #c#c#c#","    #ccccc#","   #wcccccw#","    #######"]],
  ["Игровая приставка",[
    "   #########","  #wwwwwwwws#","  #w#######s#","  #w#gtttg#s#","  #w#tggtt#s#","  #w#ttggt#s#","  #w#######s#","  #wwwwwwwws#","  #ww#wwwwrs#","  #w###wwrws#","  #ww#wwwwws#","  #wwwwssws#","  #sssssss#","   #######"]],
  ["Лава-лампа",[
    "     #####","     #sss#","     #####","     #ppr#","    #pprrp#","    #wpppp#","    #wppyp#","   #pwpyypp#","   #ppryppp#","   #prrppyp#","   #orryyyy#","    #######","    #sssss#","   #wwsssss#","   #########"]],
  ["Пончик",[
    "    #######","  ##ppwpppp##"," #pwpprppywpp#"," #prpp###ppyp#","#ppyp#   #pppp#","#pwpp#   #prwp#","#ppprp###ppppp#","#opwppppwyppop#"," #ooppypopooo#"," #booooooooob#","  ##bbbbbbb##","    #######"]],
  ["Привидение",[
    "     #####","   ##wwwww##","  #wwwwwwwww#","  #wwwwwwwww#","  #ww##w##ww#","  #ww##w##ww#","##wpwwwwwwwpw##","#wwwwwwwwwwwww#"," ##wwwwwwwww##","  #wwwwwwwww#","  #wwswwwwws#","  #ws#swws#s#","   ##  ##  #"]],
  ["Фотоаппарат",[
    "     #####"," ## #sssss#","###############","#wwwwwwwwwyyys#","#www#####wwwss#","#ss#ttttt#ssss#","###ttwwggt#####","#s#twggggt#sss#","#s#tgggggt#sss#","#ss#ttttt#ssss#","#www#####wwwss#","###############"]],
  ["Коробка лапши",[
    "           # #","          # #","         # #","        # #","  ###########"," #yyyyoyyyyoy#","###############","#wwwwwwwwwwwww#"," #rrrwwwwwrrr#"," #rrwwrrrwwrr#"," #rrwwrrrwwrr#","  #rrwwwwwrr#","  #wwwwwwwss#","   #########"]],
  ["Бонсай",[
    "      ####","    ##lllg##","   #llllgggg#","    ##gggg##","  ##  #b##  ##"," #ll##bb# ##ll#","#llggg#bb#llggg#"," #ggg# #b##ggg#","  ### #bb# ###","     #bb#","   ##bbb##","  ###########","  #ttttttttt#","   #ggggggg#","    #######"]],
  ["Будильник",[
    "  ###     ###"," #rrr#   #rrr#","#rrr#######rrr#"," ##rrwwwwwrr##","  #rww#wwwwr#"," #rwww#wwwwwr#"," #rwww#wwwwwr#"," #rw#ww###wwr#"," #rwwwwwwwwwr#","  #rwwwwwwwr#","   #rrwwwrr#","    #######","   ##     ##"]]
];
function collectible(id){
  if(id===112)return printerArt();
  if(id===111)return `<svg class="toy" viewBox="-4 0 40 32" shape-rendering="crispEdges" aria-hidden="true">
    <path fill="#291f36" d="M13 1h6v2h5v5h2v5h2v7h-5v6h-2v-6h-2v7h6v5H7v-5h6v-7H4v-7h2V8h2V3h5z"/>
    <path fill="#ce7145" d="M15 2h2v25h-2zM9 28h14v2H9z"/>
    <path fill="#ffcf67" d="M10 5h12v5h2v5h2v3H6v-3h2v-5h2zM21 21h2v3h-2z"/>
    <path fill="#ad4835" d="M10 5h12v2H10zM6 15h20v2H6z"/>
    <path fill="#fff7bf" d="M11 8h3v6h-3zM7 17h18v1H7z"/>
  </svg>`;
  const colors={"#":"#262b41",w:"#fff9ec",s:"#9daac1",y:"#ffdb58",o:"#f79940",r:"#fa6455",p:"#f69cce",c:"#ffe3ae",b:"#955644",t:"#79dfce",g:"#2d766b",l:"#84c95c"};
  const rows=collectibles[id-100][1];
  const pixels=rows.map((row,y)=>[...row].map((c,x)=>c===" "?"":'<rect x="'+(x+2)+'" y="'+(y+15-rows.length)+'" width="1" height="1" fill="'+colors[c]+'"/>').join("")).join("");
  return '<svg class="toy" viewBox="0 0 20 16" shape-rendering="crispEdges" aria-hidden="true">'+pixels+'</svg>';
}
if(collectibles.length===13)collectibles.push([document.documentElement.lang==="en"?"Wastebasket":"Корзина",[
  "  ############",
  " #wttttttttttg#",
  " #g##########g#",
  " #wttttttttttg#",
  "  #gggggggggg#",
  "  #wtgtggtgtg#",
  "  #wtgtggtgtg#",
  "  #wtgtggtgtg#",
  "  #wtgtggtgtg#",
  "   #tgtggtgg#",
  "   #tgtggtgg#",
  "   #gggggggg#",
  "    ########"
]]);
function wastebasketAt(e,source,drag){
  if(!basketEnabled)return null;
  const bin=document.querySelector('.playmat .placed[data-prop="113"]:not(.onRack)');
  if(!bin||bin===source||source.matches(".tape,.boardProp,.inGame"))return null;
  const b=bin.getBoundingClientRect();
  const dx=Math.abs(e.clientX-b.left-b.width/2);
  const dy=Math.abs(e.clientY-b.top-b.height/2);
  const inside=dx<=b.width/2&&dy<=b.height/2;
  if(drag){
    const near=dx<=b.width/2+32&&dy<=b.height/2+32;
    if(drag.openBin!==bin&&near){
      drag.openBin=bin;
      bin.classList.add("binOpen");
    }else if(!near)closeBasket(drag);
    bin.classList.toggle("binTarget",inside);
  }
  return inside?bin:null;
}
function closeBasket(drag){
  drag.openBin?.classList.remove("binOpen","binTarget");
  drag.openBin=null;
}
function personalId(id){
  return Number.isInteger(id)&&id>=8&&id<8+library.length&&!isPrint(library[id-8]);
}
// Old snapshots could hold the same library item in several houses.
function uniquePersonalItems(){
  const used=new Set();
  for(const d of furniture){
    if(!d?.objects)continue;
    const here=new Set();
    d.objects=d.objects.filter(o=>{
      if(!personalId(o.id))return true;
      if(used.has(o.id))return false;
      used.add(o.id);here.add(o.id);return true;
    });
    if(d.slots)d.slots=d.slots.map(id=>personalId(id)&&!here.delete(id)?null:id);
  }
}
function stock(){
  const d=ensure(layout(me.room));
  const taken=new Set(d.objects.map(o=>o.id));
  for(const room of furniture){
    if(room?.day && room.day!==d.day)continue;
    for(const o of room?.objects??[])if(personalId(o.id))taken.add(o.id);
    for(const id of room?.spent??[])if(personalId(id))taken.add(id);
  }
  const ids=[...(d.deckState==="stored"?[6]:[]),...library.flatMap((item,i)=>!personalId(i+8)||(typeof ownToy==="function"&&!ownToy(item))?[]:[8+i]).reverse(),0,1,2,3,4,5,...collectibles.map((_,i)=>100+i)];
  // Featured and daily items may also be in the regular catalogue.
  return [...new Set(ids)].filter(id=>(basketEnabled||id!==113)&&(lampAvailable||id!==111)).filter(id=>!taken.has(id));
}

function itemName(id){return id>=100?collectibles[id-100][0]:id<=6?items[id]:library[id-8]?.title||"Предмет"}
function art(id){return id>=100?collectible(id):id<=6?sprite(id):'<img draggable="false" alt="" src="'+library[id-8].url+'">'}
function guest(){return me.room===1&&!layout(1).deckState}
function storeDeck(){
  const d=layout(me.room);
  if(hostRoom===me.room)hostRoom=-1;
  if(playing===me.room)stopTrack();
  d.deckState="stored";
  delete d.tapeX;delete d.tapeY;
  saveRooms();renderDecor();
  notice("Магнитофон в сундуке. В кабинете тишина.");
}
function seasonSky(){
  return [2,3,0,1][Math.floor(((new Date().getUTCMonth()+1)%12)/3)];
}
const personalKey=()=>"bipovo.window.v1."+(window.vistaProfile||window.boardTown||"preview");
function personalView(){
  try{
    const v=JSON.parse(localStorage.getItem(personalKey()));
    if(Number.isInteger(v?.sky)&&styles[v.sky]&&(!v.picture||/^data:image\/(png|webp);base64,[A-Za-z0-9+/=]+$/.test(v.picture)))return v;
  }catch{}
}
function villageView(){
  const first=layout(0);
  // Old saves had a different sky per room. Use the seasonal default for those.
  if(!first.picture && rooms.some((_,n)=>layout(n).sky!==first.sky))return {sky:5};
  return first;
}
function currentView(){
  const choice=personalView()||villageView();
  return {picture:choice.picture,sky:choice.sky===5?seasonSky():choice.sky};
}
let paintedLayout;
window.refreshRoomDecor=()=>{
  // Presence updates must not detach the captured pointer or a live animation.
  if(paintedLayout===layout(me.room) && previousRoom===me.room &&
     document.querySelector(".studio .deskTray") && paintedLayout.day===dayKey()){
    // Occupancy changes affect the neighbouring windows, not the table.
    const view=document.querySelector(".studio .view.villageView");
    if(view){
      const sky=currentView().sky;
      view.style.backgroundImage="url("+landscape(sky)+")";
    }
    return;
  }
  renderDecor();
};
function renderDecor(){
  if(dragging)clearItemDrag();
  hideChest();
  const d=ensure(layout(me.room)),view=document.querySelector(".studio .view");
  paintedLayout=d;
  if(previousRoom!==me.room){
    if(previousRoom===1)stopTrack();
    previousRoom=me.room;
  }
  const vista=currentView();
  view.classList.add("photo");
  view.classList.toggle("villageView",!vista.picture);
  view.style.backgroundImage="url("+(vista.picture||landscape(vista.sky))+")";

  attachLife(view,vista.sky,vista.picture);
  if(!document.querySelector(".skyEdit"))view.parentElement.insertAdjacentHTML("beforeend",btn("landscape",'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8" cy="9" r="1"/><path d="m3 17 5-5 4 4 4-6 5 7"/></svg>',"skyEdit",'title="Изменить вид из окна" aria-label="Изменить вид из окна"'));
  document.querySelector(".studio .deskTray .football")?.cancelAim?.();
  document.querySelectorAll(".studio .deskTray").forEach(x=>x.remove());
  view.parentElement.insertAdjacentHTML("beforeend",'<div class="deskTray">'+
    btn("furnish",chestArt+chestOpen,"chest",'aria-label="Открыть сундук"')+
    '<div class="playmat">'+d.objects.map(({id,x,y},i)=>'<button class="placed" data-object="'+i+'" style="left:'+x+'%;top:'+y+'%" title="'+esc(itemName(id))+' · Перетащи в сундук, чтобы убрать" aria-label="'+esc(itemName(id))+'">'+art(id)+'</button>').join("")+'</div>'+
    (d.deckState==="stored"?"":btn("deck",sprite(6)+(guest()?'<span>♫ Матвей</span>':""),"tape"+(guest()?" liveDeck":""),'aria-label="Магнитофон" title="Открыть магнитофон · В сундук — выключить для всех"'))+'</div>');
  if(d.deckState!=="stored"&&d.tapeX!=null)positionDeck(document.querySelector(".tape"),d.tapeX,d.tapeY??75);
  mixMusic();
}
const chestOpen='<svg class="toy opened" viewBox="0 0 40 32" shape-rendering="crispEdges" aria-hidden="true"><path fill="#352c39" d="M5 2h30v3h2v24H3V5h2z"/><path fill="#da8346" d="M5 5h30v9H5z"/><path fill="#6c3740" d="M7 6h26v6H7z"/><path fill="#ffdb74" d="M6 14h28v5H6zM17 8h6v6h-6z"/><path fill="#fff3ac" d="M10 6h2v8h-2zM7 9h8v2H7zm21 1h2v6h-2zm-2 2h6v2h-6z"/><path fill="#ae5941" d="M5 19h30v8H5z"/><path fill="#ffbb57" d="M8 19h3v8H8zm21 0h3v8h-3zm-13 0h8v4h-8z"/></svg>';
const scenePrompt="Преврати приложенную фотографию в панорамный пиксельный пейзаж для фона виртуального офиса. Сохрани узнаваемые дома, рельеф, освещение и погоду. Кадр 4:1, без оконной рамы, стекла, интерьера и текста. Ретро 16-bit pixel art, крупные чёткие пиксели, без размытия. Главные детали размести в средней полосе, оставь спокойные участки сверху и снизу под статусы и компьютеры. Не добавляй людей, адреса и номера. Выдай только изображение.";
function copyBox(text){
  return '<div class="copyBox"><textarea id="toyPrompt" aria-label="Промпт" rows="6" readonly>'+esc(text)+'</textarea>'+btn("copyToy",icon("duplicate"),"copyIcon",'title="Скопировать промпт" aria-label="Скопировать промпт"')+'<span role="status"></span></div>';
}
const galleryKey="efir.workshop.views";
function gallery(){
  try{return JSON.parse(localStorage.getItem(galleryKey)||"[]").filter(v=>typeof v.title==="string"&&/^data:image\/(webp|png);base64,[A-Za-z0-9+/=]+$/.test(v.url))}
  catch{return []}
}
let pull=null;
function hideChest(){
  if(pull?.contact)window.tableContact?.cancelPull(pull);
  pull?.ghost?.remove();
  pull=null;
  document.querySelector(".deskTray")?.classList.remove("readyDrop");
  document.querySelector(".chest")?.setAttribute("aria-expanded","false");
  $("chestBox")?.remove();
}
function alignChest(){
  const box=$("chestBox"),anchor=document.querySelector(".chest");
  if(!box||!anchor)return;
  const r=anchor.getBoundingClientRect();
  const left=Math.max(6,Math.min(innerWidth-box.offsetWidth-6,r.left));
  box.style.left=left+"px";
  box.style.setProperty("--tail",r.left+r.width/2-left+"px");
  box.querySelector(".toys").style.maxHeight=Math.max(60,Math.min(230,r.top-72))+"px";
  box.style.top=Math.max(5,r.top-box.offsetHeight-11)+"px";
}
function furnish(){
  if($("chestBox")){hideChest();return}
  if($("popup").open)close();
  const anchor=document.querySelector(".chest");
  if(!anchor)return;
  if(anchor.getBoundingClientRect().top<170)anchor.scrollIntoView({block:"center"});
  anchor.setAttribute("aria-expanded","true");
  anchor.setAttribute("aria-controls","chestBox");
  const box=document.createElement("section");
  box.id="chestBox";box.setAttribute("aria-label","Сундук");
  box.innerHTML='<div class="chestHead"><b>Сундук</b>'+btn("customToy",icon("plus")+"Свой предмет","addGift")+
    '<button aria-label="Закрыть сундук" class="foldChest">'+icon("close")+'</button></div><div class="toys">'+
    stock().map(id=>btn("toy:"+id,art(id),"",'title="'+esc(itemName(id))+'" aria-label="'+esc(itemName(id))+'"')).join("")+'</div>';
  document.body.append(box);alignChest();
  box.querySelector(".foldChest").onclick=hideChest;
  box.onpointerdown=e=>{
    const el=e.target.closest('[data-act^="toy:"]');
    if(!el||pull||e.button!==0||!e.isPrimary)return;
    el.setPointerCapture(e.pointerId);
    pull={el,id:Number(el.dataset.act.split(":")[1]),p:e.pointerId,x:e.clientX,y:e.clientY};
  };
  box.onpointermove=e=>{
    if(!pull||pull.p!==e.pointerId)return;
    if(!pull.ghost){
      if(Math.hypot(e.clientX-pull.x,e.clientY-pull.y)<5)return;
      const ghost=document.createElement("div");
      ghost.id="toyGhost";ghost.innerHTML=art(pull.id);
      document.body.append(ghost);pull.ghost=ghost;
      box.classList.add("pulling");
    }
    const point=dropPoint(e);
    pull.ghost.classList.toggle("valid",!!point);
    const preview=window.tableContact?.preview(pull,layout(me.room),point);
    document.querySelector(".deskTray").classList.toggle("readyDrop",!!point);
    pull.ghost.style.left=(preview?.x??e.clientX)+"px";pull.ghost.style.top=(preview?.y??e.clientY)+"px";
  };
  box.onpointerup=e=>{
    if(!pull||pull.p!==e.pointerId)return;
    const {id,ghost}=pull;
    if(!ghost){pull=null;return}
    suppressDropClick(e);
    const point=dropPoint(e);
    if(point&&pull.contact)point.contact=pull.contact;
    if(point&&point.slot==null&&typeof sinkIntoCrater==="function"&&sinkIntoCrater(id,ghost))return;
    hideChest();
    if(point)addToy(id,point);
    else furnish();
  };
  box.onpointercancel=hideChest;
}
window.clockTable={positionDeck,dropPoint};
function positionDeck(el,x,y){
  el.style.left="clamp(var(--deck-min,120px), "+x+"%, calc(100% - 40px))";
  el.style.top="calc(var(--mat-top,28px) + "+y/100+" * (100% - var(--mat-top,28px) - var(--mat-bottom,39px)))";
  el.style.transform="translate(-50%,-50%)";
  el.style.bottom="auto";
}
function dropPoint(e){
  const desk=document.querySelector(".deskTray").getBoundingClientRect();
  const mat=document.querySelector(".playmat").getBoundingClientRect();
  const chest=document.querySelector(".chest").getBoundingClientRect();
  if(e.clientY<desk.top||e.clientY>desk.bottom||e.clientX<desk.left||e.clientX>desk.right)return null;
  if(e.clientX<=chest.right&&e.clientX>=chest.left&&e.clientY>=chest.top&&e.clientY<=chest.bottom)return null;
  return BipovoCabin.placement({x:e.clientX,y:e.clientY},mat,desk,chest);
}
window.addEventListener("resize",alignChest);
window.addEventListener("scroll",alignChest);
window.addEventListener("blur",hideChest);
document.addEventListener("pointerdown",e=>{
  if(!e.target.closest("#chestBox,.chest"))hideChest();
},true);
document.addEventListener("keydown",e=>{
  if(e.key==="Escape"&&$("chestBox")){hideChest();document.querySelector(".chest")?.focus()}
});

function scenery(){
  const own=personalView(), common=villageView(), d=own||common;
  show("Вид из окна",'<div class="panorama" id="skySample"></div>'+
    '<label class="field skyField">Пейзаж<select id="skyList"></select></label>'+
    '<label class="loadSong">Выбрать картинку<input id="sceneFile" type="file" accept="image/png,image/webp,image/jpeg" hidden></label>'+
    '<p id="sceneHint" class="hint">Без личной настройки вид одинаковый во всех избах.</p>'+
    '<details class="promptBox"><summary>Промпт для своей фотографии</summary>'+copyBox(scenePrompt)+'</details>'+
    '<div class="actions">'+btn("close","Закрыть")+'<button id="sharedSky" disabled>Для всей деревни</button><button class="primary" id="applySky" disabled>Только мне</button></div>');
  $("popup").classList.add("atelier");
  const sample=$("skySample"),apply=$("applySky"),input=$("sceneFile");
  const list=$("skyList"),photos=gallery(),shared=$("sharedSky");
  if(own){
    const reset=document.createElement("button");
    reset.textContent="Вернуть вид деревни";
    reset.id="resetSky";
    $("sceneHint").after(reset);
    reset.onclick=()=>{localStorage.removeItem(personalKey());close();renderDecor()};
  }
  if(d.picture&&!photos.some(x=>x.url===d.picture))photos.unshift({url:d.picture,title:"Фон деревни"});
  styles.forEach((name,i)=>list.add(new Option(name,String(i))));
  photos.forEach((p,i)=>list.add(new Option(p.title,String(i+styles.length))));
  list.selectedIndex=d.picture?styles.length+photos.findIndex(x=>x.url===d.picture):d.sky;
  let picture=d.picture,sky=d.sky,seq=0;
  function preview(url,sky){
    if(sky===5)sky=seasonSky();
    sample.style.backgroundImage="url("+(url||landscape(sky))+")";
    sample.classList.toggle("villageView",!url);
    attachLife(sample,sky,url);
  }
  preview(d.picture,d.sky);
  list.onchange=()=>{
    seq++;
    const i=list.selectedIndex;
    picture=photos[i-styles.length]?.url;
    if(!picture)sky=i;
    input.value="";preview(picture,sky);
    apply.disabled=false;shared.disabled=picture===common.picture&&sky===common.sky;
    $("sceneHint").textContent="Можно изменить вид только у себя или во всей деревне.";
  };
  input.onchange=async()=>{
    const f=input.files[0];if(!f)return;const ticket=++seq;
    shared.disabled=apply.disabled=true;
    try{
      if(!["image/jpeg","image/png","image/webp"].includes(f.type)||f.size>12000000)throw Error();
      const img=await createImageBitmap(f);
      if(ticket!==seq||!apply.isConnected){img.close();return}
      const c=document.createElement("canvas");c.width=320;c.height=80;
      const scale=Math.max(320/img.width,80/img.height),w=scale*img.width,h=scale*img.height;
      c.getContext("2d").drawImage(img,(320-w)/2,(80-h)/2,w,h);img.close();
      picture=c.toDataURL("image/webp",.93);
      preview(picture);shared.disabled=apply.disabled=false;
      $("sceneHint").textContent="«Для всей деревни» покажет фото всем участникам.";
      let i=photos.findIndex(x=>x.url===picture);
      if(i<0){i=photos.length;const title=f.name.replace(/\.[^.]*$/,"").slice(0,42)||"Мой фон";
        photos.push({title,url:picture});list.add(new Option(title,String(styles.length+i)))}
      list.selectedIndex=styles.length+i;
    }catch{if(apply.isConnected)$("sceneHint").textContent="Выбери PNG, JPEG или WebP до 12 МБ."}
  };
  apply.onclick=shared.onclick=(event)=>{
    try{
      if(event.currentTarget===shared){
        rooms.forEach((_,n)=>{layout(n).sky=sky;layout(n).picture=n?undefined:picture});
        localStorage.removeItem(personalKey());
        saveRooms();
      }else localStorage.setItem(personalKey(),JSON.stringify({sky,picture}));
    }catch{ $("sceneHint").textContent="Не удалось сохранить вид";return }
    close();renderDecor();
    if(picture){
      const chosen=photos.find(x=>x.url===picture);
      try{localStorage.setItem(galleryKey,JSON.stringify([chosen,...gallery().filter(x=>x.url!==picture)].slice(0,30)))}
      catch{notice("Для сохранения в списке не хватило места")}
    }
  };
}

function addToy(id,point){
  if(!stock().includes(id))return;
  hideChest();
  if(id===6){layout(me.room).deckState="idle";if(point)Object.assign(layout(me.room),{tapeX:point.tapeX,tapeY:point.y});saveRooms();renderDecor();return}
  const d=ensure(layout(me.room));
  if(d.objects.length>=12){notice("На столе уже 12 предметов. Сначала убери один.");return}
  const x=[50,28,72,5,94,40,60,18,80,35,65,56].find(t=>d.objects.every(o=>Math.abs(o.x-t)>8))??50;
  d.objects.push(placed(id,point?.x??x,point?.y??75));saveRooms();renderDecor();
}
function customToy(){
  hideChest();
  show("Свой предмет",'<details class="promptBox"><summary>1. Получить пиксельный предмет по фото</summary><p class="hint">Прикрепи фото в генераторе изображений и добавь этот запрос.</p>'+copyBox(promptText)+'</details>'+
    '<div class="group">2. Загрузить готовую картинку</div><label class="loadSong">Выбрать PNG или WebP<input type="file" id="toyFile" accept="image/png,image/webp" hidden></label><div id="toyPreview"></div><label class="field">Имя · необязательно<input id="toyName" maxlength="24" placeholder="Барсик Сани"></label><p class="hint" id="toyHint">Лучше с прозрачным фоном. Картинка попадёт в копию офиса.</p><button id="keepToy" class="primary" disabled>Добавить в сундук</button>',"furnish");
  let url;
  $("toyFile").onchange=async e=>{
    const f=e.target.files[0];if(!f)return;
    const save=$("keepToy");save.disabled=true;
    try{
      if(!["image/png","image/webp"].includes(f.type)||f.size>5000000)throw Error();
      const img=await createImageBitmap(f);
      if(!save.isConnected){img.close();return}
      const c=document.createElement("canvas");c.width=c.height=64;
      const scale=64/Math.max(img.width,img.height),w=scale*img.width,h=scale*img.height;
      c.getContext("2d").drawImage(img,(64-w)/2,64-h,w,h);img.close();
      url=c.toDataURL();$("toyPreview").replaceChildren(c);save.disabled=false;
      $("toyHint").textContent="Предмет сохранится в сундуке для всех кабинетов макета.";
    }catch{if(save.isConnected)$("toyHint").textContent="Выбери PNG или WebP до 5 МБ."}
  };
  $("keepToy").onclick=()=>{if(!url||library.length>=24){$("toyHint").textContent="В сундуке уже 24 своих предмета.";return}
    library.push({title:$("toyName").value.trim(),url});saveRooms();furnish()};
}
// Pointer capture may synthesize a click on the original item after pointerup.
// Only consume the click of that gesture, including when a redraw retargets it.
let dropPointer=null;
function suppressDropClick(e){dropPointer=e.pointerId}
window.addEventListener("pointerdown",()=>{dropPointer=null},true);
window.addEventListener("click",e=>{
  if(dropPointer===null||!e.detail||(e.pointerId!=null&&e.pointerId!==dropPointer))return;
  dropPointer=null;
  e.preventDefault();e.stopImmediatePropagation();
},true);
document.addEventListener("pointerdown",e=>{
  const el=e.target.closest(".placed,.tape");if(!el||e.button!==0||dragging)return;
  el.setPointerCapture(e.pointerId);
  const idx=+el.dataset.object;
  dragging={room:me.room,item:layout(me.room).objects[idx],tape:el.matches(".tape"),el,p:e.pointerId,x:e.clientX,y:e.clientY,idx};
  dragging.grabbed=e.timeStamp;
});
document.addEventListener("pointermove",e=>{
  const g=dragging;if(!g||g.p!==e.pointerId)return;
  if(!g.moved&&Math.hypot(e.clientX-g.x,e.clientY-g.y)<4)return;
  window.slideProp?.(e);
  const chest=document.querySelector(".chest"),r=chest.getBoundingClientRect();
  const mat=document.querySelector(".playmat").getBoundingClientRect();
  const desk=document.querySelector(".deskTray").getBoundingClientRect();
  const point={x:e.clientX,y:e.clientY};
  const pos=BipovoCabin.placement(point,mat,desk,r);
  const visual=BipovoCabin.relative(point,g.tape?desk:mat);
  if(!pos||!visual)return;
  if(typeof trackFlick==="function")trackFlick(g,e);
  if(!g.moved)g.el.toyMotion?.cancel();
  g.moved=true;
  g.el.classList.add("movingProp");
  g.el.classList.remove("freshPrint","smallPrint");
  g.nx=g.tape?pos.tapeX:pos.x;
  g.ny=pos.y;
  g.drop=e.clientX>=r.left&&e.clientX<=r.right&&e.clientY>=r.top&&e.clientY<=r.bottom;
  chest.classList.toggle("target",g.drop&&!g.el.matches(".printPhoto"));
  if(g.drop)closeBasket(g);
  g.bin=g.drop?null:wastebasketAt(e,g.el,g);
  const board=document.querySelector(".boardProp");
  const rect=board?.getBoundingClientRect();
  const photo=g.el.matches(".printPhoto");
  g.wireX=photo?window.photoWire?.hover(e,g.item.id):null;
  g.pin=!!(photo&&g.wireX==null&&rect&&e.clientX>=rect.left&&e.clientX<=rect.right&&e.clientY>=rect.top&&e.clientY<=rect.bottom);
  board?.classList.toggle("printTarget",g.pin);
  if(g.wireX!=null||g.pin||g.drop||g.bin)window.racks?.clear();
  g.slot=g.wireX!=null||g.pin||g.drop||g.bin?null:window.racks?.hover(e,g.tape?6:g.item?.id);
  g.rackPlan=window.racks?.plan();
  if(typeof edgePreview==="function")edgePreview(e,g);
  if(!g.tape&&g.item&&g.item.id!==110)window.tableContact?.move(g,layout(g.room),mat,visual);
  if(g.wireX!=null){
    const target=window.photoWire.target();
    visual.x=100*(target.x-mat.left)/mat.width;
    visual.y=100*(target.y-mat.top+40*mat.width/g.el.parentElement.offsetWidth)/mat.height;
  }
  g.el.style.left=visual.x+"%";
  g.el.style.top=visual.y+"%";
  if(g.tape){
    g.el.style.transform="translate(-50%,-50%)";
    g.el.style.bottom="auto";
    g.el.style.opacity=g.drop?".34":"1";
    if(g.drop)chest.dataset.tip="Выключить для всех";
    else delete chest.dataset.tip;
  }else{
    g.el.style.zIndex=5;
    g.el.style.opacity=g.bin?".3":g.drop?".4":"1";
  }
});
function returnToChest(idx){
  layout(me.room).objects.splice(idx,1);
  saveRooms();renderDecor();
}
document.addEventListener("pointerup",e=>{
  const g=dragging;if(!g||g.p!==e.pointerId)return;
  dragging=null;
  closeBasket(g);
  const stale=!g.el.isConnected||g.room!==me.room||(!g.tape&&layout(me.room).objects[g.idx]!==g.item);
  if(!g.moved&&!stale)return;
  suppressDropClick(e);
  if(stale){window.racks?.clear();document.getElementById("carryDoor")?.remove();return}
  if(g.drop&&g.el.matches(".printPhoto")){
    window.racks?.clear();renderDecor();
    notice(printText("Снимки не хранятся в сундуке","Photos stay outside the chest"));
    return;
  }
  if(g.bin?.isConnected&&typeof discardToy==="function"){
    if(wastebasketAt(e,g.el)===g.bin){
      document.getElementById("carryDoor")?.remove();
      window.racks?.clear();
      if(discardToy(g.tape?6:g.item.id,g.el,g.bin.getBoundingClientRect()))return;
    }
  }
  if(g.item?.smallPrint)delete g.item.smallPrint;
  if(g.wireX!=null){
    window.racks?.clear();window.racks?.put(g.item.id,null);
    g.item.wireX=g.wireX;
    window.photoWire.land(g.item.id);
    delete g.item.pinnedPrint;
    saveRooms();renderDecor();return;
  }
  if(g.item?.wireX!=null)delete g.item.wireX;
  if(g.pin&&!g.drop){
    window.racks?.clear();window.racks?.put(g.item.id,null);
    g.item.pinnedPrint=true;saveRooms();renderDecor();return;
  }
  if(!g.drop&&g.slot==null&&typeof sinkIntoCrater==="function"&&sinkIntoCrater(g.tape?6:g.item.id,g.el))return;
  if(typeof carry==="function"&&carry(e,g))return;
  window.racks?.clear();
  const objectId=g.tape?6:g.item.id;
  if(!g.drop&&!g.tape&&!window.tableContact)turnDuck(g.item);
  window.racks?.put(objectId,g.drop?null:g.slot??null,g.rackPlan);
  if(g.drop){if(g.tape)storeDeck();else returnToChest(g.idx);return}
  if(g.slot!=null){
    if(typeof announceToy==="function")announceToy(objectId);
    saveRooms();renderDecor();return;
  }
  if(g.el.matches(".boardProp"))layout(me.room).boardTable=true;
  if(g.tape){
    Object.assign(layout(me.room),{tapeX:g.nx,tapeY:g.ny});
  }else{
    const arr=layout(me.room).objects;
    window.tableContact?.commit(g,layout(me.room));
    arr.splice(g.idx,1);
    arr.push({...g.item,x:g.nx,y:g.ny});
    if(typeof announceToy==="function")announceToy(objectId);
  }
  saveRooms();renderDecor();
});
function clearItemDrag(){
  closeBasket(dragging);
  dropPointer=dragging.p;dragging=null;
  window.racks?.clear();document.getElementById("carryDoor")?.remove();
}
function cancelItemDrag(e){
  if(!dragging||(e.pointerId!=null&&dragging.p!==e.pointerId))return;
  clearItemDrag();
  renderDecor();
}
document.addEventListener("pointercancel",cancelItemDrag);
window.addEventListener("blur",cancelItemDrag);
document.addEventListener("keydown",e=>{if(e.target.matches(".placed,.tape")&&["Delete","Backspace"].includes(e.key)){e.preventDefault();if(e.target.matches(".printPhoto"))window.viewPrint(+e.target.dataset.prop);else if(e.target.matches(".tape"))storeDeck();else returnToChest(+e.target.dataset.object)}});
function cleanup(){
  if(document.querySelector(".jackpotChain"))fitHelmet();
  if(!furniture.some(d=>d&&d.day!==dayKey()))return;
  document.querySelector(".printViewer")?.close();
  furniture.forEach(d=>{if(d)ensure(d)});saveRooms();renderDecor();
}
setInterval(cleanup,60000);window.addEventListener("focus",cleanup);

const sources={
  app:["Яндекс Музыка","Spotify","Google Chrome","VLC"],
  output:["Динамики · Realtek","Наушники · AirPods","USB Audio"]
};
let kind="app",selected={app:0,output:0},hostRoom=-1,liveSource="",music,master,pattern,playing=-1,volumeLevel=.36,listenRequest=0;
function mixMusic(){
  const audible=playing===me.room&&!silent(me)&&(!me.away||awayReceiver(me));
  if(master){
    const t=music.currentTime;
    master.gain.cancelAndHoldAtTime(t);
    const level=audible?volumeLevel*((tx||miniEvent?.kind==="voice")?.18:1):0;
    master.gain.linearRampToValueAtTime(level,t+(audible?.15:.04));
  }
  document.body.classList.toggle("onAirMusic",audible||hostRoom===me.room);
  document.body.classList.toggle("deckBeat",audible&&volumeLevel>0||hostRoom===me.room);
  document.querySelectorAll("#rooms strong").forEach((el,i)=>{
    el.querySelector(".songMark")?.remove();
    const dj=i===1&&!layout(i).deckState?"Матвей":i===hostRoom?"Ты":"";
    if(dj)el.insertAdjacentHTML("beforeend",'<i class="songMark" title="Ведёт '+dj+'"> ♫</i>');
  });
}
function stopTrack(){
  listenRequest++;
  clearInterval(pattern);
  playing=-1;mixMusic();
}
function synth(){
  const progression=[[48,52,55,59],[45,48,52,55],[41,45,48,52],[43,47,50,53]];
  function playNote(key,duration,gain,delay=0){
    const t=music.currentTime+.03+delay,osc=music.createOscillator(),amp=music.createGain();
    osc.type="sine";osc.frequency.value=440*2**((key-69)/12);
    amp.gain.setValueAtTime(0,t);amp.gain.linearRampToValueAtTime(gain,t+.035);amp.gain.exponentialRampToValueAtTime(.0001,t+duration);
    osc.connect(amp);amp.connect(master);osc.start(t);osc.stop(t+duration+.01);
  }
  function beat(){
    const step=Math.floor(Date.now()/520)%32;
    const chord=progression[Math.floor(step/8)];
    if(step%8===0)chord.forEach((v,j)=>playNote(v-3,3,.12,j*.065));
    if(step%4===0)playNote(chord[0]-15,1.3,.24);
    if(step%8!==7)playNote(chord[[2,1,3,1,0,2,1,3][(step+1)%8]]+9,1.2,.09);
  }
  beat();pattern=setInterval(beat,520);
}
async function toggleListener(){
  if(playing===me.room){stopTrack();deck();return}
  const request=++listenRequest,room=me.room;
  try{
    if(!music){music=new AudioContext();master=music.createGain();master.gain.value=0;master.connect(music.destination)}
    await music.resume();
    if(request!==listenRequest||room!==me.room||!guest())return;
    playing=room;mixMusic();synth();
    if($("deckPanel"))deck();
  }catch{stopTrack();if($("deckPanel"))$("deckHint").textContent="Звук недоступен. Проверь разрешения браузера."}
}
function toggleBroadcast(){
  if(hostRoom===me.room){hostRoom=-1;liveSource=""}
  else if(hostRoom<0||guest()){
    if(guest()){
      stopTrack();
      layout(me.room).deckState="idle";
      saveRooms();
    }
    hostRoom=me.room;liveSource=sources[kind][selected[kind]];
  }
  renderDecor();deck();
}
function deck(taking=false){
  const listener=guest(),connected=playing===me.room,hosting=hostRoom===me.room;
  const live=listener||hosting;
  const state=listener?"Ведёт Матвей":hosting?"Ты в эфире":"Твой эфир";
  const art='<div class="deckArt '+(live?"liveDeck":"")+'">'+sprite(6)+'</div>'+
    '<div class="lcd"><small>'+esc(rooms[me.room])+' · '+state+'</small><b>'+(listener?"Яндекс Музыка":hosting?esc(liveSource):"Выбери источник звука")+'</b></div>';
  let controls="";
  if(listener&&!taking){
    controls=(connected?'<label class="volumeLine">'+icon("audio")+'<input id="musicLevel" type="range" min="0" max="100" aria-label="Моя громкость" value="'+Math.round(volumeLevel*100)+'"><output id="volText">'+Math.round(volumeLevel*100)+'%</output></label>':"")+
      '<div class="transport">'+btn("listen",connected?"Выключить у себя":"Слушать вместе",connected?"disconnect":"primary")+'</div>'+
      btn("takeDeck","Поставить свою музыку","takeDeck")+
      '<p class="hint" id="deckHint">' +(connected?(silent(me)?"Звук рации выключен. ":"")+"Громкость меняется только у тебя. Матвей продолжит эфир, если ты отключишься.":"Прямой эфир. Музыку выбирает Матвей, громкость регулируешь ты.")+'</p>';
  }else if(hosting){
    controls='<div class="signal" aria-label="Демонстрация уровня звука">'+Array.from({length:28},(_,i)=>'<i style="animation-delay:-'+((i*71)%480)+'ms"></i>').join("")+'</div>'+
      '<div class="transport">'+btn("broadcast","Завершить трансляцию","disconnect")+'</div><p class="hint">Коллеги подключаются сами. В макете захвата звука нет.</p>'+(me.room===1?btn("matveyDemo","Показать, как Матвей перехватывает эфир","demoTake"):"");
  }else if(hostRoom>=0&&!taking){
    controls='<p>Твоя трансляция идёт в кабинете «'+esc(rooms[hostRoom])+'».</p><div class="transport">'+btn("returnStream","Вернуться к трансляции","primary")+'</div>';
  }else{
    controls='<div class="sideChoice">'+choice("sourceKind:app","Приложение",kind==="app")+choice("sourceKind:output","Аудиовыход",kind==="output")+'</div>'+
      '<select aria-label="Источник трансляции" id="streamSource">'+sources[kind].map((x,i)=>'<option '+(selected[kind]===i?"selected":"")+'>'+esc(x)+'</option>').join("")+'</select>'+
      (kind==="output"?'<p class="outputRisk">Коллеги услышат весь звук этого выхода, включая уведомления и звонки.</p>':"")+
      (taking?'<p class="hint">После запуска твоя музыка заменит эфир Матвея.'+(hostRoom>=0?' Твоя трансляция в «'+esc(rooms[hostRoom])+'» тоже завершится.':'')+'</p>':'')+
      '<div class="transport">'+(taking?btn("backDeck","Назад"):"")+btn("broadcast","Начать трансляцию","primary")+'</div><p class="hint">Примеры источников. Макет не захватывает звук компьютера.</p>';
  }
  show("Магнитофон",'<div id="deckPanel">'+art+controls+'</div>');
  if($("streamSource"))$("streamSource").onchange=e=>selected[kind]=e.target.selectedIndex;
  if($("musicLevel"))$("musicLevel").oninput=e=>{volumeLevel=e.target.value/100;$("volText").textContent=e.target.value+"%";mixMusic()};
}

function snapshot(){
  return {version:1,library,title:officeTitle,rooms:rooms.map((name,i)=>({name,symbol:symbols[i]||"",...layout(i)}))};
}
window.saveHouseSigns=()=>saveRooms();
// The standalone preview owns the entire library. Shared scenes must keep
// the server's item indices aligned with ownership and print references.
function discardUnusedPrints(){
  if(typeof sendScene==="function"||!library.some(isPrint))return;
  const used=new Set();
  for(const d of furniture)for(const o of d?.objects??[])used.add(o.id);
  const ids=new Map();
  let next=8;
  const kept=library.filter((item,i)=>{
    const keep=!isPrint(item)||used.has(i+8);
    ids.set(i+8,keep?next++:null);
    return keep;
  });
  if(kept.length===library.length)return;
  for(const d of furniture){
    for(const o of d?.objects??[])if(ids.has(o.id))o.id=ids.get(o.id);
    if(d?.slots)d.slots=d.slots.map(id=>ids.has(id)?ids.get(id):id);
    if(d?.spent)d.spent=d.spent.map(id=>ids.has(id)?ids.get(id):id).filter(id=>id!=null);
  }
  library=kept;
}
function saveRooms(){
  discardUnusedPrints();
  try{localStorage.setItem(inventoryKey,JSON.stringify(snapshot()))}catch{notice("Не удалось сохранить кабинет")}
}
function validateOffice(data){
  if(data?.version!==1||!Array.isArray(data.rooms)||!data.rooms.length||data.rooms.length>128||typeof data.title!=="string"||data.title.length>60)throw Error();
  const imports=data.library??[];
  if(Array.isArray(imports)&&imports.some(t=>t.printView!==undefined&&(typeof t.printView!=="string"||!/^data:image\/(png|webp);base64,[A-Za-z0-9+/=]{1,145000}$/.test(t.printView))))throw Error();
  if(!Array.isArray(imports)||imports.length>24||imports.some(t=>typeof t.title!=="string"||t.title.length>24||typeof t.url!=="string"||!/^data:image\/png;base64,[A-Za-z0-9+/=]{1,30000}$/.test(t.url)))throw Error();
  const names=new Set();
  for(const entry of data.rooms){
    const {name,symbol,sky,left,right,objects,picture,tapeX,tapeY}=entry;
    if(picture!==undefined&&(typeof picture!=="string"||!/^data:image\/(webp|png);base64,[A-Za-z0-9+/=]{1,145000}$/.test(picture)))throw Error();
    if([tapeX,tapeY].some(v=>v!==undefined&&(!Number.isFinite(v)||v<0||v>100)))throw Error();
    if(objects!==undefined&&(!Array.isArray(objects)||objects.length>12||objects.some(o=>!Number.isInteger(o.id)||!(o.id>=0&&o.id<6||o.id>=8&&imports[o.id-8]||o.id>=100&&collectibles[o.id-100])||![o.x,o.y].every(v=>Number.isFinite(v)&&v>=0&&v<=100))))throw Error();
    if(typeof name!=="string"||!name.trim()||name.length>48||names.has(name.toLowerCase())||typeof symbol!=="string"||symbol.length>32||
      ![sky,left,right].every(Number.isInteger)||!styles[sky]||!items[left]||!items[right]||left===6&&right===6)throw Error();
    names.add(name.toLowerCase());
  }
  return data;
}
function restore(data){
  hostRoom=-1;stopTrack();
  officeTitle=data.title;library=data.library||[];
  rooms.length=symbols.length=0;furniture=[];
  for(const {name,symbol,sky,left,right,objects,picture,tapeX,tapeY,ballSpot,day,deckState} of data.rooms){rooms.push(name);symbols.push(symbol);furniture.push(ensure({sky,left,right,objects,picture,tapeX,tapeY,ballSpot,day,deckState:["stored","idle"].includes(deckState)?deckState:undefined}))}
  uniquePersonalItems();
  team.forEach(p=>{if(p.room>=rooms.length)p.room=0});
  discardUnusedPrints();
  channel="room";draw();saveRooms();
}
function archiveMenu(){
  show("Копия офиса",'<p>Кабинетов · '+rooms.length+'</p>'+action("exportOffice","downloadGrid","Сохранить .bipovo","Названия, значки и обстановка")+
    '<label class="loadSong">Открыть файл деревни<input id="importOffice" type="file" accept=".bipovo,.efir,application/json" hidden></label><p class="hint" id="fileStatus">В копии нет участников, ключей доступа и аудиофайлов.</p>'+
    (backup?btn("undoOffice","Вернуть предыдущую копию"):""),"manage");
  $("importOffice").onchange=async e=>{
    const file=e.target.files[0];if(!file)return;
    try{
      if(file.size>5000000)throw Error();
      const data=validateOffice(JSON.parse(await file.text()));
      show("Восстановить офис",'<p>Текущая обстановка и кабинеты будут заменены.</p><div class="block">'+data.rooms.map(r=>esc(r.symbol+" "+r.name)).join("<br>")+'</div><div class="actions">'+btn("archive","Отмена")+'<button class="primary" id="acceptOffice">Восстановить</button></div>');
      $("acceptOffice").onclick=()=>{backup=snapshot();restore(data);close();notice("Офис восстановлен")};
    }catch{if($("fileStatus"))$("fileStatus").textContent="Не удалось открыть копию. Проверь файл деревни."}
  };
}
document.addEventListener("click",e=>{
  const a=e.target.closest("[data-act]")?.dataset.act;if(!a)return;
  const [op,n]=a.split(":");
  switch(op){
    case "toy":addToy(+n);break;
    case "landscape":scenery();break;
    case "customToy":customToy();break;
    case "copyToy":{
      const b=e.target.closest("button"),label=b.nextElementSibling;
      $("toyPrompt").select();
      const ok=document.execCommand("copy");
      label.textContent=ok?"Скопировано":"Нажми Ctrl + C";
      if(ok){b.focus();b.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m4 12 5 5L20 6"/></svg>'}
      setTimeout(()=>{label.textContent="";b.innerHTML=icon("duplicate")},1700);
      break;
    }

    case "takeDeck":deck(true);break;
    case "backDeck":deck();break;
    case "matveyDemo":
      if(hostRoom===me.room&&me.room===1){
        hostRoom=-1;liveSource="";delete layout(1).deckState;
        saveRooms();close();renderDecor();notice("Матвей перехватил магнитофон");
      }
      break;
    case "sourceKind":kind=n;deck(guest());break;
    case "listen":toggleListener();break;
    case "broadcast":toggleBroadcast();break;
    case "returnStream":close();run("room:"+hostRoom);deck();break;
    case "exportOffice":{
      const link=document.createElement("a");
      link.download="Деревня.bipovo";link.href=URL.createObjectURL(new Blob([JSON.stringify(snapshot())],{type:"application/json"}));
      link.click();setTimeout(()=>URL.revokeObjectURL(link.href),3000);break;
    }
    case "undoOffice":if(backup){restore(backup);backup=null;close()}break;
  }
});
team.find(p=>p.name==="Матвей").away=false;
Object.assign(window,{workshopReady:true,furnish,deck,archiveMenu,renderDecor,saveRooms,mixMusic,layout});
try{const data=localStorage.getItem(inventoryKey);if(data)restore(validateOffice(JSON.parse(data)))}catch{}
renderDecor();

})();

