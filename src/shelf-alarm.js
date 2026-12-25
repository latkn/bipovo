function installShelfAlarm({plans,phase,current,getJoined,getPending,save,select,preview,available}){
  const art=`<svg viewBox="0 0 42 27" aria-hidden="true" shape-rendering="crispEdges">
    <path fill="#24172c" d="M5 24h32v3H5zM2 23V10h2V8h4V6H6v2H0V4h2V2h3V0h8v2h3v3h-2v2h5V3h-2V1h8v2h-2v4h5V5h-2V2h3V0h8v2h3v2h2v4h-6V6h-2v2h4v2h2v13h-2v2H4v-2z"/>
    <path fill="#ffb448" d="M2 6V4h3V2h8v2H8v2zm38 0V4h-3V2h-8v2h5v2zM19 2h4v1h-4z"/>
    <path fill="#f08856" d="M4 11h2V9h30v2h2v11h-2v1H6v-1H4z"/>
    <path fill="#ffe5a0" d="M6 9h30v2H6zM5 3h6v1H5zm26 0h6v1h-6zM7 24h4v1H7zm24 0h4v1h-4z"/>
    <path fill="#182138" d="M6 12h30v9H6z"/></svg>`;
  const alarm=document.createElement("button");
  alarm.id="shelfAlarm";
  alarm.hidden=true;
  alarm.innerHTML=art+"<span></span>";
  const wall=document.createElement("div");wall.className="alarmWall";wall.append(alarm);document.querySelector("#cabin .studio").append(wall);
  window.breakClockOccupies=i=>!current()?.table && current()?.slot===(i-i%2);
  const freeSlot=()=>[4,6,0,2].find(i=>window.racks.freePair(i));
  function position(plan){
    const tray=document.querySelector("#cabin .deskTray");
    if(plan?.table && tray){
      if(alarm.parentElement!==tray)tray.append(alarm);
      window.clockTable.positionDeck(alarm,...plan.table);
    }else{
      if(alarm.parentElement!==wall)wall.append(alarm);
      alarm.style.transform="";
      if(plan){
        alarm.style.left=plan.slot<4?"1.25%":"87.5%";
        alarm.style.top=plan.slot%4?"83.7%":"43.48%";
      }
    }
  }
  new MutationObserver(()=>position(current())).observe(wall.parentElement,{childList:true});
  function display(plan){
    position(plan);
    if(plan)$("alarmItem")?.remove();else syncChest();
    alarm.hidden=!plan;
    if(plan){
      const {label,rest}=plan.draft?{label:"--:--",rest:false}:phase(plan);
      alarm.dataset.state=rest?"rest":plan===getJoined()?"joined":"work";
      alarm.setAttribute("aria-label","Общий таймер избы · "+label);
      const screen=alarm.querySelector("span");
      if(screen.dataset.label!==label){screen.dataset.label=label;screen.innerHTML=plan.draft?"•••":heading(label)}
    }
    const group=$("rhythmGroup");
    if(group){
      const selected=plans.get(Number(group.dataset.room));
      if(!selected)return;
      const state=phase(selected);
      const people=team.filter(p=>p===me?getJoined()===selected && restMode!=="paused" && me.mode!=="meeting":
        selected.participants.includes(p) && p.room===selected.room && !p.offline && p.mode!=="meeting");
      const names=people.map(p=>p===me?"Я":esc(p.name)).join(", ");
      const html='<strong>'+state.label+'</strong><span>'+(state.rest?"До конца перерыва":"До общего перерыва")+'</span><small>'+(names?"Вместе · "+names:"Пока никто не подключился")+'</small>';
      if(group.innerHTML!==html)group.innerHTML=html;
    }
  }
  function setup(slot, existing=current()){
    if(slot==null){show("Общий таймер","<p>Освободи полку для будильника.</p>");return}
    const room=me.room;
    let minutes=existing?.next?.minutes||existing?.minutes||45;
    show("Общий таймер",`<section class="alarmPanel"><b>Изба «${esc(rooms[room])}»</b>
      <p>Сколько работаем до перерыва?</p>
      <div class="durations">${[25,30,45,50].map(n=>`<button data-min="${n}" aria-pressed="${minutes===n}">${n} мин</button>`).join("")}</div>
      <p>Отдых — 5 минут. ${existing && !existing.draft?"Новый интервал начнёт действовать завтра.":"Каждый решает сам, подключаться ли к будильнику."}</p>
      <button id="placeAlarm" class="primary">${existing?"Сохранить":"Поставить на полку"}</button></section>`);
    const options=[...document.querySelectorAll("[data-min]")];
    options.forEach(b=>b.onclick=()=>{
      minutes=Number(b.dataset.min);
      options.forEach(x=>x.setAttribute("aria-pressed",x===b));
    });
    $("placeAlarm").onclick=()=>{
      save(room,slot,minutes,!!existing);
      close();
    };
  }
  function openAlarm(plan){
    if(plan?.draft){setup(plan.slot,plan);return;}
    const waiting=getPending()===plan, active=getJoined()===plan;
    const action=active?"Вернуть личный таймер":waiting?"Отменить подключение":"Присоединиться";
    const note=active?"Ты в общем ритме. В гостях таймер останется с тобой.":
      waiting?"После твоего перерыва таймер подключится к избе.":
      getJoined()?"После следующего перерыва ты перейдёшь в ритм этой избы.":
      "Сначала закончишь свою сессию и отдохнёшь. Потом подключишься к общему отсчёту.";
    show("Общий таймер",`<section class="alarmPanel">
      <b>${esc(rooms[plan.room])} · ${plan.minutes} мин работы · 5 мин отдыха</b>
      <div id="rhythmGroup" data-room="${plan.room}"></div><p>${note}</p>
      ${plan.next?`<p>С завтрашнего дня · ${plan.next.minutes} мин работы</p>`:""}
      <div class="actions"><button id="alarmChoice" class="primary">${action}</button>
      ${!active&&!waiting?'<button id="stayPersonal">Оставить как есть</button>':""}</div>
      ${preview && waiting && restMode!=="paused"?'<button id="previewRest">Показать мой перерыв →</button>':""}
      ${plan===current()?'<button id="alarmSettings">Изменить интервал</button>':""}
    </section>`);
    display(current());
    $("alarmChoice").onclick=()=>{
      select(plan,active,waiting);
    };
    if($("stayPersonal"))$("stayPersonal").onclick=()=>close();
    if($("alarmSettings"))$("alarmSettings").onclick=()=>setup(plan.slot,plan);
    if($("previewRest"))$("previewRest").onclick=preview;
  }
  draggable(alarm,true);
  function syncChest(){
    const toys=document.querySelector("#chestBox .toys");
    if(!available()||!toys||current()||$("alarmItem"))return;
    const item=document.createElement("button");
    item.id="alarmItem";item.setAttribute("aria-label","Вместе");
    item.innerHTML=art;
    toys.prepend(item);
    draggable(item,false);
  }
  new MutationObserver(syncChest).observe(document.body,{childList:true});
  function draggable(item,moving){
    let start,ghost,dragged=false,room;
    const place=(slot,table=null)=>{
      const plan=current();
      if(moving!==!!plan)return;
      if(!moving)$("chestBox")?.querySelector(".foldChest")?.click();
      save(me.room,slot,plan?.minutes||45,false,{table,draft:!moving,relocate:moving});
    };
    function overChest(e){
      const r=document.querySelector(".chest")?.getBoundingClientRect();
      return moving&&r?.width>0&&e.clientX>=r.left&&e.clientX<=r.right&&e.clientY>=r.top&&e.clientY<=r.bottom;
    }
    function clearDrag(){
      if(moving&&ghost)document.querySelector(".chest")?.classList.remove("target");
      ghost?.remove();ghost=start=null;
      item.style.removeProperty("opacity");
    }
    item.onpointerdown=e=>{
      if(e.button!==0||!e.isPrimary)return;
      room=me.room;dragged=false;
      start=e;
      item.setPointerCapture(e.pointerId);
    };
    item.onpointermove=e=>{
      if(!start||start.pointerId!==e.pointerId)return;
      if(!ghost){
        if(Math.hypot(e.clientX-start.clientX,e.clientY-start.clientY)<6)return;
        dragged=true;
        ghost=document.createElement("div");
        ghost.className="alarmGhost";
        ghost.innerHTML=art;
        if(moving){
          ghost.append(item.querySelector("span").cloneNode(true));
          ghost.style.width=item.getBoundingClientRect().width+"px";
          ghost.style.color=getComputedStyle(item).color;
        }
        item.style.opacity="0";
        document.body.append(ghost);
      }
      ghost.style.left=e.clientX+"px";
      ghost.style.top=e.clientY+"px";
      if(moving)document.querySelector(".chest")?.classList.toggle("target",overChest(e));
    };
    item.onpointerup=e=>{
      start=null;
      if(!ghost)return;
      const store=overChest(e);
      clearDrag();
      if(room!==me.room)return;
      if(store){
        if(current())save(room,null,null,false,{remove:true});
        return;
      }
      const cells=document.querySelectorAll(".rackGuides i");
      for(const slot of [0,2,4,6]){
        const a=cells[slot].getBoundingClientRect(),b=cells[slot+1].getBoundingClientRect();
        if(e.clientX>=a.left&&e.clientX<=b.right&&e.clientY>=a.top-12&&e.clientY<=a.bottom+12&&window.racks.freePair(slot)){
          place(slot);return;
        }
      }
      const point=window.clockTable.dropPoint(e);
      if(point && point.slot==null)place(0,[Math.round(point.tapeX),Math.round(point.y)]);
    };
    item.onpointercancel=item.onlostpointercapture=clearDrag;
    item.onclick=e=>{
      if(dragged&&e.detail)return;
      if(moving){if(current())openAlarm(current());return;}
      const slot=freeSlot();
      if(slot==null)place(0,[50,60]);else place(slot);
    };
  }
  const baseToday=today;
  today=()=>{
    baseToday();
    const plan=getPending()||getJoined()||current();
    if(!plan||plan.draft)return;
    const button=document.createElement("button");
    button.id="alarmLink";
    button.textContent=(getPending()?"После отдыха":getJoined()?"Общий таймер":"Будильник")+" · "+rooms[plan.room];
    button.onclick=()=>openAlarm(plan);
    $("todayStats")?.before(button);
  };
  return {display,openAlarm};
}
