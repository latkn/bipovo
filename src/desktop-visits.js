// Animate authoritative membership changes without delaying the transport.
(() => {
  const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
  const desks = $("desks");
  const seat = (i) =>
    desks
      .querySelector('[data-act="' + (i ? "read:" + i : "person:0") + '"]')
      ?.closest(".seat");
  const inside = () => $("town").hidden && !$("popup").open;

  function puff(node, entering) {
    if (!node || reduced()) return;
    const rect =
      node.querySelector(".machine")?.getBoundingClientRect() ||
      node.getBoundingClientRect();
    for (let i = 0; i < 8; i++) {
      const side = i % 2 ? 1 : -1;
      const spark = document.createElement("i");
      spark.className = "visitSpark";
      spark.style.left =
        rect.left + rect.width / 2 + side * (16 + i * 3) + "px";
      spark.style.top = rect.bottom - 8 + "px";
      document.body.append(spark);
      const dx = side * (21 + i * 3);
      spark.animate(
        [
          { opacity: 0 },
          { opacity: 1, offset: 0.12 },
          {
            opacity: 0,
            transform:
              "translate(" + dx + "px," + (-9 - (i % 3) * 9) + "px) scale(.4)",
          },
        ],
        {
          duration: 380,
          delay: entering ? 340 : 60,
          easing: "steps(9,end)",
          fill: "both",
        },
      ).onfinish = () => spark.remove();
    }
  }
  function arrive(node, side) {
    if (!node || !inside()) return;
    if (reduced()) {
      node.animate([{ opacity: 0.3 }, { opacity: 1 }], 160);
      return;
    }
    puff(node, true);
    node.animate(
      [
        {
          transform: "translate(" + side * 47 + "px,-27px) scale(.42)",
          opacity: 0,
        },
        {
          transform:
            "translate(" +
            side * 19 +
            "px,-32px) scale(.95) rotate(" +
            side * 6 +
            "deg)",
          opacity: 1,
          offset: 0.3,
        },
        { transform: "scale(1.09,.86)", offset: 0.55 },
        { transform: "translateY(-9px) scale(.96,1.05)", offset: 0.72 },
        { transform: "scale(1.03,.96)", offset: 0.88 },
        { transform: "none", opacity: 1 },
      ],
      { duration: 660, easing: "steps(24,end)", fill: "backwards" },
    );
    node.querySelector(".mood")?.animate(
      [
        { opacity: 0, scale: ".5" },
        { opacity: 1, scale: "1" },
      ],
      { duration: 210, delay: 370, fill: "backwards" },
    );
  }
  async function depart(node, side) {
    if (!node || reduced() || !inside()) return;
    puff(node, false);
    const a = node.animate(
      [
        { transform: "none", opacity: 1 },
        { transform: "scale(1.08,.82)", offset: 0.25 },
        {
          transform:
            "translate(" +
            side * 21 +
            "px,-26px) rotate(" +
            side * 8 +
            "deg) scale(.95)",
          offset: 0.6,
          opacity: 1,
        },
        {
          transform: "translate(" + side * 55 + "px,-16px) scale(.25)",
          opacity: 0,
        },
      ],
      { duration: 360, easing: "steps(15,end)", fill: "forwards" },
    );
    await a.finished.catch(() => {});
    if (node.isConnected) setTimeout(() => a.cancel(), 120);
  }

  function departingCopy(node, side) {
    if (!node || reduced()) return;
    const rect = node.getBoundingClientRect();
    const viewport = desks.closest(".tableTrack")?.getBoundingClientRect();
    if (viewport && (rect.right < viewport.left || rect.left > viewport.right)) return;
    const computer = node.querySelector(".machine");
    if (!computer) return;
    const image = computer.cloneNode(true);
    const r = computer.getBoundingClientRect();
    image.setAttribute("aria-hidden", "true");
    Object.assign(image.style, {
      position: "fixed", left: r.left+"px", top: r.top+"px",
      width: r.width+"px", height: r.height+"px", pointerEvents:"none",
      zIndex:"7800", margin:"0", transformOrigin:"center bottom",
    });
    document.body.append(image);
    depart(image, side).finally(() => image.remove());
  }
  window.efirVisit = (data, own, ids) => {
    if (!inside() || document.hidden) return;
    const home = me.room;
    const next = ids.indexOf(own.room);
    if (home !== next) {
      const track = desks.closest(".tableTrack");
      if (track) track.scrollLeft = 0;
      return () => arrive(seat(0), Math.sign(home - next));
    }
    const before = new Map(team.map((p,i) => [p.id, {room:p.room, i}]));
    const after = new Map(data.peers.map(p => [p.id, ids.indexOf(p.room)]));
    if (![...before].some(([id,p])=> (p.room===home)!==(after.get(id)===home))
      && ![...after].some(([id,r])=>r===home&&!before.has(id))) return;
    const left = new Map();
    for (const [id,p] of before) {
      if (p.room !== home) continue;
      const node = seat(p.i);
      if (!node) continue;
      if (after.get(id)!==home) departingCopy(node, after.get(id)<home ? -1 : 1);
      else left.set(id,node.getBoundingClientRect().left);
    }
    return () => {
      team.forEach((p,i)=>{
        if (p.room !== home) return;
        const node=seat(i);
        if (!node) return;
        const old = before.get(p.id);
        if (!old || old.room!==home) arrive(node, old?.room<home ? -1 : 1);
        else if (!reduced() && left.has(p.id)) {
          const delta=left.get(p.id)-node.getBoundingClientRect().left;
          if (delta) node.animate([{translate:delta+"px 0"},{translate:"0 0"}],
            {duration:320,easing:"cubic-bezier(.2,.8,.25,1)"});
        }
      });
    };
  };
})();
