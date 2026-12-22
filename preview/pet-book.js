// Standalone UX preview. Ownership here is simulated, never an authorization check.
const ownToy=t=>t?.author==="self";
window.toyOwner=i=>ownToy(library[i])?"Мой предмет":library[i]?.author;
function animal(gray){
 const rows=[
 "..#.....#....","..##...##....","..#p###p#....",".#ooooooo#...",".#osoooso#...",".#o#ooo#o#..#",".#wwppwww#.#o#","..#wwwww#..#s#","..#sowoo#..#o#","..#oowoo###s#","..#oowoooso#.","..#ww#ww###..","...##.##....."];
 const c=document.createElement("canvas");c.width=56;c.height=52;
 const g=c.getContext("2d"), colors={"#":"#362437",o:gray?"#aaa0cd":"#ffac51",s:gray?"#786ca3":"#ce6228",p:"#ff8993",w:"#fff2d6"};
 rows.forEach((row,y)=>[...row].forEach((ch,x)=>{if(colors[ch]){g.fillStyle=colors[ch];g.fillRect(x*4,y*4,4,4)}}));
 return c.toDataURL();
}
function seedPets(){
 if(localStorage.getItem(inventoryKey))return;
 library.push({title:"Читос",author:"Саша П.",url:animal(false),trick:"jump"},{title:"Плюша",author:"self",url:animal(true),trick:"jump"});
 const d=ensure(layout(me.room));
 d.objects=d.objects.filter(o=>o.id===110);
 d.objects.push(placed(8,23,76),placed(9,65,68));saveRooms();
}
function managePets(){
 hideChest();
 const rows=library.map((t,i)=>!ownToy(t)?"":'<button class="petRow" data-editpet="'+i+'"><img alt="" src="'+t.url+'"><span>'+esc(t.title||"Без имени")+'</span><b>Изменить</b></button>').join("");
 show("Мои предметы",'<div class="petBook">'+(rows||'<p class="hint">Здесь появятся твои предметы.</p>')+'<button id="newPet" class="primary">＋ Добавить предмет</button></div>',"furnish");
 $("newPet").onclick=()=>customToy();
 $("content").querySelectorAll("[data-editpet]").forEach(b=>b.onclick=()=>editPet(+b.dataset.editpet));
}
function editPet(i){
 const t=library[i];if(!ownToy(t))return;
 customToy(i);
 $("heading").innerHTML=heading("Мой предмет");
 $("content").querySelector("details")?.remove();
 $("content").querySelector(".group").remove();
 $("toyPreview").innerHTML='<img class="petPicture" alt="" src="'+t.url+'">';
 $("toyName").value=t.title;
 $("toyTrick").value=t.trick||"jump";
 $("toyHint").textContent="Изменения увидят все в деревне.";
 $("keepToy").textContent="Сохранить";
 $("keepToy").disabled=false;
 $("keepToy").insertAdjacentHTML("afterend",'<button class="petRemove" id="removePet">Удалить предмет</button>');
 $("removePet").onclick=()=>{
  show("Удалить предмет?",'<div class="petBook"><img class="petPicture" alt="" src="'+t.url+'"><p>'+esc(t.title||"Предмет")+' исчезнет из сундука и со всех столов деревни.</p><button id="cancelPet" class="primary">Оставить</button><button class="petRemove" id="confirmPet">Удалить у всех</button></div>');
  $("cancelPet").onclick=()=>editPet(i);
  $("confirmPet").onclick=()=>{
    if(library[i]!==t||!ownToy(t))return;
    const id=i+8, shift=v=>v>id&&v<8+library.length?v-1:v;
    for(const d of furniture)if(d){
      d.objects=(d.objects||[]).filter(o=>o.id!==id).map(o=>({...o,id:shift(o.id)}));
      if(d.slots)d.slots=d.slots.map(v=>v===id?null:shift(v));
    }
    library.splice(i,1);saveRooms();renderDecor();managePets();
  };
 };
}
document.addEventListener("contextmenu",e=>{
 const item=e.target.closest(".placed[data-prop]");if(!item)return;
 const i=+item.dataset.prop-8;if(!library[i])return;
 e.preventDefault();e.stopImmediatePropagation();
 if(ownToy(library[i]))editPet(i);
},true);
