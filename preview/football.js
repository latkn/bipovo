let ball=null, flight=null;
const ballDemo=new URLSearchParams(location.search).has("ball");
function kickSound(incoming){
  if(tx||silent(me)||me.away||me.mode!=="open")return;
  const prefs=JSON.parse(localStorage.getItem("bipovo.sounds.v1")||"{}");
  if(prefs.toys===false||prefs.level===0)return;
  fx??=window.villageAudio();
  if(fx.state==="suspended")void fx.resume();
  for(const [offset,hz,v] of incoming?[[0,122,.75],[.23,148,.38],[.39,162,.15]]:[[0,164,1],[.012,490,.25]]){
    const t=fx.currentTime+offset,o=fx.createOscillator(),g=fx.createGain();
    o.type="triangle";
    o.frequency.setValueAtTime(hz,t);
    o.frequency.exponentialRampToValueAtTime(hz*.35,t+.11);
    g.gain.setValueAtTime(0,t);
    g.gain.linearRampToValueAtTime((prefs.level??35)*.0019*v,t+.006);
    g.gain.exponentialRampToValueAtTime(.00001,t+.19);
    o.connect(g).connect(fx.destination);o.start(t);o.stop(t+.2);
  }
}
function paintFootball(){
  const tray=document.querySelector(".deskTray");
  const old=tray?.querySelector(".football");
  if(!tray||!ball||ball.room!==me.room){old?.remove();return}
  if(old)old.hidden=flight?.arrival===ball.rev;
  const dest=rooms[ball.from] && ball.from!==me.room ? ball.from : (me.room+1)%rooms.length;
  const label=rooms.length>1 ? "Пнуть в «"+rooms[dest]+"»" : "Для паса нужна ещё одна изба";
  if(old){old.ariaLabel=label;old.dataset.dest=dest;return}
  const el=document.createElement("button");
  el.className="football";
  el.hidden=flight?.arrival===ball.rev;
  el.ariaLabel=label;el.dataset.dest=dest;
  el.innerHTML='<svg viewBox="0 0 24 24" shape-rendering="crispEdges"><path fill="#251e38" d="M7 0h10v2h4v3h2v3h1v8h-2v4h-3v2h-3v2H8v-2H5v-2H2v-4H0V8h1V5h2V2h4z"/><path fill="#b9c9de" d="M7 2h10v2h3v3h2v9h-2v3h-4v3H8v-2H5v-4H2V8h2V5h3z"/><path fill="#fff6da" d="M7 2h9v2h3v10h-3v3H6v-2H3V8h2V5h2z"/><path fill="#312941" d="M8 10h2V8h4v2h2v4h-2v2h-4v-2H8zM9 1h6v3H9zM2 6h4v5H2zm16 0h4v5h-4zM5 16h4v5H5zm10 0h4v5h-4zM10 21h4v3h-4z"/><path fill="none" stroke="#483855" d="M12 4v5m-7 0 4 2m10-2-4 2m-5 3-3 4m7-4 3 4"/></svg>';
  tray.append(el);
  el.onclick=()=>{
    if(rooms.length<2)return;
    const dest=Number(el.dataset.dest);
    if(window.kickVillageBall){window.kickVillageBall(ball.rev,dest);return}
    const next={from:me.room,room:dest,rev:ball.rev+1};
    syncFootball(next);
  };
}
function animateBall(incoming){
  const el=document.querySelector(".deskTray .football");if(!el)return;
  kickSound(incoming);
  if(matchMedia("(prefers-reduced-motion: reduce)").matches)return;
  const sprite=el.cloneNode(true),r=el.getBoundingClientRect();
  sprite.inert=true;sprite.setAttribute("aria-hidden","true");
  flight={sprite,arrival:incoming?ball.rev:null};
  sprite.style.cssText="position:fixed;pointer-events:none;z-index:7801;left:"+r.left+"px;top:"+r.top+"px";
  document.body.append(sprite);
  if(incoming)el.hidden=true;
  sprite.animate((incoming?[[-r.right,-132],[ -125,0],[-60,-58],[-28,0],[-14,-18],[0,0]]:[[0,0],[68,-94],[innerWidth-r.left,-188]]).map(([x,y],i)=>({transform:"translate("+x+"px,"+y+"px) rotate("+i*145+"deg)"})),incoming?850:680).onfinish=()=>{
    sprite.remove();
    if(flight?.sprite!==sprite)return;
    flight=null;
    if(incoming)paintFootball();
  };
}
function syncFootball(next){
  const change=ball&&next&&ball.rev!==next.rev&&next.from!=null;
  if(change && flight){
    flight.sprite.remove();
    flight=null;
    paintFootball();
  }
  if(change&&ball.room===me.room)animateBall(false);
  ball=next;paintFootball();
  if(change&&ball.room===me.room)animateBall(true);
}
if(ballDemo)window.addEventListener("DOMContentLoaded",()=>syncFootball({room:me.room,from:null,rev:0}));
