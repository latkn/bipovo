// Runs in the workshop closure. The server verifies each change independently.
const ownToy=t=>!!t && !isPrint(t) && (model.solo || !!me.id && model.scene?.toyCreators?.[library.indexOf(t)]===me.id);
function managePets(){
 hideChest();
 const rows=library.map((t,i)=>!ownToy(t)?"":'<button class="petRow" data-editpet="'+i+'"><img alt="" src="'+t.url+'"><span>'+esc(t.title||"Без имени")+'</span><b>Изменить</b></button>').join("");
 show("Мои предметы",'<div class="petBook">'+(rows||'<p class="hint">Здесь появятся твои предметы.</p>')+'<button id="newPet" class="primary">＋ Добавить предмет</button></div>',"furnish");
 $("newPet").onclick=()=>customToy();
 const entries=library.slice();
 $("content").querySelectorAll("[data-editpet]").forEach(b=>b.onclick=()=>{
   const i=+b.dataset.editpet;
   if(entries[i]!==library[i])return managePets();
   editPet(i)
 });
}
function commitPet(i,t,value){
 if(i!==undefined && (!ownToy(t)||library[i]!==t)){
   managePets();notice("Коллекция изменилась. Выбери предмет ещё раз.");return;
 }
 if(i!==undefined&&!model.solo){
   if(!model.toyEditing)return notice("Обновите Бипово на компьютере хозяина деревни");
   if(!sendScene(snapshot(),{toyChange:{index:i,value}}))return;
 }else{
   const next=snapshot();
   next.library=library.slice();
   if(i===undefined)next.library.push(value);
   else if(value)next.library[i]=value;
   else{
     const id=i+8, shift=v=>v>id&&v<8+library.length?v-1:v;
     for(const d of next.rooms){
       d.objects=(d.objects||[]).filter(o=>o.id!==id).map(o=>({...o,id:shift(o.id)}));
       if(d.spent)d.spent=d.spent.filter(v=>v!==id).map(shift);
       if(d.slots)d.slots=d.slots.map(v=>v===id?null:shift(v));
     }
     next.library.splice(i,1);
   }
   if(!sendScene(next))return;
 }
 close();
}
function editPet(i){
 const t=library[i];if(!ownToy(t))return;
 customToy(i);
 $("heading").innerHTML=heading("Мой предмет");
 $("content").querySelector("details")?.remove();
 $("content").querySelector(".group")?.remove();
 $("toyPreview").innerHTML='<img class="petPicture" alt="" src="'+t.url+'">';
 $("toyName").value=t.title;
 $("toyTrick").value=t.trick||"jump";
 $("toyHint").textContent="Изменения увидят все в деревне.";
 $("keepToy").textContent="Сохранить";
 $("keepToy").disabled=false;
 $("keepToy").insertAdjacentHTML("afterend",'<button class="petRemove" id="removePet">Удалить предмет</button>');
 $("removePet").onclick=()=>{
  show("Удалить предмет?",'<div class="petBook"><img class="petPicture" alt="" src="'+t.url+'"><p>'+esc(t.title||"Предмет")+' исчезнет из сундука и со всех столов деревни.</p><button id="cancelPet" class="primary">Оставить</button><button class="petRemove" id="confirmPet">Удалить у всех</button></div>');
  $("cancelPet").onclick=()=>library[i]===t?editPet(i):managePets();
  $("confirmPet").onclick=()=>commitPet(i,t,null);
 };
}
document.addEventListener("contextmenu",e=>{
 const item=e.target.closest(".placed[data-prop]");if(!item)return;
 const i=+item.dataset.prop-8;if(!library[i]||isPrint(library[i]))return;
 e.preventDefault();e.stopImmediatePropagation();
 if(ownToy(library[i]))editPet(i);
},true);
