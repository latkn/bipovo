  const atlasKey = "bipovo.preview.atlas";
  const keyOf = v => v.id || v.code;
  const atlas = new Map((read(atlasKey) || []).map(e => [keyOf(e.place),e]));
  function storeDoor(entry) {
    if (!keyOf(entry.place) || entry.role === "solo") return;
    if(entry.role==="guest" && atlas.get(keyOf(entry.place))?.role==="host")return;
    atlas.set(keyOf(entry.place),entry);
    write(atlasKey,[...atlas.values()]);
  }
  function hostDoor(v) {
    return {place:v,role:"host",name:v.host,color:v.color,index:0};
  }
  function posts(){
    const keys = [...memory.keys()];
    try {keys.push(...Object.keys(localStorage))} catch {}
    return [...new Set(keys)].filter(k=>k.startsWith(prefix));
  }
  if (!read(atlasKey)) {
    for (const k of posts()) {
      const v=read(k);
      if(v?.title && v.host && keyOf(v) && (!atlas.has(keyOf(v)) || v.expires>atlas.get(keyOf(v)).place.expires))
        storeDoor(hostDoor(v));
    }
    if(saved()) storeDoor(hostDoor(saved()));
    if(read(lastDoor)?.place) storeDoor(read(lastDoor));
    if(location.pathname.endsWith("/Bipovo-villages.html")){
      storeDoor(hostDoor({id:"work",title:"Рабочий бор",host:"Миша",color:"#ffae69"}));
      storeDoor({place:{...sample,title:"Родные берега"},role:"guest",name:"Миша",color:"#86d9b7",index:0});
      storeDoor(hostDoor({id:"test",title:"Песочница",host:"Миша",color:"#c7b4ee"}));
    }
  }
  function forget(k){
    memory.delete(k);
    try {localStorage.removeItem(k)} catch {}
  }
  function manage(entry,confirm=false){
    const v=entry.place, owner=entry.role==="host", id=keyOf(v);
    const remove=owner?"Удалить деревню":"Убрать из списка";
    card("manage",confirm?remove:"Моя деревня",
      '<form id="editVillage">'+(confirm?
        '<p>«'+esc(v.title)+'»</p><p>'+(owner?"Деревня и её приглашения исчезнут из макета. Вернуть их не получится.":"Деревня останется у владельца. Чтобы вернуться, понадобится приглашение.")+'</p>':
        owner?'<label>Название деревни<input id="renameVillage" required maxlength="30"></label>':'<p>«'+esc(v.title)+'» · В гостях</p>')+
      '<div class="atlasActions">'+(confirm||owner?'<button class="mainKey" type="submit">'+(confirm?remove:"Сохранить")+'</button>':"")+
      button("removeVillage",confirm?"Отмена":remove,"bareKey")+'</div></form>',start);
    if($("renameVillage")) $("renameVillage").value=v.title;
    bind("removeVillage",()=>confirm?start():manage(entry,true));
    $("editVillage").onsubmit=e=>{
      e.preventDefault();
      if(!confirm){
        const title=$("renameVillage").value.trim();
        if(!title)return;
        v.title=title;
        storeDoor(entry);
      }else{
        atlas.delete(id);
        write(atlasKey,[...atlas.values()]);
      }
      for(const k of [lastDoor,recentKey,...(owner?posts():[])]){
        const data=read(k), target=k===lastDoor?data?.place:data;
        if(!target||keyOf(target)!==id) continue;
        if(confirm)forget(k);
        else {target.title=v.title;write(k,data)}
      }
      if(place&&keyOf(place)===id){
        if(confirm)place=null;
        else {place.title=v.title;$("townLabel").textContent=v.title}
      }
      start();
    };
  }
  function sampleResidents(v){
    return v.id==="work"?[["Лера","Саша"],["Аня"],[]]:
      v.demo&&v.title==="Родные берега"?[["Мама"],[],["Папа"]]:
      v.id==="test"?[[],[],[]]:null;
  }
  function litVillage(v,i){
    const people=sampleResidents(v);
    const art=town.querySelector(".land").cloneNode(true);
    art.setAttribute("aria-hidden","true");
    const groups=[...art.querySelectorAll("g")].filter(g=>g.querySelector('rect[y="81"][width="18"]'));
    groups.forEach((g,j)=>{
      const lit=people?.[j]?.length;
      for(const pane of g.querySelectorAll('rect[y="83"][width="14"],rect[y="84"][width="14"]')){
        pane.setAttribute("fill",lit?(pane.getAttribute("y")==="84"?"#fffac2":"#ffba53"):"#303152");
        if(lit)pane.classList.add("warmPane");
      }
    });
    const names=people?.flat();
    return {scene:'<div class="hamlet tone'+(i%3)+'">'+art.outerHTML+'</div>',
      list:'<span class="neighbors">'+(!names?'Нет данных':names.length?'<i></i>'+names.map(esc).join(" · "):'Никого онлайн')+'</span>'};
  }
  function atlasMenu(){
    const entries=[...atlas.values()], last=read(lastDoor)?.place;
    const islands=entries.map(({place:v,role:r,index},i)=>{
      const {scene,list}=litVillage(v,i);
      const recent=last&&keyOf(last)===keyOf(v);
      return '<div class="island"><button class="travel" id="travel'+i+'"><small>'+
        (recent?"Последний вход":r==="host"?"Своя деревня":"В гостях")+
        '</small>'+scene+'<b>'+esc(v.title)+'</b></button><button class="vEdit" id="edit'+i+'" aria-label="Управление · '+esc(v.title)+'">•••</button>'+list+'</div>';
    }).join("");
    front("atlas",'<h1>'+map.logo+heading("Мои деревни")+'</h1><div class="islands">'+islands+
      '</div><div class="atlasActions">'+button("createTown",pixel("home")+"Создать деревню")+button("joinTown",pixel("mail")+"По приглашению","aquaKey")+
      '</div><div class="extraStarts">'+button("playSolo","Побыть одному","bareKey")+button("tryCrowd","15 человек","bareKey")+
      (last?button("logOut","Выйти из деревни","bareKey"):"")+'</div>',null);
    entries.forEach((entry,i)=>{
      bind("travel"+i,()=>{
        activate(entry.place,entry.role,entry.name,entry.color);
        map.select(rooms[entry.index]?entry.index:0);
        map.enter(false);
        remember();
      });
      bind("edit"+i,()=>manage(entry));
    });
    bind("logOut",()=>{forget(lastDoor);place=null;start()});
  }
