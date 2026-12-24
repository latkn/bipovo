const tricks = {
  0: "bloom",
  1: "bubble",
  3: "flower",
  4: "read",
  5: "lights",
  101: "grow",

  103: "lava",
  105: "boo",
  107: "steam",
  108: "grow",
};
function trickFor(id) {
  if (id >= 8 && id < 32) {
    const choice = library[id - 8]?.trick;
    return ["grow", "lights", "boo", "jump"].includes(choice) ? choice : "jump";
  }
  return tricks[id];
}
function bookArt(open = false) {
  const ink = "#302039",
    paper = "#fff1bc",
    gold = "#ffbd54",
    red = "#be4654";
  const r = (x, y, w, h, c = ink) =>
    '<rect x="' +
    x +
    '" y="' +
    y +
    '" width="' +
    w +
    '" height="' +
    h +
    '" fill="' +
    c +
    '"/>';
  let a = "";
  if (open) {
    a =
      r(0, 10, 40, 19) +
      r(2, 12, 36, 15, red) +
      r(16, 26, 8, 5) +
      r(18, 26, 4, 3, gold);
    for (const x of [3, 20])
      a +=
        r(x, 5, 17, 20) +
        r(x + 2, 7, 13, 16, paper) +
        r(x + 4, 10, 8, 2, "#ba7a5a") +
        r(x + 4, 15, 10, 1, "#d7966b") +
        r(x + 4, 18, 8, 1, "#d7966b");
    a += r(28, 6, 3, 7, red);
  } else {
    a =
      r(6, 2, 27, 27) +
      r(8, 4, 23, 22, red) +
      r(10, 21, 21, 6, paper) +
      r(10, 23, 19, 1, "#d89d72") +
      r(10, 4, 2, 15, "#792e49") +
      r(13, 5, 16, 13, "#8a3548") +
      r(14, 6, 14, 11, red) +
      r(20, 7, 2, 9, gold) +
      r(17, 10, 8, 3, gold) +
      r(23, 23, 6, 9) +
      r(24, 23, 4, 7, "#52dabb");
  }
  return (
    '<svg class="toy" viewBox="0 0 40 32" shape-rendering="crispEdges" aria-hidden="true">' +
    a +
    "</svg>"
  );
}
// Hand the animated artwork to the compositor for the duration of a trick.
function playTableEffect(el,kind){
  if(el && gameMotion()) el.dispatchEvent(new CustomEvent("table-effect",{bubbles:true,detail:kind}));
}
function animateToy(el, frames, options) {
  const art=el.querySelector(":scope > svg,:scope > img");
  if(!art)return;
  el.classList.add("playingToy");
  const motion=art.animate(frames, options);
  el.toyMotion=motion;
  const done=()=>{if(el.toyMotion===motion){el.classList.remove("playingToy");delete el.toyMotion;}};
  motion.onfinish=motion.oncancel=done;
}
function dressToy(el, obj) {
  const id = obj.id,
    kind = trickFor(id);
  if (!kind) return;
  const on = id!==101 && id!==108 && !!obj.magic;
  el.classList.toggle("litProp", on && ["lights","flower","bloom"].includes(kind));
  el.classList.toggle("giantToy", kind === "grow" && on);
  el.classList.toggle("glowingToy", kind === "lava" && on);
  if (kind === "read") {el.classList.add("liveGame");el.innerHTML = bookArt(on)}
  el.querySelector(".toyFx")?.remove();
  if (on) {
    const fx = document.createElement("span");
    fx.className = "toyFx " + kind;
    const marks = {
      lights: [
        [50, 5],
        [42, 29],
        [59, 42],
        [33, 52],
        [68, 61],
        [46, 68],
      ],
      flower: [
        [46, 10],
        [70, 32],
      ],
      bloom: [
        [32, 31],
        [51, 5],
        [65, 29],
      ],
      bubble: [
        [35, 57],
        [60, 63],
        [53, 57],
        [72, 62],
      ],
      steam: [
        [38, 28],
        [52, 27],
        [63, 30],
      ],
      lava: [
        [48, 48],
        [55, 60],
        [45, 65],
      ],
    }[kind];
    if (marks) {
      marks.forEach(([x, y], i) => {
        const bit = document.createElement("i");
        bit.style.cssText =
          "left:" + x + "%;top:" + y + "%;animation-delay:" + -i * 0.37 + "s";
        fx.append(bit);
      });
      el.append(fx);
    }
  }
  el.onclick = () => {
    const next = id===101 || id===108 || !layout(me.room).objects.find(item=>item.id===id)?.magic;
    emit("trick", { id, on: next });
    playTrick(me.room, id, next);
  };
}
function playTrick(room, id, on) {
  if (!rooms[room] || !Number.isInteger(id)) return;
  const kind = trickFor(id),
    d = ensure(layout(room)),
    obj = d.objects.find((o) => o.id === id);
  if (!kind || !obj) return;
  const here = room === me.room,
    el = here && document.querySelector('.placed[data-prop="' + id + '"]');
  const motion = !matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (here) {
    const custom=id>=8&&id<32;
    const cue=id===108?"bonsai":id===5?"pine":custom&&kind==="boo"?"hide":kind;
    ding(cue);
  }
  if (id===101 || id===108) {
    // Older layouts persisted the enlarged pose. Never resize the hit area.
    delete obj.magic;
    if(id===108){if(on)playTableEffect(el,"blossom");return}
    if(el && motion && on && !document.documentElement.classList.contains("visuals-off")){
      el.toyMotion?.cancel();
      animateToy(el,[
        {scale:"1"}, {scale:"1.12",offset:.32},
        {scale:"1.09",offset:.66}, {scale:"1"}
      ],{duration:560,easing:"ease-in-out"});
    }
    return;
  }
  if (kind === "boo") {
    if (el) {
      const rect = el.getBoundingClientRect(),
        spirit = el.firstElementChild.cloneNode(true);
      spirit.style.cssText =
        "pointer-events:none;position:fixed;z-index:3000;left:" +
        rect.x +
        "px;top:" +
        rect.y +
        "px;width:" +
        rect.width +
        "px;height:" +
        rect.height +
        "px;image-rendering:pixelated;object-fit:contain";
      document.body.append(spirit);
      const dir = rect.x > innerWidth / 2 ? -1 : 1;
      const poses = motion
        ? [
            [0, 0, 0, 1],
            [32, -42, 13, 1],
            [-12, -91, -12, 0.9],
            [52, -150, 12, 0.72],
            [95, -238, -4, 0],
          ]
        : [
            [0, 0, 0, 1],
            [0, 0, 0, 0],
          ];
      spirit.animate(
        poses.map(([x, y, a, opacity]) => ({
          transform:
            "translate(" +
            x * dir +
            "px," +
            y +
            "px) rotate(" +
            a * dir +
            "deg)",
          opacity,
        })),
        { duration: motion ? 1500 : 250, easing: "ease-in", fill: "forwards" },
      ).onfinish = () => spirit.remove();
    }
    d.objects = d.objects.filter((o) => o.id !== id);
    d.slots = d.slots?.map((i) => (i === id ? null : i));
    (d.spent ??= []).push(id);
    if (here) {
      renderDecor();
      if ($("chestBox")) furnish();
    }
  } else {
    obj.magic = !!on;
    if (el) {
      dressToy(el, obj);
      if (motion && kind !== "grow")
        animateToy(el,
          kind === "jump"
            ? [
                { translate: "0 0" },
                { translate: "0 -60px", rotate: "-14deg" },
                { translate: "0 0" },
                { translate: "0 -16px" },
                { translate: "0 0" },
              ]
            : [
                { rotate: "0deg" },
                { rotate: "-9deg" },
                { rotate: "6deg" },
                { rotate: "0deg" },
              ],
          { duration: kind === "jump" ? 680 : 380 },
        );
    }
  }
  saveRooms();
}
window.trickTable = () => {
  if (!new URLSearchParams(location.search).has("magic")) return;
  const d = ensure(layout(me.room));
  if (d.magicDay === dayKey()) return;
  d.magicDay = dayKey();
  d.objects = d.objects.filter((o) => o.id === 110);
  d.slots = [];
  [105, 101, 5, 108, 4].forEach((id, i) => {
    if (!d.spent?.includes(id)) d.objects.push(placed(id, 13 + i * 16, 65));
  });
  saveRooms();
  renderDecor();
};
