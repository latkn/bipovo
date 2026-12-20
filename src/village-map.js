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
function selectHouse(index) {
  selected = Math.max(0, Math.min(index, rooms.length - 1));
  const start = Math.floor(selected / 3) * 3;
  doors.forEach((door, j) => {
    const i = start + j;
    door.hidden = i >= rooms.length;
    door.disabled = door.hidden;
    door.classList.toggle("selected", selected === i);
    const count = team.filter((p) => p.room === i && p !== me).length;

    door.style.left = [16, 50, 84][j] + "%";
    const sign = door.querySelector("span");
    sign.replaceChildren();
    paintRoof(j,i);
    const title = document.createElement("b");
    title.textContent = rooms[i] || "";
    const details = document.createElement("small");
    details.textContent =
      (count ? String(count) : "") +
      (team.some((p) => p.room === i && p.dj) ? " ♫" : "");
    sign.append(title);
    if (details.textContent) sign.append(details);
    door.dataset.house = String(i);
  });
  const names = team
    .filter((p) => p !== me && p.room === selected)
    .map((p) => p.name);
  $("who").textContent = names.length
    ? "Внутри · " +
      names.slice(0, 4).join(", ") +
      (names.length > 4 ? " и ещё " + (names.length - 4) : "")
    : "Пока никого. Будешь первым?";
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
  bridge("mapOpen", false);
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
  bridge("mapOpen", true);
  document.querySelector("main").inert = true;
  selectHouse(me.room);
};
new MutationObserver(() => {
  if (!town.hidden) selectHouse(selected);
}).observe($("desks"), { childList: true });
document.addEventListener("keydown", (e) => {
  if (town.hidden) return;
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
