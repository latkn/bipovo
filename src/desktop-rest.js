(() => {
  window.decorateVillageRest = () => {
    const scene = document.querySelector(".restScene");
    const sky = document.querySelector("#town .sky")?.cloneNode(true);
    const land = document.querySelector("#town .land")?.cloneNode(true);
    if (!scene || !sky || !land) return;
    sky.setAttribute("aria-hidden", "true");
    land.setAttribute("aria-hidden", "true");
    scene.querySelector(".restArt").replaceChildren(land);
    scene.prepend(sky);
    scene.querySelector("h2").innerHTML = heading("Бипово отдыхает");
  };

  let last;
  window.villageBreakTick = (e, left, normal) => {
    const active = e.current !== null;
    const warning = !active && left > 0 && left <= 10;
    if (normal && last) {
      let cue;
      if (active && !last.active) cue = "breakStart";
      else if (!active && last.active &&
        (e.day.done > last.done || (!e.cfg.stats && last.left <= 2)))
        cue = "breakEnd";
      else if (warning && !last.warning && !last.active && !e.away)
        cue = "prepare";
      if (cue) window.playVillageCue?.(cue, true);
    }
    last = { active, warning, left, done: e.day.done };
  };
})();
