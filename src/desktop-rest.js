(() => {
  window.decorateVillageRest = () => {
    const scene = document.querySelector(".restScene");
    const sky = document.querySelector("#town .sky")?.cloneNode(true);
    if (!scene || !sky) return;
    sky.setAttribute("aria-hidden", "true");
    scene.prepend(sky);
    scene.querySelector("h2").innerHTML = heading("Бипово отдыхает");
    const art=scene.querySelector(".restArt");
    const title=document.createElement("div");
    title.className="restVillageTitle";
    art.before(title);
    let cabins=[], start=0, signature;
    const paint=()=>window.paintRestVillage(art,cabins,start);
    paint();
    transport.onmessage=window.showRestVillage=({data})=>{
      if(data.op!=="restVillage")return;
      const next=JSON.stringify(data.value);
      if(next===signature)return;
      signature=next;
      if(title.textContent!==data.value.title)start=0;
      title.textContent=data.value.title || "";
      cabins=data.value.cabins;
      if(start>=cabins.length)start=0;
      paint();
    };
    transport.postMessage({op:"requestRestVillage"});
    // Use the existing clock, including when several monitors show the break.
    let page;
    window.restVillageTick=left=>{
      const next=Math.floor(left/10);
      if(page!==undefined && page!==next && cabins.length>3){
        start=start+3<cabins.length?start+3:0;
        paint();
      }
      page=next;
    };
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
      else if (warning && left < last.left && !last.active && !e.away)
        cue = "prepare";
      if (cue) window.playVillageCue?.(cue, true);
    }
    last = { active, left, done: e.day.done };
  };
})();
