(() => {
 if(widgetOnly||restOnly)return;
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
 const seat=p=>[...$("desks").querySelectorAll(".seat")][occupants().findIndex(t=>t.id===p.id)];
 const icons=window.airIcons;
 if(en) ["Got it","Laugh","Love","Fire","Question","Tomato","Star","Coffee","Quack","Launch","Idea","Come over","Watermelon","Hug","Watching"].forEach((label,i)=>icons[i].label=label);
 const fly=installThrows(icons,seat);
 let room="",menu,quickTarget="";
 const strip=document.createElement("div");strip.className="airStrip";
 const button=i=>'<button type="button" class="airChoice" aria-label="'+esc(icons[i].label)+'" data-emote="'+i+'">'+icons[i].svg+'</button>';
 function dismiss(){menu?.remove();menu=null}
 let lastThrow=-Infinity;
 function sendReaction(target,index){
   if(performance.now()-lastThrow<275)return;
   lastThrow=performance.now();
   if(!occupants().some(p=>p.id===target))return;
   window.airSend("reaction",{target,index});
 }
 function chooser(id,x,y){
   dismiss();
   menu=document.createElement("div");menu.className="airMenu";
   menu.innerHTML=icons.map((_,i)=>button(i)).join("")+"<small>"+(en?"Pick a reaction":"Выбери реакцию")+"</small>";
   document.body.append(menu);
   menu.style.left=Math.max(4,Math.min(innerWidth-menu.offsetWidth-6,x-menu.offsetWidth/2))+"px";
   menu.style.top=Math.max(4,y-menu.offsetHeight-8)+"px";
   menu.onpointerover=e=>{const b=e.target.closest("[data-emote]");if(b)menu.querySelector("small").textContent=b.getAttribute("aria-label")};
   menu.onclick=e=>{const b=e.target.closest("[data-emote]");if(b)sendReaction(id,+b.dataset.emote);dismiss()};
 }
 document.addEventListener("pointerdown",e=>{if(!menu?.contains(e.target))dismiss()},true);
 document.addEventListener("keydown",e=>{if(e.key==="Escape")dismiss()});
 window.addEventListener("blur",dismiss);
 document.addEventListener("contextmenu",e=>{
   const seatEl=e.target.closest("#desks .seat");if(!seatEl||!window.airRoom())return;
   const p=occupants()[[...$("desks").querySelectorAll(".seat")].indexOf(seatEl)];
   if(!p||p.offline)return;
   e.preventDefault();chooser(p.id,e.clientX,e.clientY);
 },true);
 strip.onclick=e=>{
   const more=e.target.closest(".airMore");
   if(more){const r=more.getBoundingClientRect();chooser(quickTarget,r.x+r.width/2,r.y);return}
   const b=e.target.closest("[data-emote]");if(b)sendReaction(quickTarget,+b.dataset.emote);
 };
 window.receiveAir=m=>{
   if(!window.airRoom()||m.room!==window.airRoom())return;
   if(m.type==="listener")return window.airListener(m);
   if(m.type!=="reaction")return window.tapeEvent(m);
   if(!Number.isInteger(m.index)||!icons[m.index]||document.hidden||$("popup").open)return;
   const from=occupants().find(p=>p.id===m.from),to=occupants().find(p=>p.id===m.target);
   if(from&&to)fly(to,m.index,from);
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