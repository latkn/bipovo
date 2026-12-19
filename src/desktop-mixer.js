(()=>{
const speaker = (muted) =>
  '<svg viewBox="0 0 18 16" aria-hidden="true" shape-rendering="crispEdges"><path fill="currentColor" d="M1 5h4V4h1V3h2V2h2v12H8v-1H6v-1H5v-1H1Z"/><path fill="currentColor" d="' +
  (muted
    ? "M11 5h2v1h1v1h1V6h1V5h2v2h-1v1h-1v1h1v1h1v2h-2v-1h-1v-1h-1v1h-1v1h-2v-2h1V9h1V8h-1V7h-1Z"
    : "M11 5h2v1h1v4h-1v1h-2V9h1V7h-1Zm3-3h2v2h1v2h1v4h-1v2h-1v2h-2v-3h1V9h1V7h-1V5h-1Z") +
  '"/></svg>';
function lamp(button, muted, label) {
  button.dataset.off = String(muted);
  button.innerHTML = speaker(muted);
  button.title = button.ariaLabel =
    (muted ? "Включить " : "Выключить ") + label;
}
function fader(id, label, value, max) {
  return (
    '<label class="gameLevel"><span>' +
    esc(label) +
    '</span><output for="' +
    id +
    '">' +
    value +
    '%</output><span class="gameRail"><i></i><input id="' +
    id +
    '" type="range" min="1" max="' +
    max +
    '" value="' +
    value +
    '" aria-label="' +
    esc(label) +
    '"></span></label>'
  );
}
function paintLevel(input) {
  const rail = input.closest(".gameRail");
  rail.style.setProperty(
    "--fill",
    (100 * (+input.value - +input.min)) / (input.max - input.min) + "%",
  );
  rail.previousElementSibling.textContent = input.value + "%";
}

Object.assign(window,{lamp,fader,paintLevel});
function bindLevel(input){
  paintLevel(input);
  input.oninput=()=>{
    paintLevel(input);
    volume=input.valueAsNumber;
    bridge("volume",volume);
  };
}
const quick = document.createElement("section");
quick.id = "radioQuick";
quick.setAttribute("popover", "auto");
quick.setAttribute("aria-label", "Рация");
document.body.append(quick);
let closingByTrigger = false;
document.addEventListener(
  "pointerdown",
  (e) => {
    closingByTrigger =
      quick.matches(":popover-open") &&
      !!e.target.closest("#tools [data-act=quickAudio]");
  },
  true,
);
document.addEventListener("pointercancel", () => (closingByTrigger = false));
function openQuick() {
  if (closingByTrigger) {
    closingByTrigger = false;
    quick.hidePopover();
    return;
  }
  if (quick.matches(":popover-open")) {
    quick.hidePopover();
    return;
  }
  quick.innerHTML =
    '<div class="gameMixer"><button class="volumeLamp"></button>' +
    fader("quickVol", "Громкость рации", volume, 200) +
    '</div><button class="allAudio">Все настройки звука <span>▶</span></button>';
  const power = quick.querySelector(".volumeLamp");
  lamp(power, silent(me), "рацию");
  power.onclick = () => {
    if (me.mode === "meeting") {
      quick.hidePopover();
      editStatus();
      return;
    }
    if (!nativeAction("mute")) toggleRadio();
    lamp(power, silent(me), "рацию");
  };
  quick.querySelector(".allAudio").onclick = () => {
    quick.hidePopover();
    sound();
  };
  bindLevel($("quickVol"), false);
  window.outputPanel(quick.firstElementChild);
  window.peerFaders(quick);
  quick.showPopover();
  const r = document
    .querySelector("#tools [data-act=quickAudio]")
    .getBoundingClientRect();
  quick.style.top = r.bottom + 10 + "px";
  quick.style.left =
    Math.max(
      8,
      Math.min(
        innerWidth - quick.offsetWidth - 8,
        r.right - quick.offsetWidth + 15,
      ),
    ) + "px";
}
window.openQuickAudio = openQuick;
window.bindGameVoice = () => {
  bindLevel($("vol"), false);
  window.outputPanel($("content").firstElementChild.nextElementSibling);
};
window.gameVoice = () => fader("vol", "Громкость рации", volume, 200);
window.addEventListener("resize", () => quick.hidePopover());

window.peerFaders = function (panel) {
  const others = team.filter((p) => p !== me);
  if (!others.length) return;
  const section = document.createElement("section");
  section.className = "voiceBank";
  section.innerHTML =
    '<header>Голоса коллег<button type="button" class="normalize">Сбросить</button></header>';
  const list = document.createElement("div");
  list.className = "voiceList";
  const levels = [];
  function row(p) {
    const key = "bipovo.voice." + p.id;
    const value = Number(localStorage.getItem(key) ?? 100);
    const line = document.createElement("div");
    line.className = "gameMixer";
    line.innerHTML =
      '<span class="peerFace">' +
      computer(p) +
      "</span>" +
      fader("voice" + team.indexOf(p), p.name, value, 200);
    const input = line.querySelector("input");
    input.min = 0;
    input.oninput = () => {
      paintLevel(input);
      line.dataset.muted = String(input.value === "0");
      localStorage.setItem(key, input.value); bridge("peerVolume",{id:p.id,level:input.valueAsNumber});
    };
    paintLevel(input);
    line.dataset.muted = String(!value);
    levels.push(input);
    return line;
  }
  for (const p of others.filter((p) => p.room === me.room)) list.append(row(p));
  const remote = others.filter((p) => p.room !== me.room);
  if (remote.length) {
    const more = document.createElement("details");
    more.innerHTML = "<summary>Другие избы · " + remote.length + "</summary>";
    remote.forEach((p) => more.append(row(p)));
    list.append(more);
  }
  section.querySelector(".normalize").onclick = () =>
    levels.forEach((input) => {
      input.value = 100;
      input.oninput();
    });
  section.append(list);
  panel.querySelector(".allAudio").before(section);
};
window.adaptRange = (input) => {
  const slot = document.createElement("div");
  slot.innerHTML = fader("toneLevel", "Громкость звуков", input.value, 100);
  const control = slot.firstElementChild;
  input.parentElement.replaceWith(control);
  control.querySelector("input").replaceWith(input);
  input.id = "toneLevel";
  input.ariaLabel = "Громкость звуков";
  input.oninput = () => paintLevel(input);
  paintLevel(input);
};

})();