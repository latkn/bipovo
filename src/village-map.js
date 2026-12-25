// Executed in the same closure as the seasonal village artwork.
town.hidden = true;
const doors = [...town.querySelectorAll(".door")];
let selected = 0;
const extra = $("alone");
extra.textContent = "Назад";
const villages=document.createElement("button");
villages.textContent="Мои деревни";
villages.className="bareKey";
villages.onclick=()=>window.dispatchEvent(new CustomEvent("efir-open-atlas"));
extra.after(villages);
const build=document.createElement("button");
build.id="buildCabin";
const english=document.documentElement.lang==="en";
build.textContent=english?"+ Build a cabin":"+ Построить избу";
const speech=document.createElement("div");
speech.id="builtCabin";
speech.setAttribute("role","status");
speech.hidden=true;
$("enterTown").after(build);
town.querySelector(".townActions").before(speech);
let pendingName="";
build.onclick=()=>run("roomEdit:-1");
window.buildOnMap=name=>{
  if(town.hidden)return false;
  pendingName=name;
  speech.hidden=true;
  return true;
};
window.refreshCabinMap=changed=>{
  if(town.hidden)return;
  build.hidden=!model.canCreate||rooms.length>=128;
  if(!changed)return;
  const index=pendingName?rooms.indexOf(pendingName):-1;
  selectHouse(index<0?selected:index);
  if(index<0)return;
  pendingName="";
  town.dispatchEvent(new CustomEvent("cabin-built",{detail:index}));
  speech.hidden=rooms.length!==2;
  speech.textContent=english
    ? "Your cabin is ready! Click its door to go inside."
    : "Изба готова! Нажми на дверь, чтобы войти.";
  if(town.dataset.building){
    const ready=speech.textContent;
    if(!speech.hidden)speech.style.minHeight=speech.clientHeight-parseFloat(getComputedStyle(speech).paddingTop)*2+"px";
    speech.textContent=english?"Stacking logs…":"Укладываем брёвна…";
    town.addEventListener("cabin-finished",()=>{speech.style.minHeight="";speech.textContent=ready},{once:true});
  }
  $("enterTown").focus({preventScroll:true});
  if(!speech.hidden)speech.scrollIntoView({block:"nearest"});
};
// Break windows have their own hidden town. Reuse its layout and roof glyphs.
window.paintRestVillage = (art, cabins, start) => {
  rooms.splice(0, rooms.length, ...cabins.map(c=>c.name));
  symbols.splice(0, symbols.length, ...cabins.map(c=>c.icon));
  const labels = [];
  doors.forEach((door,j)=>{
    const i=start+j, cabin=cabins[i];
    arrangeHouse(door,j,cabins.length-start,cabin?.occupied);
    paintRoof(j,i);
    if(!cabin)return;
    const label=document.createElement("span");
    label.className="restSign";
    label.textContent=cabin.name;
    label.style.left=door.style.left;
    labels.push(label);
  });
  art.replaceChildren(town.querySelector(".land").cloneNode(true),...labels);
};
function selectHouse(index) {
  selected = Math.max(0, Math.min(index, rooms.length - 1));
  const start = Math.floor(selected / 3) * 3;
  doors.forEach((door, j) => {
    const i = start + j;
    door.hidden = i >= rooms.length;
    door.disabled = door.hidden;
    door.classList.toggle("selected", selected === i);
    const count = occupants(i).length;

    arrangeHouse(door,j,rooms.length-start,count);
    const sign = door.querySelector("span");
    sign.replaceChildren();
    paintRoof(j,i);
    const title = document.createElement("b");
    title.textContent = rooms[i] || "";
    const details = document.createElement("small");
    details.textContent =
      (count ? "· " + count : "") +
      (team.some((p) => p.room === i && p.dj) ? " ♫" : "");
    sign.append(title);
    if (details.textContent) sign.append(details);
    door.dataset.house = String(i);
  });
  if(model.solo)$("who").textContent=english?"Your own village · Pick a cabin":"Твоя деревня · Выбери избу";
  else {
    const local=occupants(selected);
    const total=team.filter(p=>!p.offline && rooms[p.room]!=null).length;
    const count=document.createElement("span");
    count.className="villageCount";
    count.textContent=english?total+" online":"Онлайн "+total;
    const line=document.createElement("span");
    line.className=local.length?"cabinCompany":"cabinLight";
    line.textContent=local.length
      ? local.slice(0,4).map(p=>p.name).join(" · ")+(local.length>4?" +"+(local.length-4):"")
      : english?"Step in and light the windows":"Зайди, и в окнах зажжётся свет";
    $("who").replaceChildren(count,line);
  }
  $("enterTown").textContent = "Зайти в «" + rooms[selected] + "» →";
  nav.hidden = rooms.length <= 3;
  nav.querySelector("span").textContent =
    1 + Math.floor(selected / 3) + " / " + Math.ceil(rooms.length / 3);
}
const nav = document.createElement("div");
nav.className = "villagePages";
nav.innerHTML =
  '<button aria-label="Предыдущая улица">◀</button><span></span><button aria-label="Следующая улица">▶</button>';
town.querySelector(".townActions").before(nav);
nav.firstChild.onclick = () =>
  selectHouse(selected < 3 ? rooms.length - 1 : selected - 3);
nav.lastChild.onclick = () =>
  selectHouse(
    Math.floor(selected / 3) * 3 + 3 >= rooms.length
      ? 0
      : Math.floor(selected / 3) * 3 + 3,
  );
function exitMap() {
  pendingName="";
  speech.hidden=true;
  town.hidden = true;
  document.querySelector("main").inert = false;
  $("village").focus({ preventScroll: true });
}
function visit() {
  exitMap();
  if (selected !== me.room) run("room:" + selected);
}
doors.forEach((door) => {
  door.onmouseenter = door.onfocus = () => selectHouse(+door.dataset.house);
  door.onclick = () => {
    selectHouse(+door.dataset.house);
    visit();
  };
});
$("enterTown").onclick = visit;
extra.onclick = exitMap;
$("village").onclick = () => {
  stop();
  town.hidden = false;
  window.refreshCabinMap(false);
  document.querySelector("main").inert = true;
  selectHouse(me.room);
};
new MutationObserver(() => {
  if (!town.hidden) selectHouse(selected);
}).observe($("desks"), { childList: true });
document.addEventListener("keydown", (e) => {
  if (town.hidden || $("popup")?.open) return;
  if (e.key === "Escape") exitMap();
  if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
    e.preventDefault();
    selectHouse(
      (selected + rooms.length + (e.key === "ArrowLeft" ? -1 : 1)) %
        rooms.length,
    );
    doors[selected % 3].focus();
  }
});
