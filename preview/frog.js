// The ordinary carry event transfers ownership once. The hops are local effects.
const frogTrips = new Map();
const hopTime = 280, crossing = 5 * hopTime;
function frogSpot(d,dir){
  const taken=d.objects.filter(o=>!o.pinnedPrint&&o.wireX==null&&!d.slots?.includes(o.id));
  const places=[];
  for(const x of [22,34,12,43]){
    for(const y of [62,35,84,17]){
      places.push({x:dir>0?x:100-x,y});
    }
  }
  const space=p=>Math.min(...taken.map(o=>Math.hypot((o.x-p.x)/10,(o.y-p.y)/24)));
  return places.find(p=>space(p)>=1) || places.sort((a,b)=>space(b)-space(a))[0];
}
function frogHop(svg,dir,incoming,room,elapsed=0){
  const r=svg.getBoundingClientRect();
  const track=document.querySelector(".tableTrack").getBoundingClientRect();
  if(!r.width||!gameMotion())return;
  const edge=(incoming?-dir:dir)>0?track.right+r.width:track.left-r.width;
  const dx=edge-r.left-r.width/2;
  const ghost=svg.cloneNode(true);
  ghost.classList.add("frogHop");
  ghost.setAttribute("aria-hidden","true");
  ghost.style.cssText="position:fixed;pointer-events:none;z-index:90;transform-origin:50% 95%;"+
    "left:"+r.left+"px;top:"+r.top+"px;width:"+r.width+"px;height:"+r.height+"px";
  document.body.append(ghost);
  const frames=[];
  const count=incoming?3:5;
  for(let i=0;i<count;i++){
    for(const [t,h,s] of [[0,0,.8],[.16,.52,1.12],[.44,1,1],[.72,.8,1],[.93,0,.86]]){
      const offset=(i+t)/count;
      const x=dx*(incoming?1-offset:offset);
      const y=-h*(i%2?46:65);
      frames.push({offset,transform:"translate("+x+"px,"+y+"px) scale("+dir*(2-s)+","+s+")"});
    }
  }
  frames.push({offset:1,transform:"translateX("+(incoming?0:dx)+"px) scaleX("+dir+")"});
  const motion=ghost.animate(frames,{duration:count*hopTime,delay:-elapsed,fill:"both"});
  const finish=()=>{ghost.remove();if(incoming)svg.parentElement?.style.removeProperty("visibility")};
  motion.oncancel=motion.onfinish=finish;
  const watch=new MutationObserver(()=>{
    if(me.room!==room||!$("town").hidden||!ghost.isConnected){
      watch.disconnect();
      if(ghost.isConnected)motion.cancel();
    }
  });
  watch.observe(document.body,{childList:true});
  watch.observe($("town"),{attributes:true,attributeFilter:["hidden"]});
  watch.observe($("desks"),{childList:true});
}
function receiveFrog(m,visualOnly=false){
  const {id,from,to,pos,hop}=m;
  if(!isDaily(id)||dailyType(id)!==4||![1,-1].includes(hop)||rooms.length<2||
    !Number.isInteger(from)||!rooms[from]||to!==(from+hop+rooms.length)%rooms.length||
    ![pos?.x,pos?.y].every(n=>Number.isFinite(n)&&n>=0&&n<=100))return;
  const active=$("town").hidden&&!document.hidden;
  if(active&&from===me.room){
    const svg=document.querySelector('.placed[data-prop="'+id+'"] > svg');
    if(svg)frogHop(svg,hop,false,from);
    toySound("frog");
  }
  if(!visualOnly)moveAcross(from,to,id,pos);
  const trip={to,hop,arrive:performance.now()+(gameMotion()?crossing:0)};
  frogTrips.set(id,trip);
  setTimeout(()=>{if(frogTrips.get(id)===trip)frogTrips.delete(id)},crossing+3*hopTime+100);
  if(!visualOnly&&(me.room===to||me.room===from))renderDecor();
  else if(visualOnly&&me.room===to&&layout(to).objects.some(o=>o.id===id))renderDecor();
}
function setupFrog(el,id){
  const room=me.room;
  const item=layout(room).objects[+el.dataset.object];
  const dir=item.x<50?-1:1;
  const svg=el.querySelector("svg");
  el.classList.add("liveGame");
  if(dir<0)svg.style.scale="-1 1";
  const trip=frogTrips.get(id);
  if(trip?.to===room && !trip.done && $("town").hidden){
    el.style.visibility="hidden";
    setTimeout(()=>{
      if(!el.isConnected||me.room!==room)return;
      el.style.removeProperty("visibility");
      if(trip!==frogTrips.get(id)||document.hidden||!$("town").hidden)return;
      trip.done=true;
      toySound("frog");
      if(gameMotion()){
        const elapsed=Math.max(0,performance.now()-trip.arrive);
        if(elapsed<3*hopTime&&svg.getBoundingClientRect().width){
          el.style.visibility="hidden";
          frogHop(svg,trip.hop,true,room,elapsed);
        }
      }
    },Math.max(0,trip.arrive-performance.now()));
  }
  el.onclick=()=>{
    if(!el.isConnected||me.room!==room||el.style.visibility==="hidden")return;
    if(rooms.length<2){toySound("frog");return}
    const to=(room+dir+rooms.length)%rooms.length;
    const pos=frogSpot(ensure(layout(to)),dir);
    const msg={id,from:room,to,pos,hop:dir};
    receiveFrog(msg);
    emit("carry",msg);
    saveRooms();
  };
}
