(() => {
 if(restOnly)return;
 const en=window.airEnglish=document.documentElement.lang==="en";
 window.airRoom=()=>model?.airSupported&&!model.solo&&window.efirReady ? keys[me.room]||"" : "";
 window.airSend=(op,data={})=>{
   const room=window.airRoom();
   if(!room)return false;
   bridge("air",{...data,op,room});
   return true;
 };
 window.airBusy=()=>tx||!!model?.transmitting;
 const occupants=()=>team.filter(p=>p.room===me.room);
 const seat=p=>widgetOnly?$('mini').querySelector('.miniMe'):[...$("desks").querySelectorAll(".seat")][occupants().findIndex(t=>t.id===p.id)];
 const icons=window.airIcons;
 if(en) ["Got it","Laugh","Love","Fire","Question","Tomato","Star","Coffee","Quack","Launch","Idea","Come over","Watermelon","Hug","Watching","Applause","Touched","Boiling","Yawning","Shy","Taking notes","Wave","Egg","Cake","Snowball","Slipper","Pillow","Plunger","Banana","Bucket of water","Bouquet","Medal","Crown for a minute"].forEach((label,i)=>icons[i].label=label);
 const fly=installThrows(icons,seat,widgetOnly);
 const play=reactionPlay(fly,seat);
 window.returnSnow=id=>window.airSend("reaction",{target:id,index:24});
 if(widgetOnly){
   window.receiveAir=m=>{
     if(document.hidden||!window.efirReady||m.type!=="reaction"||m.target!==me.id||
        m.room!==keys[me.room]||!Number.isInteger(m.index)||!icons[m.index])return;
     const sender=occupants().find(p=>p.id===m.from);
     if(sender&&sender.id!==me.id)miniSender(sender.name,icons[m.index].svg,true);
     play.send(me,m.index,sender||{id:m.from,room:me.room},!m.mainSound);
   };
   return;
 }
 let room="",menu,quickTarget="";
 const strip=document.createElement("div");strip.className="airStrip";
 const button=i=>'<button type="button" class="airChoice" aria-label="'+esc(icons[i].label)+'" data-emote="'+i+'">'+icons[i].svg+'</button>';
 function dismiss(){menu?.remove();menu=null}
 let lastThrow=-Infinity;
 function sendReaction(target,index){
   if(performance.now()-lastThrow<275)return;
   lastThrow=performance.now();
   if(!occupants().some(p=>p.id===target))return;
   if(!window.airSend("reaction",{target,index})){
     if(target===me.id)receiveReaction({type:"reaction",target,index,from:me.id,room:keys[me.room]});
     else notice(en?"Update the village host for shared reactions":"Для общих реакций обновите Бипово на компьютере хозяина");
   }
 }
 function chooser(id,x,y){
   dismiss();
   menu=document.createElement("div");menu.className="airMenu";
   menu.innerHTML=(id===me.id?play.mine:play.gifts).map(button).join("")+"<small>"+(en?"Pick a reaction":"Выбери реакцию")+"</small>";
   const canNudge=()=>id!==me.id && model?.peers.some(p=>p.id===id && p.room===keys[me.room] &&
     p.canNudge && !p.quiet && p.presence==="online" && ["focus","dnd"].includes(p.availability));
   if(canNudge()){
     const call=document.createElement("button");
     call.className="quietCall";
     call.textContent=en?"Nudge silently":"Тихо позвать";
     const hint=menu.querySelector("small");
     const explain=()=>{hint.textContent=en?"Name on widget · no sound":"Имя на виджете · без звука"};
     explain();
     call.onfocus=call.onpointerenter=explain;
     call.onclick=()=>{
       if(canNudge())bridge("nudge",id);
       dismiss();
     };
     menu.insertBefore(call,hint);
   }
   if(!window.airRoom() && id!==me.id){
     const hint=menu.querySelector("small");
     hint.textContent=en?"The village host needs to update Bipovo":"Хозяину деревни нужно обновить Бипово";
     menu.querySelectorAll("[data-emote]").forEach(b=>b.disabled=true);
   }
   document.body.append(menu);
   menu.style.left=Math.max(4,Math.min(innerWidth-menu.offsetWidth-6,x-menu.offsetWidth/2))+"px";
   menu.style.top=Math.max(4,y-menu.offsetHeight-8)+"px";
   menu.onpointerover=e=>{const b=e.target.closest("[data-emote]");if(b&&!b.disabled)menu.querySelector("small").textContent=b.getAttribute("aria-label")};
   menu.onclick=e=>{const b=e.target.closest("[data-emote]");if(b)sendReaction(id,+b.dataset.emote);dismiss()};
 }
 document.addEventListener("pointerdown",e=>{if(!menu?.contains(e.target))dismiss()},true);
 document.addEventListener("keydown",e=>{if(e.key==="Escape")dismiss()});
 window.addEventListener("blur",dismiss);
 window.addEventListener("contextmenu",e=>{
   const seats=[...$("desks").querySelectorAll(".seat")];
   const el=e.target.closest?.("#desks .seat")||seats.find(s=>{
     const r=s.querySelector(".machine")?.getBoundingClientRect();
     return r&&r.width&&e.clientX>=r.left&&e.clientX<=r.right&&e.clientY>=r.top&&e.clientY<=r.bottom;
   });
   if(!el||$("popup").open)return;
   e.preventDefault();e.stopImmediatePropagation();
   const peer=occupants()[seats.indexOf(el)];
   if(peer&&!peer.offline)chooser(peer.id,e.clientX,e.clientY);
 },true);
 document.addEventListener("click",e=>{const el=e.target.closest?.("#desks .machine,#desks .waveComputer");if(!el)return;const peer=occupants()[[...$("desks").querySelectorAll(".seat")].indexOf(el.closest(".seat"))];if(peer&&!peer.offline){e.stopImmediatePropagation();chooser(peer.id,e.clientX,e.clientY)}},true);
 strip.onclick=e=>{
   const more=e.target.closest(".airMore");
   if(more){const r=more.getBoundingClientRect();chooser(quickTarget,r.x+r.width/2,r.y);return}
   const b=e.target.closest("[data-emote]");if(b)sendReaction(quickTarget,+b.dataset.emote);
 };
 window.receiveAir=m=>{
   if(!window.airRoom()||m.room!==window.airRoom())return;
   if(m.type==="listener")return window.airListener(m);
   if(m.type!=="reaction")return window.tapeEvent(m);
   receiveReaction(m);
 };
 function receiveReaction(m){
   if(!Number.isInteger(m.index)||!icons[m.index])return;
   const visible=!document.hidden&&!$("popup").open;
   if(m.target===me.id)transport.postMessage({op:"air",value:{...m,mainSound:visible}});
   if(!visible)return;
   const from=occupants().find(p=>p.id===m.from),to=occupants().find(p=>p.id===m.target);
   if(from&&to)play.send(to,m.index,from);
 };
 window.refreshAir=()=>{
   const next=window.airRoom();
   if(room!==next||($("rackLab")&&!layout(me.room).objects?.some(o=>o.id===199))){
     dismiss();window.closeRecorder();if($("rackLab"))close();
     room=next;
   }
   const who=next&&!tx&&occupants().find(p=>p!==me&&p.speaking);
   const id=who?.id||"";
   if(id!==quickTarget){dismiss();quickTarget=id}
   $("tuning").classList.toggle("airOn",!!who);
   if(!who){strip.remove();return}
   const label=who.name+(en?" on air":" в эфире");
   if(strip.dataset.label!==label){
     strip.dataset.label=label;
     strip.innerHTML="<b>"+esc(label)+"</b>"+[0,5,12,8,2].map(button).join("")+
      '<button class="airChoice airMore" aria-label="'+(en?"More reactions":"Ещё реакции")+'">•••</button>';
   }
   if(!strip.isConnected)$("tuning").append(strip);
 };
})();
