(() => {
  let pending;
  function showWave(name) {
    if (me.away || me.mode !== "open" || silent(me)) return;
    window.playVillageCue?.("wave");
    clearTimeout(pending);
    document.querySelectorAll(".visitorWave").forEach((el) => el.remove());
    const seat = document.querySelector("#desks .myDevice")?.closest(".seat");
    const markup =
      '<span class="palm">' +
      badge("👋", "cute") +
      '</span><span class="visitorName">' +
      esc(name) +
      "</span>";
    function attach(parent) {
      if (!parent) return;
      const wave = document.createElement("div");
      wave.className = "visitorWave";
      wave.setAttribute("role", "status");
      wave.setAttribute("aria-label", name + " машет тебе");
      wave.innerHTML = markup;
      parent.append(wave);
      if (parent === seat) {
        const mood = seat.querySelector(".mood");
        wave.style.top =
          mood.offsetTop + (mood.offsetHeight - wave.offsetHeight) / 2 + "px";
      }
      const label = wave.lastElementChild;
      if (label.scrollWidth > label.clientWidth) {
        const distance = label.clientWidth - label.scrollWidth;
        label.innerHTML = "<span>" + esc(name) + "</span>";
        label.firstChild.animate(
          [
            { transform: "translateX(0)", offset: 0.2 },
            { transform: "translateX(" + distance + "px)", offset: 0.82 },
          ],
          { duration: 2800, fill: "both" },
        );
      }
    }
    attach(seat);
    if (!mini.hidden) attach(mini);
    pending = setTimeout(
      () =>
        document.querySelectorAll(".visitorWave").forEach((el) => el.remove()),
      2800,
    );
  }
  window.showVillageWave = showWave;
  if (new URLSearchParams(location.search).has("wave")) {
    setTimeout(() => {
      mini.hidden = false;
      renderMini();
      const greet = () => {
        if (!document.hidden && !$("popup").open && $("town").hidden)
          showWave("Регина");
      };
      greet();
      setInterval(greet, 5400);
    }, 450);
  }
})();
