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
 if(en) ["Got it","Laugh","Love","Fire","Question","Tomato","Star","Coffee","Quack","Launch","Idea","Come over","Watermelon","Hug","Watching","Applause","Touched","Boiling","Yawning","Shy","Taking notes","Wave","Egg","Cake","Snowball","Slipper","Pillow","Plunger","Banana","Bucket of water","Bouquet","Medal","Crown","Thumbs up","Could you repeat that?"].forEach((label,i)=>icons[i].label=label);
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
 let room="",menu,quickTarget="",linger;
 const canNudge=id=>id!==me.id && model?.peers.some(p=>p.id===id && p.room===keys[me.room] &&
   p.canNudge && !p.quiet && p.presence==="online" && p.availability==="dnd");
 const strip=document.createElement("div");strip.className="airStrip";
 const button=i=>'<button type="button" class="airChoice" aria-label="'+esc(icons[i].label)+'" data-emote="'+i+'">'+icons[i].svg+'</button>';
 function dismiss(){menu?.remove();menu=null}
 let lastThrow=-Infinity;
 function sendReaction(target,index){
   if(performance.now()-lastThrow<275)return;
   lastThrow=performance.now();
   if(!occupants().some(p=>p.id===target&&!p.offline))return;
   if(!window.airSend("reaction",{target,index})){
     if(target===me.id)receiveReaction({type:"reaction",target,index,from:me.id,room:keys[me.room]});
     else notice(en?"Update the village host for shared reactions":"Для общих реакций обновите Бипово на компьютере хозяина");
   }
 }
 function chooser(id,x,y){
   dismiss();
   menu=document.createElement("div");menu.className="airMenu";
   menu.classList.toggle("ownPlay",id===me.id);
   menu.innerHTML=(id===me.id?play.mine:play.gifts).map(button).join("");
   menu.dataset.recipient=id;
   if(canNudge(id)){
     const call=document.createElement("button");
     call.className="quietCall";
     call.textContent=en?"Nudge silently":"Тихо позвать";
     call.onclick=()=>{
       if(canNudge(id))bridge("nudge",id);
       dismiss();
     };
     menu.append(call);
   }
   if(!window.airRoom() && id!==me.id){
     const hint=document.createElement("small");
     menu.append(hint);
     hint.textContent=en?"The village host needs to update Bipovo":"Хозяину деревни нужно обновить Бипово";
     menu.querySelectorAll("[data-emote]").forEach(b=>b.disabled=true);
   }
   document.body.append(menu);
   menu.style.left=Math.max(4,Math.min(innerWidth-menu.offsetWidth-6,x-menu.offsetWidth/2))+"px";
   menu.style.top=Math.max(4,y-menu.offsetHeight-8)+"px";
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
   if(el.querySelector(".myDevice")){run("person:0");return}
   const peer=occupants()[seats.indexOf(el)];
   if(peer&&!peer.offline)chooser(peer.id,e.clientX,e.clientY);
 },true);
 document.addEventListener("click",e=>{const el=e.target.closest?.("#desks .machine,#desks .waveComputer");if(!el)return;const peer=occupants()[[...$("desks").querySelectorAll(".seat")].indexOf(el.closest(".seat"))];if(peer&&!peer.offline){e.stopImmediatePropagation();chooser(peer.id,e.clientX,e.clientY)}},true);
 strip.onclick=e=>{
   const more=e.target.closest(".airMore");
   if(more){const r=more.getBoundingClientRect();chooser(quickTarget,r.x+r.width/2,r.y);menu.dataset.quick=quickTarget;return}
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
   if(menu?.querySelector(".quietCall")&&!canNudge(menu.dataset.recipient))dismiss();
   const next=window.airRoom();
   if(room!==next||($("rackLab")&&!layout(me.room).objects?.some(o=>o.id===199))){
     dismiss();window.closeRecorder();if($("rackLab"))close();
     room=next;quickTarget="";clearTimeout(linger);linger=null;
   }
   const peers=next&&!tx&&!model?.transmitting ? occupants().filter(p=>p.id!==me.id&&!p.offline) : [];
   const speaker=peers.find(p=>p.speaking);
   const previous=peers.find(p=>p.id===quickTarget);
   const picking=strip.isConnected&&strip.matches(":hover,:has(:focus-visible)") || menu?.dataset.quick===quickTarget;
   const who=previous && picking ? previous : speaker || previous;
   const live=!!who?.speaking;
   if(!who||live||who.id!==quickTarget){
     clearTimeout(linger);linger=null;
   }else if(!linger){
     linger=setTimeout(()=>{
       linger=null;
       if(!strip.matches(":hover,:has(:focus-visible)") && menu?.dataset.quick!==quickTarget)quickTarget="";
       window.refreshAir();
     },8000);
   }
   strip.classList.toggle("afterSpeech",!live);
   const id=who?.id||"";
   if(id!==quickTarget){dismiss();quickTarget=id}
   $("tuning").classList.toggle("airOn",!!who);
   if(!who){strip.remove();return}
   const label=!live?who.name:who.name+(en?" on air":" в эфире");
   if(strip.dataset.label!==label){
     strip.dataset.label=label;
     if(strip.firstChild)strip.firstChild.textContent=label;
     else strip.innerHTML="<b>"+esc(label)+"</b>"+[33,0,3,2,5,12,8].map(button).join("")+
      '<button class="airChoice airMore" aria-label="'+(en?"More reactions":"Ещё реакции")+'">•••</button>';
   }
   if(!strip.isConnected)$("tuning").append(strip);
 };
})();
