(()=>{
 const icons=window.airIcons, seat=p=>[...document.querySelectorAll("#desks .seat")][team.filter(t=>t.room===me.room).indexOf(p)];
 const buttons=(limit=icons.length)=>(limit===5?[0,5,12,8,2]:icons.map((_,i)=>i)).map(i=>{const {label,svg}=icons[i];return '<button class="airChoice" aria-label="'+label+'" data-emote="'+i+'">'+svg+'</button>'}).join("");
 const fly=installThrows(icons,seat);
 let menu;
 document.addEventListener("pointerdown",e=>{if(!menu?.contains(e.target))menu?.remove()},true);
 document.addEventListener("keydown",e=>{if(e.key==="Escape")menu?.remove()});
 document.addEventListener("contextmenu",e=>{
   const el=e.target.closest("#desks .seat");if(!el)return;
   e.preventDefault();menu?.remove();
   const target=team.filter(t=>t.room===me.room)[[...el.parentElement.querySelectorAll(".seat")].indexOf(el)];
   openMenu(target,e.clientX,e.clientY);
 },true);
 function openMenu(target,x,y){
   menu?.remove();
   menu=document.createElement("div");menu.className="airMenu";
   menu.innerHTML=buttons()+'<small>Выбери реакцию</small>';document.body.append(menu);
   menu.style.left=Math.min(innerWidth-menu.offsetWidth-8,Math.max(8,x-menu.offsetWidth/2))+"px";
   menu.style.top=Math.max(8,y-menu.offsetHeight-9)+"px";
   menu.onpointerover=e=>{const b=e.target.closest("[data-emote]");if(b)menu.querySelector("small").textContent=b.ariaLabel};
   menu.onclick=e=>{const btn=e.target.closest("[data-emote]");if(btn)fly(target,+btn.dataset.emote);menu.remove()};
 }
 let until=0,who,repeat;
 const strip=document.createElement("div");strip.className="airStrip";
 strip.onclick=e=>{const more=e.target.closest(".airMore");if(more&&who){
     const r=more.getBoundingClientRect();openMenu(who,r.left+r.width/2,r.top);return;
   }
   const b=e.target.closest("[data-emote]");if(b&&who)fly(who,+b.dataset.emote)};
 function talk(){
   const p=team.find(t=>t!==me&&t.room===me.room&&!t.offline&&!t.away&&t.mode==="open");
   if(!p||tx)return;
   repeat?.remove();who=window.demoSpeaker=p;until=Date.now()+(window.throwDemo?90000:24000);
   strip.innerHTML="<b>"+esc(p.name)+" в эфире</b>"+buttons(5)+'<button class="airChoice airMore" aria-label="Ещё реакции">•••</button>';
   people();
 }
 const phones='<svg viewBox="0 0 16 16" aria-hidden="true" shape-rendering="crispEdges"><path fill="currentColor" d="M5 1h6v2H5zM3 3h2v2H3zm8 0h2v2h-2zM1 5h2v3h3v7H2v-2H1zm12 0h2v8h-1v2h-4V8h3z"/></svg>';
 // Preview participants simulate a playing receiver separately from radio mute.
 const receivers=new Map(team.filter(p=>p!==me).map(p=>[p,{playing:true,volume:.45}]));
 window.showAudience=()=>{
   const hosting=window.musicHostHere?.();
   if(!hosting){document.querySelectorAll(".airCount").forEach(el=>el.remove());return}
   const listeners=team.filter(p=>{
     const audio=receivers.get(p);
     return p!==me&&p.room===me.room&&!p.offline&&!stopped(p)&&audio?.playing&&audio.volume>0;
   });
   const n=listeners.length;
   const word=n%100>=11&&n%100<=14?"слушателей":n%10===1?"слушатель":n%10>=2&&n%10<=4?"слушателя":"слушателей";
   for(const el of document.querySelectorAll(".deskTray .tape,#deckPanel .lcd")){
     let badge=el.querySelector(".airCount");
     if(!badge){badge=document.createElement("span");badge.className="airCount";el.append(badge)}
     const names=listeners.map(p=>p.name).join(", ");
     if(badge.dataset.names===names)continue;
     badge.dataset.names=names;
     badge.dataset.count=n;badge.setAttribute("aria-label",n+" "+word+" "+names);
     badge.innerHTML=phones+n+(el.matches(".lcd")?" "+word:"");
     const tip=document.createElement("div");tip.className="earList";
     tip.innerHTML="<b>"+(n?"Слушают":"Пока тихо")+"</b>"+listeners.map(p=>'<div><i style="background:'+p.color+'"></i>'+esc(p.name)+'</div>').join("");
     badge.append(tip);
     badge.onpointerenter=()=>{
       const r=badge.getBoundingClientRect();
       const area=badge.closest('.studio')?.getBoundingClientRect();
       tip.style.left=Math.max(Math.max(0,area?.left??0)+tip.offsetWidth/2+10-r.x,Math.min(Math.min(innerWidth,area?.right??innerWidth)-tip.offsetWidth/2-10-r.x,r.width/2))+"px";
     };
   }
 };
 function tick(){
   window.showAudience();
   if(who&&(Date.now()>until||who.room!==me.room||tx||$("popup").open)){
     menu?.remove();who=window.demoSpeaker=null;strip.remove();$("tuning").classList.remove("airOn");people();
   }
   if(who){
     $("tuning").classList.add("airOn");
     if(!strip.isConnected)$("tuning").append(strip);
     paintVoice("demoSpeaker",.06+Math.random()*.55);
   }else if(!tx&&!repeat?.isConnected){
     repeat=document.createElement("button");repeat.className="airRepeat";repeat.textContent="↻ Повторить эфир";repeat.onclick=talk;
     $("caption").append(repeat);
   }
 }
 const samples=["Давайте после обеда пять минут поболтаем про пятничную встречу.","Я закончил макет. Загляните на общий стол, когда будет минутка.","Всем привет! Сегодня я на связи до шести. Если что, заглядывайте в нашу избу."];
 const colors=["#69d2bb","#ffa859","#e283a1","#9fa6f3","#e7c95a","#91c976"];
 const bins=new Map();let day=new Date().toDateString(),timer,playing;
 function stopTape(){
   clearInterval(timer);if(playing)window.speechSynthesis?.cancel();playing=null;
 }
 function resetDay(){if(day!==new Date().toDateString()){bins.clear();day=new Date().toDateString();stopTape();if($("rackLab"))close()}}
 setInterval(resetDay,3000);
 $("popup").addEventListener("close",stopTape);
 window.openRecorder=()=>{
   resetDay();stopTape();
   const room=me.room;
   if(!bins.has(room))bins.set(room,room===0?[{name:"Лера",text:samples[0],time:"09:12",len:5},{name:"Саша",text:samples[1],time:"10:24",len:4}]:[]);
   const tapes=bins.get(room),fmt=t=>"0:"+String(t).padStart(2,"0");
   show("Диктофон",'<div class="airRack" id="rackLab"></div>');
   const rack=$("rackLab");
   function listen(t,button){
     const old=playing;stopTape();
     rack.querySelectorAll(".playing").forEach(el=>{el.classList.remove("playing");el.querySelector("i").textContent="▶";el.querySelector("small").textContent=el.dataset.label});
     if(old===t)return;
     playing=t;button.classList.add("playing");button.querySelector("i").textContent="■";button.querySelector("small").textContent=t.text;
     const done=()=>{if(playing===t){playing=null;list()}};
     if(window.speechSynthesis){
       const utter=new SpeechSynthesisUtterance(t.text);utter.lang="ru-RU";utter.onend=done;
       speechSynthesis.speak(utter);
     }
     timer=setTimeout(done,(t.len+2)*1000);
   }
   function list(){
     stopTape();
     rack.innerHTML='<div class="tapeRow"><b>Кассеты избы · '+tapes.length+'/6</b><span>До полуночи</span></div>'+
     tapes.map((t,i)=>'<button class="cassette" data-label="'+t.time+' · '+fmt(t.len)+'">'+tapeArt(colors[i],true)+'<span><b>'+t.name+'</b><small>'+t.time+' · '+fmt(t.len)+'</small></span><i>▶</i></button>').join("")+
     (tapes.length<6?'<button class="dub" id="dubNew">●　Записать кассету</button>':'<small>На сегодня все кассеты заняты</small>')+
     '<div class="demoHint">Макет · Пример озвучки без доступа к микрофону</div>';
     rack.querySelectorAll(".cassette").forEach((el,i)=>el.onclick=()=>listen(tapes[i],el));
     if($("dubNew"))$("dubNew").onclick=record;
   }
   function record(){
     stopTape();const t={name:"Я",time:new Date().toTimeString().slice(0,5),text:samples[2],len:0};
     rack.innerHTML='<div class="deckFace playing">'+tapeArt(colors[tapes.length],true)+'<b id="recTime">● 0:00 / 0:30</b><small>Пробная запись · микрофон выключен</small></div><footer><button class="dub alt">Отмена</button><button class="dub" id="finishDub">■ Стоп</button></footer>';
     rack.querySelector(".alt").onclick=list;
     function finish(){
       stopTape();t.len=Math.max(1,t.len);
       rack.innerHTML='<div class="deckFace">'+tapeArt(colors[tapes.length],true)+'<b>Моя кассета · '+fmt(t.len)+'</b><small>'+t.text+'</small></div><footer><button class="dub alt">Перезаписать</button><button class="dub">Оставить в избе</button></footer>';
       rack.querySelector(".alt").onclick=record;
       rack.querySelector("button:last-child").onclick=()=>{tapes.push(t);list();rack.lastElementChild.scrollIntoView({block:"nearest"})};
     }
     $("finishDub").onclick=finish;
     timer=setInterval(()=>{if(!$("recTime"))return stopTape();$("recTime").textContent="● "+fmt(++t.len)+" / 0:30";if(t.len>=30)finish()},1000);
   }
   list();
 };
 const d=layout(me.room);
 if(!d.objects.some(o=>o.id===199))d.objects.push({id:199,x:44,y:53});
 renderDecor();talk();tick();setInterval(tick,120);
 if(window.throwDemo){
   const volley=document.createElement("button");volley.className="airRepeat volley";volley.textContent="Залп от коллег";
   volley.onclick=()=>{
     const peers=team.filter(p=>p!==me&&p.room===me.room&&!p.offline&&!stopped(p));
     if(!peers.length)return;
     volley.disabled=true;
     [5,12,5,12].forEach((id,j)=>setTimeout(()=>fly(me,id,peers[j%peers.length]),j*320));
     setTimeout(()=>volley.disabled=false,1600);
   };
   function dock(){if(!volley.isConnected)$("caption").append(volley)}
   dock();setInterval(dock,200);
 }
})();