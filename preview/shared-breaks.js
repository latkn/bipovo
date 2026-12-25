/* Local preview. A two-slot alarm belongs to a cabin, participation to a person. */
(() => {
  const plans=new Map(), sample=location.pathname.endsWith("/Bipovo-shared-breaks.html");
  const current=()=>plans.get(me.room);
  let pending=null, joined=null, lastTick=Date.now(), personalBreak=false;
  const phase=plan=>{
    const work=plan.minutes*60;
    const elapsed=Math.floor((Date.now()-plan.start)/1000)%(work+300);
    const rest=elapsed>=work, left=work+(rest?300:0)-elapsed;
    return {rest,left,label:[Math.floor(left/60),left%60].map(n=>String(n).padStart(2,"0")).join(":")};
  };
  const {display,openAlarm}=installShelfAlarm({
    plans,phase,current,getJoined:()=>joined,getPending:()=>pending,available:()=>true,
    save(room,slot,minutes,edit,placement={}){
      const existing=plans.get(room);
      if(placement.remove){
        if(!existing)return;
        if(joined===existing){joined=null;lastTick=Date.now()}
        if(pending===existing){pending=null;personalBreak=false}
        plans.delete(room);
      }else if(existing && placement.relocate){
        Object.assign(existing,{slot,table:placement.table});
      }else if(existing?.draft){
        Object.assign(existing,{minutes,start:Date.now(),draft:false});
      }else if(existing){
        const tomorrow=new Date();tomorrow.setHours(24,0,0,0);
        existing.next=existing.minutes===minutes?null:{at:+tomorrow,minutes};
      }else plans.set(room,{room,minutes,slot,...placement,start:Date.now(),participants:[]});
      paint();
    },
    select(plan,active,waiting){
      if(active){
        const state=phase(plan);
        const worked=state.rest?plan.minutes*60:plan.minutes*60-state.left;
        const elapsed=Math.floor((Date.now()-plan.connectedAt)/1000);
        remaining=Math.max(1,sessionMinutes*60-Math.min(elapsed,worked));
        joined=pending=null;lastTick=Date.now();close();
      }
      else if(waiting){pending=null;personalBreak=false;close();}
      else {pending=plan;openAlarm(plan)}
      paint();
    },
    preview:sample?()=>{const plan=pending;
      close();
      for(const clock of plans.values())clock.start-=Math.max(0,remaining)*1000;
      restScene("active",300);
    }:null
  });
  const baseRest=restScene;
  restScene=(stage,...args)=>{
    if(stage==="active" && pending)personalBreak=true;
    if(stage==="done" && personalBreak && pending){
      joined=pending;
      joined.connectedAt=Date.now();
      pending=null;
      personalBreak=false;
      lastTick=Date.now();
    }
    baseRest(stage,...args);
    if(stage==="active" && personalBreak && pending && sample){
      const skip=document.querySelector('[data-act="rest:done"]');
      if(skip){
        skip.textContent="Посмотреть, что будет после перерыва →";
        skip.addEventListener("click",()=>{
          if(pending)for(const clock of plans.values())clock.start-=Number($("restBar").value)*1000;
        },true);
      }
    }
    if(stage==="done" && joined){
      const text=document.querySelector(".restScene p");
      if(text)text.textContent="Теперь у тебя общий таймер избы «"+rooms[joined.room]+"».";
      paint();
    }
  };
  let last="",shared=false;
  function paint(){
    const now=Date.now();
    for(const [id,p] of plans){
      if(!p.next || now<p.next.at)continue;
      if(p.next.minutes){p.start=p.next.at;p.minutes=p.next.minutes;p.next=null;}
      else {plans.delete(id); if(pending===p)pending=null;if(joined===p)joined=null;}
    }
    const plan=joined, timer=$("timer");
    if(!timer)return;
    const state=plan && phase(plan);
    display(current());

    const dt=Math.floor((now-lastTick)/1000);
    lastTick+=dt*1000;
    if(!joined && (sample||pending) && !due && !restTick && restMode!=="paused" && !me.away && me.mode!=="meeting"){
      remaining=Math.max(0,remaining-dt);
      const label=clock();
      if(timer.querySelector("span"))timer.querySelector("span").textContent="Мой таймер";
      for(const node of document.querySelectorAll("#timer strong,.miniClock strong"))
        if(node.querySelector("svg")?.getAttribute("aria-label")!==label)node.innerHTML=heading(label);
      timer.setAttribute("aria-label","Мой таймер · "+label);
      if(!remaining && restMode==="normal" && !$("popup").open)restScene("active",300);
    }
    const active=!!plan && restMode!=="paused" && me.mode!=="meeting";
    if(!active){
      if(shared){
        shared=false;
        last="";
        timer.removeAttribute("data-shared");
        document.body.classList.remove("warning");
        draw();
      }
      return;
    }
    const {label,left,rest}=state;
    const topic=rest?"Перерыв":"Общий таймер";
    const caption=timer.querySelector("span");
    if(!caption)return;
    shared=true;
    const stamp=me.room+topic+label;
    if(last===stamp && caption.textContent===topic && !$("popup").open && (!rest||plan.shown) && (mini.hidden || mini.querySelector(".miniClock strong svg")?.getAttribute("aria-label")===label))return;
    last=stamp;
    timer.dataset.shared=rest?"rest":"work";
    caption.textContent=topic;
    timer.setAttribute("aria-label",topic+" · "+label);
    for(const node of document.querySelectorAll("#timer strong,.miniClock strong"))
      node.innerHTML=heading(label);
    document.body.classList.toggle("warning",!rest && left<=10 && restMode==="normal");
    if(rest && restMode==="normal" && !plan.shown && !$("popup").open){
      plan.shown=true;
      restScene("active",left);
    }
    if(!rest)plan.shown=false;
  }
  const refresh=()=>{if(sample || plans.size || shared) paint();};
  new MutationObserver(refresh).observe($("desks"),{childList:true});
  setInterval(refresh,250);
  if(sample) {
    remaining=452;
    plans.set(0,{room:0,minutes:45,slot:4,participants:[team[1],team[2]],start:Date.now()-648000});
    paint();
  }
})();
