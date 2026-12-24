let ball=null, flight=null;
const ballDemo=new URLSearchParams(location.search).has("ball");
function kickSound(power, bounce=false){
  if(tx||silent(me)||me.away||me.mode!=="open")return;
  try{
    const prefs=JSON.parse(localStorage.getItem("bipovo.sounds.v1")||"{}");
    if(prefs.toys===false||prefs.level===0)return;
    const hit=new Audio(clipUrl("kick",clipsByToy.kick));
    hit.preservesPitch=false;
    hit.playbackRate=bounce ? 1.18+power*.08 : .9+power*.12;
    const level=Math.min(1,Math.max(0,(prefs.level??35)/100));
    hit.volume=level*.2*(bounce ? .12+.31*power : .55+.45*power);
    void hit.play().catch(()=>{});
  }catch{}
}
const shotLimit=145;
function ballPath(shot,distance,arrival=false){
  const [dx,dy]=shot, power=Math.min(1,Math.hypot(dx,dy)/100);
  const speed=395+Math.abs(dx)*9+power*170;
  const duration=arrival?Math.max(.82,2*distance/speed):distance/speed;
  const gravity=1550;
  let y=arrival?-60-105*power:0,vy=arrival?40+dy*1.6:dy*6.4-145*power;
  const points=[],hits=[];
  const steps=Math.max(2,Math.ceil(duration*90)),dt=duration/steps;
  for(let i=0;i<=steps;i++){
    const u=i/steps;
    const x=Math.sign(dx)*distance*(arrival?-((1-u)**2):u);
    points.push({x,y,offset:u});
    vy+=gravity*dt;y+=vy*dt;
    if(y>=0){
      if(vy>135)hits.push({at:(i+1)*dt,strength:Math.min(1,vy/740)});
      y=0;vy=vy>70?-vy*.48:0;
    }
  }
  return {points,hits,duration,power};
}
function pullShot(dx,dy){
  const length=Math.hypot(dx,dy);
  const power=Math.min(100,Math.round(length*100/shotLimit));
  const angle=Math.atan2(dy,Math.max(Math.abs(dx),Math.abs(dy)*.38));
  return [(dx<0?-1:1)*Math.max(1,Math.round(power*Math.cos(angle))),Math.round(power*Math.sin(angle))];
}
function nextFor(shot){
  return (me.room+Math.sign(shot[0])+rooms.length)%rooms.length;
}
function drawAim(guide,el,shot){
  const r=el.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;
  const side=Math.sign(shot[0]);
  const path=ballPath(shot,Math.min(320,side>0?innerWidth-x:x));
  const percent=Math.round(path.power*100);
  const line=guide.querySelector("path");
  line.setAttribute("d",path.points.map((p,i)=>(i?"L":"M")+Math.round(x+p.x)+" "+Math.round(y+p.y)).join(" "));
  const band=guide.querySelector("b");
  band.textContent=(side<0?"◀ ":"")+rooms[nextFor(shot)]+" · "+percent+"%"+(side>0?" ▶":"");
  band.style.setProperty("--force",percent+"%");
  band.style.left=Math.max(6,Math.min(innerWidth-band.offsetWidth-6,x-band.offsetWidth/2))+"px";
  band.style.top=Math.max(5,y-94)+"px";
}
function paintFootball(){
  if(flight&&flight.room!==me.room)stopBall();
  const tray=document.querySelector(".deskTray");
  const old=tray?.querySelector(".football");
  if(!tray||!ball||ball.room!==me.room){old?.cancelAim?.();old?.remove();return}
  if(old){
    old.hidden=flight?.arrival===ball.rev;
    if(old.desk!==layout(me.room)){old.cancelAim?.();old.remove();return paintFootball()}
  }
  const dest=rooms[ball.from] && ball.from!==me.room ? ball.from : (me.room+1)%rooms.length;
  const label=rooms.length>1 ? "Пнуть в «"+rooms[dest]+"»" : "Для паса нужна ещё одна изба";
  if(old){old.restoreSpot();old.ariaLabel=label;old.dataset.dest=dest;return}
  const el=document.createElement("button");
  el.className="football";
  el.hidden=flight?.arrival===ball.rev;
  el.ariaLabel=label;el.dataset.dest=dest;
  el.innerHTML='<svg viewBox="0 0 24 24" shape-rendering="crispEdges"><path fill="#251e38" d="M7 0h10v2h4v3h2v3h1v8h-2v4h-3v2h-3v2H8v-2H5v-2H2v-4H0V8h1V5h2V2h4z"/><path fill="#b9c9de" d="M7 2h10v2h3v3h2v9h-2v3h-4v3H8v-2H5v-4H2V8h2V5h3z"/><path fill="#fff6da" d="M7 2h9v2h3v10h-3v3H6v-2H3V8h2V5h2z"/><path fill="#312941" d="M8 10h2V8h4v2h2v4h-2v2h-4v-2H8zM9 1h6v3H9zM2 6h4v5H2zm16 0h4v5h-4zM5 16h4v5H5zm10 0h4v5h-4zM10 21h4v3h-4z"/><path fill="none" stroke="#483855" d="M12 4v5m-7 0 4 2m10-2-4 2m-5 3-3 4m7-4 3 4"/></svg>';
  tray.append(el);
  const desk=el.desk=layout(me.room);
  function position(point){
    if(!point||!Number.isFinite(point.x)||!Number.isFinite(point.y))return;
    el.style.left=point.x+"%";el.style.top=point.y+"%";
  }
  el.restoreSpot=()=>{if(!hold){el.style.left=el.style.top="";position(desk.ballSpot)}};
  position(desk.ballSpot);
  let hold,moved=false;
  el.style.touchAction="none";
  el.title=document.documentElement.lang==="en"?"Pull back to shoot · Shift + drag to move":"Оттяни для удара · Shift + перетаскивание для перемещения";
  function release(cancel){
    if(!hold)return;
    const h=hold;hold=null;
    h.events.abort();
    h.guide?.remove();
    el.classList.remove("aiming");
    if(el.hasPointerCapture(h.id))el.releasePointerCapture(h.id);
    if(cancel){
      moved=true;el.style.left=el.style.top="";position(desk.ballSpot);return;
    }
    if(h.point){desk.ballSpot=h.point;saveRooms()}
    if(h.shot)shoot(nextFor(h.shot),h.shot);
  }
  el.cancelAim=()=>release(true);
  el.onpointerdown=e=>{
    if(e.button!==0||hold||el.hidden)return;
    const r=el.getBoundingClientRect(),events=new AbortController();
    hold={id:e.pointerId,x:e.clientX,y:e.clientY,dx:e.clientX-r.left,dy:e.clientY-r.top,move:e.shiftKey,events};
    moved=false;el.setPointerCapture(e.pointerId);
    window.addEventListener("blur",el.cancelAim,{signal:events.signal});
    window.addEventListener("keydown",ev=>{
      if(ev.key==="Escape"){ev.stopPropagation();release(true)}
    },{capture:true,signal:events.signal});
  };
  el.onpointermove=e=>{
    if(!hold||hold.id!==e.pointerId)return;
    const dx=hold.x-e.clientX,dy=hold.y-e.clientY;
    if(Math.hypot(dx,dy)<8&&!hold.point){
      if(hold.guide){hold.shot=null;hold.guide.hidden=true}
      return;
    }
    moved=true;
    if(!hold.move){
      if(!hold.guide){
        const guide=hold.guide=document.createElement("div");
        guide.className="kickAim";
        guide.setAttribute("aria-hidden","true");
        guide.innerHTML='<svg width="100%" height="100%"><path fill="none" stroke="#fff7c0" stroke-width="4" stroke-linecap="round" stroke-dasharray="1 11"/></svg><b></b>';
        el.classList.add("aiming");document.body.append(guide);
      }
      hold.guide.hidden=false;
      hold.shot=pullShot(dx,dy);
      drawAim(hold.guide,el,hold.shot);
      return;
    }
    const t=tray.getBoundingClientRect(),r=el.getBoundingClientRect(),mat=tray.querySelector(".playmat").getBoundingClientRect();
    const x=Math.max(mat.left,Math.min(mat.right-r.width,e.clientX-hold.dx));
    const y=Math.max(mat.top-r.height/2,Math.min(mat.bottom-r.height/2,e.clientY-hold.dy));
    position(hold.point={x:(x-t.left)*100/t.width,y:(y-t.top)*100/t.height});
  };
  el.onpointerup=e=>{if(hold?.id===e.pointerId)release(false)};
  el.onpointercancel=el.onlostpointercapture=el.cancelAim;
  function shoot(dest,shot){
    if(!ball||ball.room!==me.room||!el.isConnected||el.hidden)return;
    if(rooms.length<2){
      animateBall(false,shot||[40,-65],true);
      return;
    }
    if(window.kickVillageBall){window.kickVillageBall(ball.rev,dest,shot);return}
    syncFootball({from:me.room,room:dest,rev:ball.rev+1,shot});
  }
  el.onclick=e=>{
    if(!moved||!e.detail)shoot(Number(el.dataset.dest));
  };
}
function stopBall(){
  if(!flight)return;
  flight.motion.cancel();flight.sprite.remove();flight=null;
}
function animateBall(incoming,shot,solo=false){
  const el=document.querySelector(".deskTray .football");if(!el)return;
  const [dx,dy]=Array.isArray(shot)&&shot.length===2&&shot.every(n=>Number.isInteger(n)&&Math.abs(n)<=100)&&shot[0]!==0?shot:[66,-48];
  const r=el.getBoundingClientRect(),cx=r.left+r.width/2;
  const distance=solo?720:((dx>0)!==incoming?innerWidth-cx:cx)+r.width;
  const path=ballPath([dx,dy],distance,incoming);
  if(!incoming)kickSound(path.power);
  if(!gameMotion()||document.hidden)return;
  const sprite=el.cloneNode(true);
  sprite.inert=true;sprite.setAttribute("aria-hidden","true");
  sprite.style.cssText="position:fixed;pointer-events:none;z-index:7801;left:"+r.left+"px;top:"+r.top+"px;width:"+r.width+"px;height:"+r.height+"px";
  document.body.append(sprite);
  if(incoming||solo)el.hidden=true;
  const frames=path.points.map(({x,y,offset})=>{
    if(incoming||solo)y*=Math.min(1,(1-offset)*8);
    if(solo)x=Math.sign(dx)*Math.min(distance*.66,185)*Math.sin(Math.PI*offset);
    return {offset,transform:"translate("+x+"px,"+y+"px) rotate("+(x*2.7)+"deg)"};
  });
  const motion=sprite.animate(frames,{duration:path.duration*1000});
  flight={sprite,motion,room:me.room,arrival:incoming||solo?ball.rev:null};
  for(const hit of path.hits){
    if(hit.at>=path.duration)continue;
    setTimeout(()=>{
      if(flight?.sprite===sprite&&!document.hidden)kickSound(hit.strength,true);
    },hit.at*1000);
  }
  motion.onfinish=()=>{
    if(flight?.sprite!==sprite)return;
    sprite.remove();flight=null;
    if(incoming||solo)paintFootball();
  };
}
function syncFootball(next){
  const change=ball&&next&&ball.rev!==next.rev&&next.from!=null;
  if(change||!next)stopBall();
  if(change&&ball.room===me.room){
    const old=document.querySelector(".deskTray .football");
    if(old)old.hidden=false;
    animateBall(false,next.shot);
  }
  ball=next;paintFootball();
  if(change&&ball.room===me.room)animateBall(true,next.shot);
}
if(ballDemo)window.addEventListener("DOMContentLoaded",()=>syncFootball({room:me.room,from:null,rev:0}));
