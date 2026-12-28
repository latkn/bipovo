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
    void window.playVillageClip(hit).catch(()=>{});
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
// Integrate in viewport pixels. The playmat limits only the resting spot.
function cabinShot(shot,el,source){
  const r=el.getBoundingClientRect(), radius=r.width/2;
  const cx=r.left+radius, cy=r.top+r.height/2;
  const mat=el.parentElement.querySelector(".playmat").getBoundingClientRect();
  const local=[radius-cx,innerWidth-radius-cx,radius-cy,mat.left+radius-cx,mat.right-radius-cx];
  const limits=source||local;
  const [left,right,top,minX,maxX]=limits;
  const [dx,dy]=shot,power=Math.min(1,Math.hypot(dx,dy)/100);
  let x=0,y=0,vx=dx*15,vy=dy*8-130*power;
  const points=[{x,y}],hits=[],dt=1/120;
  for(let i=1;i<=360;i++){
    x+=vx*dt;
    y+=vy*dt;
    vy+=1550*dt;
    const at=i*dt;
    if(x<=left||x>=right){
      x=Math.max(left,Math.min(right,x));
      if(Math.abs(vx)>110)hits.push({at,strength:Math.abs(vx)/1600});
      vx*=-.71;
    }
    if(y<top){y=top;vy=Math.abs(vy)*.62}
    if(y>=0){
      if(vy>135)hits.push({at,strength:Math.min(1,vy/740)});
      y=0;
      vy=vy>70?-vy*.48:0;
    }
    points.push({x,y});
    const friction=(y<0?150:950)*dt;
    vx=Math.sign(vx)*Math.max(0,Math.abs(vx)-friction);
    if(!vx&&!vy)break;
  }
  const end=Math.max(minX,Math.min(maxX,x));
  if(end!==x)for(let i=1;i<=20;i++)points.push({x:end+(x-end)*(1-i/20)**2,y:0});
  // Match wall contact times even when the two windows differ in size.
  points.forEach((point,i)=>{
    point.offset=i/(points.length-1);
    if(source){
      point.x*=point.x<0?local[0]/left:local[1]/right;
      point.y*=local[2]/top;
    }
  });
  return {points,hits,duration:(points.length-1)*dt,power,limits};
}

// Sweep the small steps of the actual flight, even when a display frame is skipped.
function kickContacts(el,path,r,motion){
  const mat=el.parentElement.querySelector(".playmat"),desk=el.desk;
  const bounds=mat.getBoundingClientRect(), radius=r.width/2;
  const targets=[];
  if(!window.tableContact||!bounds.width||!bounds.height)return;
  for(const node of mat.querySelectorAll(".placed[data-object]:not(.onRack)")){
    const item=desk.objects[+node.dataset.object];
    if(!item||item.pinnedPrint||item.wireX!=null||desk.slots?.includes(item.id)||[110,113].includes(item.id))continue;
    const b=node.getBoundingClientRect();
    if(b.width&&b.height)targets.push({item,node,w:b.width*.38,h:b.height*.4,
      ox:b.left+b.width/2-bounds.left-item.x*bounds.width/100,
      oy:b.top+b.height/2-bounds.top-item.y*bounds.height/100});
  }
  let step=1;
  function tick(){
    if(flight?.motion!==motion||!el.isConnected||layout(me.room)!==desk||dragging)return;
    const pushed=new Map();
    const through=Math.floor((motion.currentTime||0)*.12);
    while(step<=through&&step<path.points.length){
      const prev=path.points[step-1],p=path.points[step++];
      const dx=p.x-prev.x;
      if(Math.abs(dx)<.3)continue;
      for(let j=targets.length-1;j>=0;j--){
        const {item,node,w,h,ox,oy}=targets[j];
        const rx=r.left+radius+p.x-bounds.left-item.x*bounds.width/100-ox;
        const ry=r.top+r.height/2+p.y-bounds.top-item.y*bounds.height/100-oy;
        if(rx*dx>0||Math.hypot(Math.max(0,Math.abs(rx)-w),Math.max(0,Math.abs(ry)-h))>radius)continue;
        targets.splice(j,1);
        const push=Math.sign(dx)*Math.min(110,Math.abs(dx)*9);
        const before=desk.objects.map(o=>({x:o.x,y:o.y}));
        window.tableContact.commit({el:node,item,nx:item.x+100*push/bounds.width,ny:item.y},desk);
        for(const n of mat.querySelectorAll(".placed[data-object]:not(.onRack)")){
          const obj=desk.objects[+n.dataset.object];
          if(!obj||obj.wireX!=null||obj.pinnedPrint)continue;
          const old=before[+n.dataset.object];
          if(Math.hypot(old.x-obj.x,old.y-obj.y)<.001)continue;
          const start={left:old.x+"%",top:old.y+"%"};
          const end={left:obj.x+"%",top:obj.y+"%"};
          pushed.set(obj.id,[obj.id,Math.round(obj.x*1000),Math.round(obj.y*1000)]);
          Object.assign(n.style,end);
          if(gameMotion())n.animate([start,end],{duration:160,easing:"cubic-bezier(.15,.7,.25,1)"});
        }
      }
    }
    if(pushed.size)window.publishRebound?.(flight,{pushed:[...pushed.values()]});
    if(targets.length&&step<path.points.length)requestAnimationFrame(tick);
  }
  if(targets.length)requestAnimationFrame(tick);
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
  const path=rooms.length===1?cabinShot(shot,el):ballPath(shot,Math.min(320,side>0?innerWidth-x:x));
  const percent=Math.round(path.power*100);
  const line=guide.querySelector("path");
  line.setAttribute("d",path.points.map((p,i)=>(i?"L":"M")+Math.round(x+p.x)+" "+Math.round(y+p.y)).join(" "));
  const band=guide.querySelector("b");
  band.textContent=rooms.length===1?percent+"%":(side<0?"◀ ":"")+rooms[nextFor(shot)]+" · "+percent+"%"+(side>0?" ▶":"");
  band.style.setProperty("--force",percent+"%");
  band.style.left=Math.max(6,Math.min(innerWidth-band.offsetWidth-6,x-band.offsetWidth/2))+"px";
  band.style.top=Math.max(5,y-94)+"px";
}
function paintFootball(){
  if(flight&&(flight.room!==me.room||flight.rev!=null&&flight.rev!==lastVersion))stopBall();
  const tray=document.querySelector(".deskTray");
  const old=tray?.querySelector(".football");
  if(!tray||!ball||ball.room!==me.room){old?.cancelAim?.();old?.remove();return}
  if(old){
    old.hidden=flight?.arrival===ball.rev;
    if(old.desk!==layout(me.room)){old.cancelAim?.();old.remove();return paintFootball()}
  }
  const dest=rooms[ball.from] && ball.from!==me.room ? ball.from : (me.room+1)%rooms.length;
  const label=rooms.length>1 ? "Пнуть в «"+rooms[dest]+"»" : (document.documentElement.lang==="en"?"Kick the ball":"Пнуть мяч");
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
  flight.cleanup?.();
  flight.effects?.forEach(animation=>animation.cancel());
  flight.motion.cancel();flight.sprite.remove();flight=null;
}
function animateBall(incoming,shot,solo=false,replay=null){
  const el=document.querySelector(".deskTray .football");if(!el)return;
  const [dx,dy]=Array.isArray(shot)&&shot.length===2&&shot.every(n=>Number.isInteger(n)&&Math.abs(n)<=100)&&shot[0]!==0?shot:[66,-48];
  const r=el.getBoundingClientRect(),cx=r.left+r.width/2;
  const distance=((dx>0)!==incoming?innerWidth-cx:cx)+r.width;
  const path=solo?cabinShot([dx,dy],el,replay?.limits):ballPath([dx,dy],distance,incoming);
  if(!incoming)kickSound(path.power);
  const animate=gameMotion()&&!document.hidden;
  if(!animate&&(!solo||replay))return;
  const sprite=el.cloneNode(true);
  sprite.inert=true;sprite.setAttribute("aria-hidden","true");
  sprite.style.cssText="position:fixed;pointer-events:none;z-index:7801;left:"+r.left+"px;top:"+r.top+"px;width:"+r.width+"px;height:"+r.height+"px";
  // Reduced motion is local. Still resolve and share the shot for other players.
  if(!animate)sprite.style.opacity="0";
  document.body.append(sprite);
  if(incoming||solo)el.hidden=true;
  const frames=path.points.map(({x,y,offset})=>{
    if(incoming)y*=Math.min(1,(1-offset)*8);
    return {offset,transform:"translate("+x+"px,"+y+"px) rotate("+(x*2.7)+"deg)"};
  });
  const motion=sprite.animate(frames,{duration:path.duration*1000,fill:"forwards"});
  flight={sprite,motion,room:me.room,arrival:incoming||solo?ball.rev:null};
  if(replay){
    Object.assign(flight,{sender:replay.sender,token:replay.token,rev:replay.rev,effects:new Map()});
  }else if(solo){
    window.publishRebound?.(flight,{shot:[dx,dy],limits:path.limits});
    kickContacts(el,path,r,motion);
  }
  for(const hit of path.hits){
    if(hit.at>=path.duration)continue;
    setTimeout(()=>{
      if(flight?.sprite===sprite&&!document.hidden)kickSound(hit.strength,true);
    },hit.at*1000);
  }
  motion.onfinish=()=>{
    if(flight?.sprite!==sprite)return;
    if(replay){
      // The scene commit normally arrives here. Discard previews if the sender drops.
      const timer=setTimeout(()=>{
        if(flight?.sprite===sprite){stopBall();paintFootball()}
      },1200);
      flight.cleanup=()=>clearTimeout(timer);
      return;
    }
    sprite.remove();flight=null;
    if(solo&&el.isConnected&&layout(me.room)===el.desk){
      const tray=el.parentElement.getBoundingClientRect();
      if(tray.width&&tray.height){
        const bound=v=>Math.max(0,Math.min(100,v));
        el.desk.ballSpot={x:bound((r.left+path.points.at(-1).x-tray.left)*100/tray.width),y:bound((r.top-tray.top)*100/tray.height)};
        saveRooms();
      }
    }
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
