(()=>{
const styles=["Рассвет","Закат","Лунная ночь","Сирень"];
const items=["Монстера","Аквариум","Кот","Кактус","Книги","Ёлка","Магнитофон","Пусто"];
const views=["none","hue-rotate(315deg) saturate(1.35) sepia(.24)","hue-rotate(42deg) brightness(.53) saturate(1.5)","hue-rotate(85deg)"];
const inventoryKey="efir.workshop.rooms.v1";
let furniture=[],backup,officeTitle="Наш офис";
function layout(i){
  return furniture[i]??={sky:i%4,left:[0,1,2][i%3],right:6};
}
function sprite(id){
  const ink="#232e42",cream="#ffefc4",yellow="#ffbd58",teal="#6ad3bd",red="#ff775f";
  const r=(x,y,w,h,c=ink)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}"/>`;
  let art=r(3,30,34,2,"#733d4533");
  if(id===6){
    art+=r(8,6,24,7)+r(10,8,20,5,"#db9661")+r(12,9,16,5)+r(4,10,5,3)+r(32,10,4,3)+r(1,12,38,18)+r(3,14,34,14,yellow)+r(3,26,34,2,"#d97847")+r(14,15,12,5)+r(15,16,10,2,teal)+r(20,15,1,4,red)+r(14,21,12,6)+r(15,22,10,4,"#8992a3")+r(16,23,8,2)+r(17,23,2,2,cream)+r(21,23,2,2,cream)+r(31,11,3,1,red);
    for(const x of [4,27])art+='<g class="woofer">'+r(x,18,9,6)+r(x+1,16,7,10)+r(x+2,18,5,6,"#53617b")+r(x+3,19,3,4)+r(x+3,19,1,1,cream)+'</g>';
    art+='<g class="vibes" fill="none" stroke="currentColor" stroke-width="1.3"><path d="M0 17h-1v2h-1v4h1v2h1M40 17h1v2h1v4h-1v2h-1"/><path d="M-3 15h-1v2h-1v2h-1v4h1v2h1v2h1M43 15h1v2h1v2h1v4h-1v2h-1v2h-1"/></g>';
    art+='<g class="notes"><path fill="#253448" d="M33 8V2h6v5h-3V5h2V4h-4v5h-3V7h2zM3 7V2h4v2H4v5H1V7z"/></g>';
  }else if(id===1){
    art+=r(2,9,36,22)+r(4,11,32,16,"#80e2e8")+r(4,17,32,10,"#39afcd")+r(4,25,32,2,yellow)+r(5,12,29,1,cream)+r(8,19,2,6,"#19806f")+r(10,17,2,6,"#28a580")+r(30,21,2,4,"#378059")+r(26,14,2,2,cream)+r(24,17,1,1,cream)+r(14,17,3,5,red)+r(17,18,9,4,red)+r(18,17,6,6,yellow)+r(22,18,2,2)+r(6,29,28,1,"#485678");
  }else if(id===2){
    art+=r(5,26,30,4)+r(7,20,25,9)+r(8,17,17,11,"#ef9b52")+r(16,12,17,14)+r(16,8,4,6)+r(29,8,4,6)+r(18,14,13,10,yellow)+r(19,18,3,1)+r(27,18,3,1)+r(24,20,2,1)+r(20,22,9,2,cream)+r(3,23,13,5)+r(4,24,11,3,yellow)+r(6,24,2,3,"#bd6639")+r(11,24,2,3,"#bd6639")+r(18,26,13,2,cream);
  }else if(id===4){
    [teal,red,cream].forEach((c,j)=>{const x=3+j%2*4,y=25-j*5;art+=r(x,y,29,6)+r(x+1,y+1,27,4,c)+r(x+6,y+2,21,2,cream)});
    art+=r(13,7,12,8)+r(25,8,4,5)+r(14,8,10,6,cream)+r(16,10,1,2)+r(21,10,1,2);
  }else if(id!==7){
    art+=r(12,21,16,10)+r(14,22,12,8,"#e17d57")+r(10,20,20,5)+r(11,21,18,2,cream);
    if(id===5){
      for(let j=0;j<5;j++)art+=r(17-j*2,4+j*3,6+4*j,5)+r(18-j*2,5+j*3,4+4*j,3,"#369572")+r(19+(j%2?j:-j),6+j*3,2,2,j%2?yellow:red);
      art+=r(19,0,2,5,yellow)+r(17,2,6,2,yellow);
    }else if(id===3){
      art+=r(16,4,8,17)+r(18,5,4,15,teal)+r(9,10,5,8)+r(12,15,6,3)+r(23,12,7,3)+r(27,8,4,6)+r(19,3,4,4,red)+r(18,10,1,2)+r(21,10,1,2);
    }else{
      art+=r(19,8,2,13);
      for(const [x,y,c] of [[5,10,"#53ab71"],[16,1,"#8ac760"],[24,7,"#47a982"],[14,10,"#60c289"]])art+=r(x,y+2,12,7)+r(x+2,y,8,11)+r(x+1,y+3,10,5,c)+r(x+3,y+1,6,9,c)+r(x+5,y+2,1,6,"#247059");
    }
  }
  return '<svg class="toy" viewBox="0 0 40 32" shape-rendering="crispEdges" aria-hidden="true">'+(id===7?'':art)+'</svg>';
}
const chestArt='<svg class="toy" viewBox="0 0 40 32" shape-rendering="crispEdges" aria-hidden="true"><path fill="#352c39" d="M3 9h3V6h28v3h3v20H3z"/><path fill="#af5941" d="M5 10h3V8h24v2h3v6H5zm0 8h30v9H5z"/><path fill="#ef9355" d="M6 11h28v3H6zm1 8h26v3H7z"/><path fill="#ffd47a" d="M8 8h3v8H8zm21 0h3v8h-3zM8 18h3v9H8zm21 0h3v9h-3zM16 14h8v8h-8z"/><path fill="#392f43" d="M19 16h2v4h-2z"/><path fill="#fff3ac" d="M4 1h2v6H4zM2 3h6v2H2zm32-2h2v4h-2z"/></svg>';
const promptText="Преврати предмет или питомца с приложенного фото в маленький предмет для пиксельного офиса. Сохрани узнаваемую позу, окрас и особые приметы. Один объект целиком, вид спереди с чуть видимой верхней гранью, как на столе. Пиксель-арт 48 × 48, тёмный ступенчатый контур, 8–12 цветов, свет сверху слева. Прозрачный фон PNG, без текста, рамок, пола, людей и декора. Центрируй объект, оставь по краям 2 пикселя.";
function dayKey(){const d=new Date();return d.toDateString()}
function placed(id,x=50,y=65){return {id,x,y}}
let library=[],dragging=null,previousRoom=-1;
function ensure(d){
  if(!d.objects)d.objects=[d.left,d.right].flatMap((id,k)=>id<6?[placed(id,k?78:13,65)]:[]);
  if(d.day&&d.day!==dayKey()){d.objects=[];delete d.tapeX;delete d.tapeY;}
  if(new Set(d.objects.map(o=>o.id)).size!==d.objects.length)d.objects=[...new Map(d.objects.map(o=>[o.id,o])).values()];
  d.day=dayKey();
  return d;
}
const collectibles=[
  ["Резиновый утёнок",[
    "   ####", "  #yyyy#", " #ywy#yy#", " #yyy#yy#", "##oyyyyy#    ##", "#oooyyy#####yy#", " ###yyyyyyyyyy#", "  #yyyyoooyyy#", "  #yyyyyyyyo#", "   #ooooooo#", "    #######"]],
  ["Гриб-мухомор",[
    "     #####","   ##rrwwr##","  #wwrrwwrrr#"," #rwwrrrrrwwr#"," #rrrrwwrrwwr#","#rwwrrwwrrrrrr#","#rwwrrrrrrrwwr#"," #ror#####ror#","  ###wcccw###","    #c#c#c#","    #ccccc#","   #wcccccw#","    #######"]],
  ["Игровая приставка",[
    "   #########","  #wwwwwwwws#","  #w#######s#","  #w#gtttg#s#","  #w#tggtt#s#","  #w#ttggt#s#","  #w#######s#","  #wwwwwwwws#","  #ww#wwwwrs#","  #w###wwrws#","  #ww#wwwwws#","  #wwwwssws#","  #sssssss#","   #######"]],
  ["Лава-лампа",[
    "     #####","     #sss#","     #####","     #ppr#","    #pprrp#","    #wpppp#","    #wppyp#","   #pwpyypp#","   #ppryppp#","   #prrppyp#","   #orryyyy#","    #######","    #sssss#","   #wwsssss#","   #########"]],
  ["Пончик",[
    "    #######","  ##ppwpppp##"," #pwpprppywpp#"," #prpp###ppyp#","#ppyp#   #pppp#","#pwpp#   #prwp#","#ppprp###ppppp#","#opwppppwyppop#"," #ooppypopooo#"," #booooooooob#","  ##bbbbbbb##","    #######"]],
  ["Привидение",[
    "     #####","   ##wwwww##","  #wwwwwwwww#","  #wwwwwwwww#","  #ww##w##ww#","  #ww##w##ww#","##wpwwwwwwwpw##","#wwwwwwwwwwwww#"," ##wwwwwwwww##","  #wwwwwwwww#","  #wwswwwwws#","  #ws#swws#s#","   ##  ##  #"]],
  ["Фотоаппарат",[
    "     #####"," ## #sssss#","###############","#wwwwwwwwwyyys#","#www#####wwwss#","#ss#ttttt#ssss#","###ttwwggt#####","#s#twggggt#sss#","#s#tgggggt#sss#","#ss#ttttt#ssss#","#www#####wwwss#","###############"]],
  ["Коробка лапши",[
    "           # #","          # #","         # #","        # #","  ###########"," #yyyyoyyyyoy#","###############","#wwwwwwwwwwwww#"," #rrrwwwwwrrr#"," #rrwwrrrwwrr#"," #rrwwrrrwwrr#","  #rrwwwwwrr#","  #wwwwwwwss#","   #########"]],
  ["Бонсай",[
    "      ####","    ##lllg##","   #llllgggg#","    ##gggg##","  ##  #b##  ##"," #ll##bb# ##ll#","#llggg#bb#llggg#"," #ggg# #b##ggg#","  ### #bb# ###","     #bb#","   ##bbb##","  ###########","  #ttttttttt#","   #ggggggg#","    #######"]],
  ["Будильник",[
    "  ###     ###"," #rrr#   #rrr#","#rrr#######rrr#"," ##rrwwwwwrr##","  #rww#wwwwr#"," #rwww#wwwwwr#"," #rwww#wwwwwr#"," #rw#ww###wwr#"," #rwwwwwwwwwr#","  #rwwwwwwwr#","   #rrwwwrr#","    #######","   ##     ##"]]
];
function collectible(id){
  const colors={"#":"#262b41",w:"#fff9ec",s:"#9daac1",y:"#ffdb58",o:"#f79940",r:"#fa6455",p:"#f69cce",c:"#ffe3ae",b:"#955644",t:"#79dfce",g:"#2d766b",l:"#84c95c"};
  const rows=collectibles[id-100][1];
  const pixels=rows.map((row,y)=>[...row].map((c,x)=>c===" "?"":'<rect x="'+(x+2)+'" y="'+(y+15-rows.length)+'" width="1" height="1" fill="'+colors[c]+'"/>').join("")).join("");
  return '<svg class="toy" viewBox="0 0 20 16" shape-rendering="crispEdges" aria-hidden="true">'+pixels+'</svg>';
}
function stock(){
  const d=ensure(layout(me.room));
  const taken=new Set(d.objects.map(o=>o.id));
  const ids=[...(d.deckState==="stored"?[6]:[]),...library.map((_,i)=>8+i).reverse(),0,1,2,3,4,5,...collectibles.map((_,i)=>100+i)];
  return ids.filter(id=>!taken.has(id));
}

function itemName(id){return id>=100?collectibles[id-100][0]:id<=6?items[id]:library[id-8]?.title||"Предмет"}
function art(id){return id>=100?collectible(id):id<=6?sprite(id):'<img draggable="false" alt="" src="'+library[id-8].url+'">'}
function guest(){return me.room===1&&!layout(1).deckState}
function storeDeck(){
  const d=layout(me.room);
  if(hostRoom===me.room)hostRoom=-1;
  if(playing===me.room)stopTrack();
  d.deckState="stored";
  delete d.tapeX;delete d.tapeY;
  saveRooms();renderDecor();
  notice("Магнитофон в сундуке. В кабинете тишина.");
}
function renderDecor(){
  hideChest();
  const d=ensure(layout(me.room)),view=document.querySelector(".studio .view");
  if(previousRoom!==me.room){
    if(previousRoom===1)stopTrack();
    previousRoom=me.room;
  }
  view.classList.toggle("photo",!!d.picture);
  view.style.backgroundImage=d.picture?"url("+d.picture+")":"";
  view.style.filter=d.picture?"none":views[d.sky];
  if(!document.querySelector(".skyEdit"))view.parentElement.insertAdjacentHTML("beforeend",btn("landscape",'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8" cy="9" r="1"/><path d="m3 17 5-5 4 4 4-6 5 7"/></svg>',"skyEdit",'title="Изменить вид из окна" aria-label="Изменить вид из окна"'));
  document.querySelectorAll(".studio .deskTray").forEach(x=>x.remove());
  view.parentElement.insertAdjacentHTML("beforeend",'<div class="deskTray">'+
    btn("furnish",chestArt+chestOpen,"chest",'aria-label="Открыть сундук"')+
    '<div class="playmat">'+d.objects.map(({id,x,y},i)=>'<button class="placed" data-object="'+i+'" style="left:'+x+'%;top:'+y+'%" title="'+esc(itemName(id))+' · Перетащи в сундук, чтобы убрать" aria-label="'+esc(itemName(id))+'">'+art(id)+'</button>').join("")+'</div>'+
    (d.deckState==="stored"?"":btn("deck",sprite(6)+(guest()?'<span>♫ Матвей</span>':""),"tape"+(guest()?" liveDeck":""),'aria-label="Магнитофон" title="Открыть магнитофон · В сундук — выключить для всех"'))+'</div>');
  if(d.deckState!=="stored"&&d.tapeX!=null)positionDeck(document.querySelector(".tape"),d.tapeX,d.tapeY??75);
  mixMusic();
}
const chestOpen='<svg class="toy opened" viewBox="0 0 40 32" shape-rendering="crispEdges" aria-hidden="true"><path fill="#352c39" d="M5 2h30v3h2v24H3V5h2z"/><path fill="#da8346" d="M5 5h30v9H5z"/><path fill="#6c3740" d="M7 6h26v6H7z"/><path fill="#ffdb74" d="M6 14h28v5H6zM17 8h6v6h-6z"/><path fill="#fff3ac" d="M10 6h2v8h-2zM7 9h8v2H7zm21 1h2v6h-2zm-2 2h6v2h-6z"/><path fill="#ae5941" d="M5 19h30v8H5z"/><path fill="#ffbb57" d="M8 19h3v8H8zm21 0h3v8h-3zm-13 0h8v4h-8z"/></svg>';
const scenePrompt="Преврати приложенную фотографию в панорамный пиксельный пейзаж для фона виртуального офиса. Сохрани узнаваемые дома, рельеф, освещение и погоду. Кадр 4:1, без оконной рамы, стекла, интерьера и текста. Ретро 16-bit pixel art, крупные чёткие пиксели, без размытия. Главные детали размести в средней полосе, оставь спокойные участки сверху и снизу под статусы и компьютеры. Не добавляй людей, адреса и номера. Выдай только изображение.";
function copyBox(text){
  return '<div class="copyBox"><textarea id="toyPrompt" aria-label="Промпт" rows="6" readonly>'+esc(text)+'</textarea>'+btn("copyToy",icon("duplicate"),"copyIcon",'title="Скопировать промпт" aria-label="Скопировать промпт"')+'<span role="status"></span></div>';
}
const galleryKey="efir.workshop.views";
function gallery(){
  try{return JSON.parse(localStorage.getItem(galleryKey)||"[]").filter(v=>typeof v.title==="string"&&/^data:image\/(webp|png);base64,[A-Za-z0-9+/=]+$/.test(v.url))}
  catch{return []}
}
let pull=null;
function hideChest(){
  pull?.ghost?.remove();
  pull=null;
  document.querySelector(".deskTray")?.classList.remove("readyDrop");
  document.querySelector(".chest")?.setAttribute("aria-expanded","false");
  $("chestBox")?.remove();
}
function alignChest(){
  const box=$("chestBox"),anchor=document.querySelector(".chest");
  if(!box||!anchor)return;
  const r=anchor.getBoundingClientRect();
  const left=Math.max(6,Math.min(innerWidth-box.offsetWidth-6,r.left));
  box.style.left=left+"px";
  box.style.setProperty("--tail",r.left+r.width/2-left+"px");
  box.querySelector(".toys").style.maxHeight=Math.max(60,Math.min(230,r.top-72))+"px";
  box.style.top=Math.max(5,r.top-box.offsetHeight-11)+"px";
}
function furnish(){
  if($("chestBox")){hideChest();return}
  if($("popup").open)close();
  const anchor=document.querySelector(".chest");
  if(!anchor)return;
  if(anchor.getBoundingClientRect().top<170)anchor.scrollIntoView({block:"center"});
  anchor.setAttribute("aria-expanded","true");
  anchor.setAttribute("aria-controls","chestBox");
  const box=document.createElement("section");
  box.id="chestBox";box.setAttribute("aria-label","Сундук");
  box.innerHTML='<div class="chestHead"><b>Сундук</b>'+btn("customToy",icon("plus")+"Свой предмет","addGift")+
    '<button aria-label="Закрыть сундук" class="foldChest">'+icon("close")+'</button></div><div class="toys">'+
    stock().map(id=>btn("toy:"+id,art(id),"",'title="'+esc(itemName(id))+'" aria-label="'+esc(itemName(id))+'"')).join("")+'</div>';
  document.body.append(box);alignChest();
  box.querySelector(".foldChest").onclick=hideChest;
  box.onpointerdown=e=>{
    const el=e.target.closest('[data-act^="toy:"]');
    if(!el||pull||e.button!==0||!e.isPrimary)return;
    el.setPointerCapture(e.pointerId);
    pull={el,id:Number(el.dataset.act.split(":")[1]),p:e.pointerId,x:e.clientX,y:e.clientY};
  };
  box.onpointermove=e=>{
    if(!pull||pull.p!==e.pointerId)return;
    if(!pull.ghost){
      if(Math.hypot(e.clientX-pull.x,e.clientY-pull.y)<5)return;
      const ghost=document.createElement("div");
      ghost.id="toyGhost";ghost.innerHTML=art(pull.id);
      document.body.append(ghost);pull.ghost=ghost;
      box.classList.add("pulling");
    }
    const point=dropPoint(e);
    pull.ghost.classList.toggle("valid",!!point);
    document.querySelector(".deskTray").classList.toggle("readyDrop",!!point);
    pull.ghost.style.left=e.clientX+"px";pull.ghost.style.top=e.clientY+"px";
  };
  box.onpointerup=e=>{
    if(!pull||pull.p!==e.pointerId)return;
    const {id,ghost}=pull;
    if(!ghost){pull=null;return}
    suppressDropClick(e);
    const point=dropPoint(e);
    hideChest();
    if(point)addToy(id,point);
    else furnish();
  };
  box.onpointercancel=hideChest;
}
function positionDeck(el,x,y){
  el.style.left="clamp(var(--deck-min,120px), "+x+"%, calc(100% - 40px))";
  el.style.top="calc(var(--mat-top,28px) + "+y/100+" * (100% - var(--mat-top,28px) - var(--mat-bottom,39px)))";
  el.style.transform="translate(-50%,-50%)";
  el.style.bottom="auto";
}
function dropPoint(e){
  const desk=document.querySelector(".deskTray").getBoundingClientRect();
  const mat=document.querySelector(".playmat").getBoundingClientRect();
  const chest=document.querySelector(".chest").getBoundingClientRect();
  if(e.clientY<desk.top||e.clientY>desk.bottom||e.clientX<chest.right||e.clientX>desk.right)return null;
  const clamp=x=>Math.max(0,Math.min(100,x));
  return {x:clamp((e.clientX-mat.left)*100/mat.width),y:clamp((e.clientY-mat.top)*100/mat.height),
    tapeX:Math.max((chest.right-desk.left+38)*100/desk.width,Math.min(100-4000/desk.width,(e.clientX-desk.left)*100/desk.width))};
}
window.addEventListener("resize",alignChest);
window.addEventListener("scroll",alignChest);
window.addEventListener("blur",hideChest);
document.addEventListener("pointerdown",e=>{
  if(!e.target.closest("#chestBox,.chest"))hideChest();
},true);
document.addEventListener("keydown",e=>{
  if(e.key==="Escape"&&$("chestBox")){hideChest();document.querySelector(".chest")?.focus()}
});

function scenery(){
  const d=layout(me.room);
  show("Вид из окна",'<div class="panorama" id="skySample"></div>'+
    '<label class="field skyField">Пейзаж<select id="skyList"></select></label>'+
    '<label class="loadSong">Выбрать картинку<input id="sceneFile" type="file" accept="image/png,image/webp,image/jpeg" hidden></label>'+
    '<p id="sceneHint" class="hint">Подойдёт фото или готовый фон. Посмотри, как будет выглядеть панорама.</p>'+
    '<details class="promptBox"><summary>Промпт для своей фотографии</summary>'+copyBox(scenePrompt)+'</details>'+
    '<div class="actions">'+btn("close","Закрыть")+'<button class="primary" id="applySky" disabled>Установить в кабинете</button></div>');
  $("popup").classList.add("atelier");
  const sample=$("skySample"),apply=$("applySky"),input=$("sceneFile");
  const list=$("skyList"),photos=gallery();
  if(d.picture&&!photos.some(x=>x.url===d.picture))photos.unshift({url:d.picture,title:"Фон кабинета"});
  styles.forEach((name,i)=>list.add(new Option(name,String(i))));
  photos.forEach((p,i)=>list.add(new Option(p.title,String(i+styles.length))));
  list.selectedIndex=d.picture?styles.length+photos.findIndex(x=>x.url===d.picture):d.sky;
  let picture=d.picture,sky=d.sky,seq=0;
  function preview(url,sky){
    sample.style.backgroundImage=url?'url('+url+')':getComputedStyle(document.querySelector(".studio .view"),"::after").backgroundImage;
    sample.style.filter=url?"none":views[sky];
  }
  preview(d.picture,d.sky);
  list.onchange=()=>{
    seq++;
    const i=list.selectedIndex;
    picture=photos[i-styles.length]?.url;
    if(!picture)sky=i;
    input.value="";preview(picture,sky);
    apply.disabled=picture===d.picture&&sky===d.sky;
    $("sceneHint").textContent="Фон изменится только в этом кабинете.";
  };
  input.onchange=async()=>{
    const f=input.files[0];if(!f)return;const ticket=++seq;
    apply.disabled=true;
    try{
      if(!["image/jpeg","image/png","image/webp"].includes(f.type)||f.size>12000000)throw Error();
      const img=await createImageBitmap(f);
      if(ticket!==seq||!apply.isConnected){img.close();return}
      const c=document.createElement("canvas");c.width=320;c.height=80;
      const scale=Math.max(320/img.width,80/img.height),w=scale*img.width,h=scale*img.height;
      c.getContext("2d").drawImage(img,(320-w)/2,(80-h)/2,w,h);img.close();
      picture=c.toDataURL("image/webp",.93);
      preview(picture);apply.disabled=false;
      $("sceneHint").textContent="Проверь кадр. Фон сохранится в файле офиса.";
      let i=photos.findIndex(x=>x.url===picture);
      if(i<0){i=photos.length;const title=f.name.replace(/\.[^.]*$/,"").slice(0,42)||"Мой фон";
        photos.push({title,url:picture});list.add(new Option(title,String(styles.length+i)))}
      list.selectedIndex=styles.length+i;
    }catch{if(apply.isConnected)$("sceneHint").textContent="Выбери PNG, JPEG или WebP до 12 МБ."}
  };
  apply.onclick=()=>{
    d.sky=sky;d.picture=picture;saveRooms();close();renderDecor();
    if(picture){
      const chosen=photos.find(x=>x.url===picture);
      try{localStorage.setItem(galleryKey,JSON.stringify([chosen,...gallery().filter(x=>x.url!==picture)].slice(0,30)))}
      catch{notice("Для сохранения в списке не хватило места")}
    }
  };
}

function addToy(id,point){
  if(!stock().includes(id))return;
  hideChest();
  if(id===6){layout(me.room).deckState="idle";if(point)Object.assign(layout(me.room),{tapeX:point.tapeX,tapeY:point.y});saveRooms();renderDecor();return}
  const d=ensure(layout(me.room));
  if(d.objects.length>=12){notice("На столе уже 12 предметов. Сначала убери один.");return}
  const x=[50,28,72,5,94,40,60,18,80,35,65,56].find(t=>d.objects.every(o=>Math.abs(o.x-t)>8))??50;
  d.objects.push(placed(id,point?.x??x,point?.y??75));saveRooms();renderDecor();
}
function customToy(){
  hideChest();
  show("Свой предмет",'<details class="promptBox"><summary>1. Получить пиксельный предмет по фото</summary><p class="hint">Прикрепи фото в генераторе изображений и добавь этот запрос.</p>'+copyBox(promptText)+'</details>'+
    '<div class="group">2. Загрузить готовую картинку</div><label class="loadSong">Выбрать PNG или WebP<input type="file" id="toyFile" accept="image/png,image/webp" hidden></label><div id="toyPreview"></div><label class="field">Название<input id="toyName" maxlength="24" placeholder="Барсик Сани"></label><p class="hint" id="toyHint">Лучше с прозрачным фоном. Картинка попадёт в копию офиса.</p><button id="keepToy" class="primary" disabled>Добавить в сундук</button>',"furnish");
  let url;
  $("toyFile").onchange=async e=>{
    const f=e.target.files[0];if(!f)return;
    const save=$("keepToy");save.disabled=true;
    try{
      if(!["image/png","image/webp"].includes(f.type)||f.size>5000000)throw Error();
      const img=await createImageBitmap(f);
      if(!save.isConnected){img.close();return}
      const c=document.createElement("canvas");c.width=c.height=64;
      const scale=64/Math.max(img.width,img.height),w=scale*img.width,h=scale*img.height;
      c.getContext("2d").drawImage(img,(64-w)/2,64-h,w,h);img.close();
      url=c.toDataURL();$("toyPreview").replaceChildren(c);save.disabled=false;
      $("toyHint").textContent="Предмет сохранится в сундуке для всех кабинетов макета.";
    }catch{if(save.isConnected)$("toyHint").textContent="Выбери PNG или WebP до 5 МБ."}
  };
  $("keepToy").onclick=()=>{if(!url||library.length>=24){$("toyHint").textContent="В сундуке уже 24 своих предмета.";return}
    library.push({title:$("toyName").value.trim()||"Мой предмет",url});saveRooms();furnish()};
}
// Pointer capture may synthesize a click on the original item after pointerup.
// Only consume the click of that gesture, including when a redraw retargets it.
let dropPointer=null;
function suppressDropClick(e){dropPointer=e.pointerId}
window.addEventListener("pointerdown",()=>{dropPointer=null},true);
window.addEventListener("click",e=>{
  if(dropPointer===null||!e.detail||(e.pointerId!=null&&e.pointerId!==dropPointer))return;
  dropPointer=null;
  e.preventDefault();e.stopImmediatePropagation();
},true);
document.addEventListener("pointerdown",e=>{
  const el=e.target.closest(".placed,.tape");if(!el||e.button!==0||dragging)return;
  el.setPointerCapture(e.pointerId);
  const idx=+el.dataset.object;
  dragging={room:me.room,item:layout(me.room).objects[idx],tape:el.matches(".tape"),el,p:e.pointerId,x:e.clientX,y:e.clientY,idx,area:el.parentNode.getBoundingClientRect()};
});
document.addEventListener("pointermove",e=>{
  const g=dragging;if(!g||g.p!==e.pointerId)return;
  if(!g.moved&&Math.hypot(e.clientX-g.x,e.clientY-g.y)<4)return;
  g.moved=true;
  const clamp=v=>Math.max(0,Math.min(100,v));
  const chest=document.querySelector(".chest"),r=chest.getBoundingClientRect();
  g.drop=e.clientX>=r.left-14&&e.clientX<=r.right+14&&e.clientY>=r.top-14&&e.clientY<=r.bottom+14;
  chest.classList.toggle("target",g.drop);
  if(g.tape){
    g.nx=Math.min(100-4000/g.area.width,Math.max((r.right-g.area.left+38)*100/g.area.width,(e.clientX-g.area.left)/g.area.width*100));
    const mat=document.querySelector(".playmat").getBoundingClientRect();
    g.ny=clamp((e.clientY-mat.top)*100/mat.height);
    g.el.style.left=(e.clientX-g.area.left)*100/g.area.width+"%";
    g.el.style.top=(e.clientY-g.area.top)*100/g.area.height+"%";
    g.el.style.transform="translate(-50%,-50%)";g.el.style.bottom="auto";
    g.el.style.opacity=g.drop?".34":"1";
    if(g.drop)chest.dataset.tip="Выключить для всех";
    else delete chest.dataset.tip;
    return;
  }
  g.nx=clamp(100*(e.clientX-g.area.left)/g.area.width);
  g.ny=clamp(100*(e.clientY-g.area.top)/g.area.height);
  Object.assign(g.el.style,{left:((e.clientX-g.area.left)/g.area.width*100)+"%",top:((e.clientY-g.area.top)/g.area.height*100)+"%",zIndex:5,opacity:g.drop?.4:1});
});
function returnToChest(idx){
  layout(me.room).objects.splice(idx,1);
  saveRooms();renderDecor();
}
document.addEventListener("pointerup",e=>{
  const g=dragging;if(!g||g.p!==e.pointerId)return;
  dragging=null;
  const stale=!g.el.isConnected||g.room!==me.room||(!g.tape&&layout(me.room).objects[g.idx]!==g.item);
  if(!g.moved&&!stale)return;
  suppressDropClick(e);
  if(stale){window.racks?.clear();document.getElementById("carryDoor")?.remove();return}
  if(g.drop){if(g.tape)storeDeck();else returnToChest(g.idx);return}
  if(g.tape){
    Object.assign(layout(me.room),{tapeX:g.nx,tapeY:g.ny});
  }else{
    const arr=layout(me.room).objects;arr.push(placed(arr.splice(g.idx,1)[0].id,g.nx,g.ny));
  }
  saveRooms();renderDecor();
});
function cancelItemDrag(e){
  if(!dragging||(e.pointerId!=null&&dragging.p!==e.pointerId))return;
  dropPointer=dragging.p;dragging=null;
  window.racks?.clear();document.getElementById("carryDoor")?.remove();
  renderDecor();
}
document.addEventListener("pointercancel",cancelItemDrag);
window.addEventListener("blur",cancelItemDrag);
document.addEventListener("keydown",e=>{if(e.target.matches(".placed,.tape")&&["Delete","Backspace"].includes(e.key)){e.preventDefault();if(e.target.matches(".tape"))storeDeck();else returnToChest(+e.target.dataset.object)}});
function cleanup(){
  if(!furniture.some(d=>d&&d.day!==dayKey()))return;
  furniture.forEach(d=>{if(d)ensure(d)});saveRooms();renderDecor();
}
setInterval(cleanup,60000);window.addEventListener("focus",cleanup);

const sources={
  app:["Яндекс Музыка","Spotify","Google Chrome","VLC"],
  output:["Динамики · Realtek","Наушники · AirPods","USB Audio"]
};
let kind="app",selected={app:0,output:0},hostRoom=-1,liveSource="",music,master,pattern,playing=-1,volumeLevel=.36,listenRequest=0;
function mixMusic(){
  const audible=playing===me.room&&!silent(me)&&(!me.away||awayReceiver(me));
  if(master){
    const t=music.currentTime;
    master.gain.cancelAndHoldAtTime(t);
    const level=audible?volumeLevel*((tx||miniEvent?.kind==="voice")?.18:1):0;
    master.gain.linearRampToValueAtTime(level,t+(audible?.15:.04));
  }
  document.body.classList.toggle("onAirMusic",audible||hostRoom===me.room);
  document.body.classList.toggle("deckBeat",audible&&volumeLevel>0||hostRoom===me.room);
  document.querySelectorAll("#rooms strong").forEach((el,i)=>{
    el.querySelector(".songMark")?.remove();
    const dj=i===1&&!layout(i).deckState?"Матвей":i===hostRoom?"Ты":"";
    if(dj)el.insertAdjacentHTML("beforeend",'<i class="songMark" title="Ведёт '+dj+'"> ♫</i>');
  });
}
function stopTrack(){
  listenRequest++;
  clearInterval(pattern);
  playing=-1;mixMusic();
}
function synth(){
  const progression=[[48,52,55,59],[45,48,52,55],[41,45,48,52],[43,47,50,53]];
  function playNote(key,duration,gain,delay=0){
    const t=music.currentTime+.03+delay,osc=music.createOscillator(),amp=music.createGain();
    osc.type="sine";osc.frequency.value=440*2**((key-69)/12);
    amp.gain.setValueAtTime(0,t);amp.gain.linearRampToValueAtTime(gain,t+.035);amp.gain.exponentialRampToValueAtTime(.0001,t+duration);
    osc.connect(amp);amp.connect(master);osc.start(t);osc.stop(t+duration+.01);
  }
  function beat(){
    const step=Math.floor(Date.now()/520)%32;
    const chord=progression[Math.floor(step/8)];
    if(step%8===0)chord.forEach((v,j)=>playNote(v-3,3,.12,j*.065));
    if(step%4===0)playNote(chord[0]-15,1.3,.24);
    if(step%8!==7)playNote(chord[[2,1,3,1,0,2,1,3][(step+1)%8]]+9,1.2,.09);
  }
  beat();pattern=setInterval(beat,520);
}
async function toggleListener(){
  if(playing===me.room){stopTrack();deck();return}
  const request=++listenRequest,room=me.room;
  try{
    if(!music){music=new AudioContext();master=music.createGain();master.gain.value=0;master.connect(music.destination)}
    await music.resume();
    if(request!==listenRequest||room!==me.room||!guest())return;
    playing=room;mixMusic();synth();
    if($("deckPanel"))deck();
  }catch{stopTrack();if($("deckPanel"))$("deckHint").textContent="Звук недоступен. Проверь разрешения браузера."}
}
function toggleBroadcast(){
  if(hostRoom===me.room){hostRoom=-1;liveSource=""}
  else if(hostRoom<0||guest()){
    if(guest()){
      stopTrack();
      layout(me.room).deckState="idle";
      saveRooms();
    }
    hostRoom=me.room;liveSource=sources[kind][selected[kind]];
  }
  renderDecor();deck();
}
function deck(taking=false){
  const listener=guest(),connected=playing===me.room,hosting=hostRoom===me.room;
  const live=listener||hosting;
  const state=listener?"Ведёт Матвей":hosting?"Ты в эфире":"Твой эфир";
  const art='<div class="deckArt '+(live?"liveDeck":"")+'">'+sprite(6)+'</div>'+
    '<div class="lcd"><small>'+esc(rooms[me.room])+' · '+state+'</small><b>'+(listener?"Яндекс Музыка":hosting?esc(liveSource):"Выбери источник звука")+'</b></div>';
  let controls="";
  if(listener&&!taking){
    controls=(connected?'<label class="volumeLine">'+icon("audio")+'<input id="musicLevel" type="range" min="0" max="100" aria-label="Моя громкость" value="'+Math.round(volumeLevel*100)+'"><output id="volText">'+Math.round(volumeLevel*100)+'%</output></label>':"")+
      '<div class="transport">'+btn("listen",connected?"Выключить у себя":"Слушать вместе",connected?"disconnect":"primary")+'</div>'+
      btn("takeDeck","Поставить свою музыку","takeDeck")+
      '<p class="hint" id="deckHint">' +(connected?(silent(me)?"Звук рации выключен. ":"")+"Громкость меняется только у тебя. Матвей продолжит эфир, если ты отключишься.":"Прямой эфир. Музыку выбирает Матвей, громкость регулируешь ты.")+'</p>';
  }else if(hosting){
    controls='<div class="signal" aria-label="Демонстрация уровня звука">'+Array.from({length:28},(_,i)=>'<i style="animation-delay:-'+((i*71)%480)+'ms"></i>').join("")+'</div>'+
      '<div class="transport">'+btn("broadcast","Завершить трансляцию","disconnect")+'</div><p class="hint">Коллеги подключаются сами. В макете захвата звука нет.</p>'+(me.room===1?btn("matveyDemo","Показать, как Матвей перехватывает эфир","demoTake"):"");
  }else if(hostRoom>=0&&!taking){
    controls='<p>Твоя трансляция идёт в кабинете «'+esc(rooms[hostRoom])+'».</p><div class="transport">'+btn("returnStream","Вернуться к трансляции","primary")+'</div>';
  }else{
    controls='<div class="sideChoice">'+choice("sourceKind:app","Приложение",kind==="app")+choice("sourceKind:output","Аудиовыход",kind==="output")+'</div>'+
      '<select aria-label="Источник трансляции" id="streamSource">'+sources[kind].map((x,i)=>'<option '+(selected[kind]===i?"selected":"")+'>'+esc(x)+'</option>').join("")+'</select>'+
      (kind==="output"?'<p class="outputRisk">Коллеги услышат весь звук этого выхода, включая уведомления и звонки.</p>':"")+
      (taking?'<p class="hint">После запуска твоя музыка заменит эфир Матвея.'+(hostRoom>=0?' Твоя трансляция в «'+esc(rooms[hostRoom])+'» тоже завершится.':'')+'</p>':'')+
      '<div class="transport">'+(taking?btn("backDeck","Назад"):"")+btn("broadcast","Начать трансляцию","primary")+'</div><p class="hint">Примеры источников. Макет не захватывает звук компьютера.</p>';
  }
  show("Магнитофон",'<div id="deckPanel">'+art+controls+'</div>');
  if($("streamSource"))$("streamSource").onchange=e=>selected[kind]=e.target.selectedIndex;
  if($("musicLevel"))$("musicLevel").oninput=e=>{volumeLevel=e.target.value/100;$("volText").textContent=e.target.value+"%";mixMusic()};
}

function snapshot(){
  return {version:1,library,title:officeTitle,rooms:rooms.map((name,i)=>({name,symbol:symbols[i]||"",...layout(i)}))};
}
function saveRooms(){
  try{localStorage.setItem(inventoryKey,JSON.stringify(snapshot()))}catch{notice("Не удалось сохранить кабинет")}
}
function validateOffice(data){
  if(data?.version!==1||!Array.isArray(data.rooms)||!data.rooms.length||data.rooms.length>128||typeof data.title!=="string"||data.title.length>60)throw Error();
  const imports=data.library??[];
  if(!Array.isArray(imports)||imports.length>24||imports.some(t=>typeof t.title!=="string"||t.title.length>24||typeof t.url!=="string"||!/^data:image\/png;base64,[A-Za-z0-9+/=]{1,30000}$/.test(t.url)))throw Error();
  const names=new Set();
  for(const entry of data.rooms){
    const {name,symbol,sky,left,right,objects,picture,tapeX,tapeY}=entry;
    if(picture!==undefined&&(typeof picture!=="string"||!/^data:image\/(webp|png);base64,[A-Za-z0-9+/=]{1,145000}$/.test(picture)))throw Error();
    if([tapeX,tapeY].some(v=>v!==undefined&&(!Number.isFinite(v)||v<0||v>100)))throw Error();
    if(objects!==undefined&&(!Array.isArray(objects)||objects.length>12||objects.some(o=>!Number.isInteger(o.id)||!(o.id>=0&&o.id<6||o.id>=8&&imports[o.id-8]||o.id>=100&&collectibles[o.id-100])||![o.x,o.y].every(v=>Number.isFinite(v)&&v>=0&&v<=100))))throw Error();
    if(typeof name!=="string"||!name.trim()||name.length>48||names.has(name.toLowerCase())||typeof symbol!=="string"||symbol.length>32||
      ![sky,left,right].every(Number.isInteger)||!styles[sky]||!items[left]||!items[right]||left===6&&right===6)throw Error();
    names.add(name.toLowerCase());
  }
  return data;
}
function restore(data){
  hostRoom=-1;stopTrack();
  officeTitle=data.title;library=data.library||[];
  rooms.length=symbols.length=0;furniture=[];
  for(const {name,symbol,sky,left,right,objects,picture,tapeX,tapeY,day,deckState} of data.rooms){rooms.push(name);symbols.push(symbol);furniture.push(ensure({sky,left,right,objects,picture,tapeX,tapeY,day,deckState:["stored","idle"].includes(deckState)?deckState:undefined}))}
  team.forEach(p=>{if(p.room>=rooms.length)p.room=0});
  channel="room";draw();saveRooms();
}
function archiveMenu(){
  show("Копия офиса",'<p>Кабинетов · '+rooms.length+'</p>'+action("exportOffice","downloadGrid","Сохранить .efir","Названия, значки и обстановка")+
    '<label class="loadSong">Открыть файл .efir<input id="importOffice" type="file" accept=".efir,application/json" hidden></label><p class="hint" id="fileStatus">В копии нет участников, ключей доступа и аудиофайлов.</p>'+
    (backup?btn("undoOffice","Вернуть предыдущую копию"):""),"manage");
  $("importOffice").onchange=async e=>{
    const file=e.target.files[0];if(!file)return;
    try{
      if(file.size>5000000)throw Error();
      const data=validateOffice(JSON.parse(await file.text()));
      show("Восстановить офис",'<p>Текущая обстановка и кабинеты будут заменены.</p><div class="block">'+data.rooms.map(r=>esc(r.symbol+" "+r.name)).join("<br>")+'</div><div class="actions">'+btn("archive","Отмена")+'<button class="primary" id="acceptOffice">Восстановить</button></div>');
      $("acceptOffice").onclick=()=>{backup=snapshot();restore(data);close();notice("Офис восстановлен")};
    }catch{if($("fileStatus"))$("fileStatus").textContent="Не удалось открыть копию. Проверь файл .efir."}
  };
}
document.addEventListener("click",e=>{
  const a=e.target.closest("[data-act]")?.dataset.act;if(!a)return;
  const [op,n]=a.split(":");
  switch(op){
    case "toy":addToy(+n);break;
    case "landscape":scenery();break;
    case "customToy":customToy();break;
    case "copyToy":{
      const b=e.target.closest("button"),label=b.nextElementSibling;
      $("toyPrompt").select();
      const ok=document.execCommand("copy");
      label.textContent=ok?"Скопировано":"Нажми Ctrl + C";
      if(ok){b.focus();b.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m4 12 5 5L20 6"/></svg>'}
      setTimeout(()=>{label.textContent="";b.innerHTML=icon("duplicate")},1700);
      break;
    }

    case "takeDeck":deck(true);break;
    case "backDeck":deck();break;
    case "matveyDemo":
      if(hostRoom===me.room&&me.room===1){
        hostRoom=-1;liveSource="";delete layout(1).deckState;
        saveRooms();close();renderDecor();notice("Матвей перехватил магнитофон");
      }
      break;
    case "sourceKind":kind=n;deck(guest());break;
    case "listen":toggleListener();break;
    case "broadcast":toggleBroadcast();break;
    case "returnStream":close();run("room:"+hostRoom);deck();break;
    case "exportOffice":{
      const link=document.createElement("a");
      link.download="Наш офис.efir";link.href=URL.createObjectURL(new Blob([JSON.stringify(snapshot())],{type:"application/json"}));
      link.click();setTimeout(()=>URL.revokeObjectURL(link.href),3000);break;
    }
    case "undoOffice":if(backup){restore(backup);backup=null;close()}break;
  }
});
team.find(p=>p.name==="Матвей").away=false;
Object.assign(window,{workshopReady:true,furnish,deck,archiveMenu,renderDecor,saveRooms,mixMusic,layout});
try{const data=localStorage.getItem(inventoryKey);if(data)restore(validateOffice(JSON.parse(data)))}catch{}
renderDecor();

})();

