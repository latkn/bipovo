const showcase = new URLSearchParams(location.search).has("play");
const examples = [0, 3, 5, 1, 4];
const activeTags = new Map();
const faceDigits = {
  1: "010110010010111",
  2: "111001111100111",
  3: "111001111001111",
  5: "111100111001111",
  7: "111001010010010",
};
function reels(result) {
  const digits = [1, 2, 3, 5, 7];
  return [1, 5, 25].map((n) => digits[Math.floor(result / n) % 5]);
}
function paintGame(el, type, value, animated = false) {
  const svg = el.querySelector("svg");
  const face = (v) => {
    const pip = type === 0 ? (v % 6) + 1 : 0;
    let art = "";
    const box = (x, y, w, h, fill) =>
      (art +=
        '<rect x="' +
        x +
        '" y="' +
        y +
        '" width="' +
        w +
        '" height="' +
        h +
        '" fill="' +
        fill +
        '"/>');
    const ink = "#312038";
    if (pip) {
      box(3, 1, 14, 14, ink);
      box(2, 2, 16, 12, ink);
      box(3, 3, 14, 10, "#b58da7");
      box(4, 2, 12, 12, "#deb5ac");
      box(3, 2, 12, 11, "#fff2c6");
      box(4, 2, 10, 1, "#fffef4");
      for (const [x, y] of [
        [],
        [4, 3],
        [12, 3],
        [4, 6.5],
        [8, 6.5],
        [12, 6.5],
        [4, 10],
        [12, 10],
      ].filter((_, i) =>
        ["", "4", "17", "147", "1267", "12467", "123567"][pip].includes(
          String(i),
        ),
      ))
        box(x, y, 2, 2, pip === 1 ? "#c34b45" : ink);
    } else {
      box(3, 1, 13, 14, ink);
      box(1, 4, 16, 8, ink);
      box(4, 2, 11, 12, "#cf4f50");
      box(5, 2, 9, 1, "#ffca62");
      box(17, 4, 1, 6, ink);
      box(17, 3, 2, 2, "#f94c54");
      box(2, 5, 14, 6, "#fff9d6");
      box(5, 12, 5, 1, ink);
      box(12, 12, 2, 1, "#ffda56");
      reels(v).forEach((n, j) =>
        [...faceDigits[n]].forEach((on, k) => {
          if (on === "1")
            box(
              2.5 + j * 4.75 + (k % 3) * 1.25,
              5.5 + Math.floor(k / 3),
              1.25,
              1,
              n === 7 ? "#d43741" : ink,
            );
        }),
      );
    }
    svg.innerHTML = art;
  };
  const label = type === 0 ? String((value % 6) + 1) : reels(value).join(" ");
  el.dataset.result = label;
  el.ariaLabel = (type === 0 ? "Кубик" : "Автомат") + " · " + label;
  clearInterval(el.spin);
  if (!animated || matchMedia("(prefers-reduced-motion: reduce)").matches) {
    face(value);
    return;
  }
  let frame = 0;
  const stop = type === 0 ? 6 : 14;
  el.spin = setInterval(() => {
    frame++;
    if (!el.isConnected || frame >= stop) {
      clearInterval(el.spin);
      face(value);
      return;
    }
    const settled = frame < 6 ? 1 : frame < 10 ? 5 : 25;
    face(
      type === 0
        ? frame
        : Math.floor((Math.random() * 125) / settled) * settled +
            (value % settled),
    );
  }, 65);
  if (type === 0)
    svg.animate(
      [
        { transform: "rotate(0)" },
        { transform: "translateY(-21px) rotate(195deg)" },
        { transform: "translateY(0) rotate(360deg)" },
      ],
      { duration: 420 },
    );
}
function labelToy(el, id, text, until) {
  const left = until - Date.now();
  if (left <= 0) return;
  const tag = document.createElement("span");
  tag.className = "dailyResult";
  tag.setAttribute("role", "status");
  tag.textContent = text;
  el.querySelector(".dailyResult")?.remove();
  el.append(tag);
  activeTags.set(id, { text, until });
  setTimeout(() => {
    tag.remove();
    if (activeTags.get(id)?.until === until) activeTags.delete(id);
  }, left);
}
function restoreToy(el, obj) {
  const id = obj.id,
    type = dailyType(id);
  if (type === 0 || type === 3)
    paintGame(el, type, obj.roll ?? (type === 0 ? 4 : 124));
  const last = activeTags.get(id);
  if (last) labelToy(el, id, last.text, last.until);
}
function launch(id, room, local) {
  const d = ensure(layout(room)),
    index = d.objects.findIndex((o) => o.id === id);
  const r =
    room === me.room &&
    document.querySelector('[data-prop="' + id + '"]')?.getBoundingClientRect();
  if (local && index < 0) return;
  if (index >= 0) d.objects.splice(index, 1);
  if (d.slots) d.slots = d.slots.map((v) => (v === id ? null : v));
  if (local) {
    giveToy(id, -1);
    saveRooms();
    emit("flight", { id });
  }
  if (me.room === room) {
    renderDecor();
  }
  if (!$("town").hidden || $("popup").classList.contains("restFull")) return;
  const ship = document.createElement("div");
  ship.className = "flyRocket";
  ship.innerHTML = art(id);
  document.body.append(ship);
  const w = innerWidth,
    h = innerHeight,
    x = r ? r.left + r.width / 2 : -55,
    y = r ? r.top + r.height / 2 : h * 0.56;
  const points = [
    [x, y, r ? 0 : 68],
    [x + (r ? 0 : w * 0.2), h * 0.35, 25],
    [w * 0.73, h * 0.19, 87],
    [w * 0.88, h * 0.34, 185],
    [w * 0.69, h * 0.48, 256],
    [w * 0.25, h * 0.4, 281],
    [w * 0.13, h * 0.21, 340],
    [w * 0.34, h * 0.15, 455],
    [w * 0.62, h * 0.32, 460],
    [w + 85, -85, 398],
  ];
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const frames = reduced
    ? [
        { left: "50%", top: "25%", opacity: 1 },
        { left: "50%", top: "25%", opacity: 0 },
      ]
    : points.map(([a, b, angle]) => ({
        transform:
          "translate(" + a + "px," + b + "px) rotate(" + angle + "deg)",
      }));
  ship
    .animate(frames, {
      duration: reduced ? 900 : 4300,
      easing: "ease-in-out",
      fill: "forwards",
    })
    .finished.then(() => ship.remove());
  ding("daily5");
}
window.playTable = () => {
  if (!showcase) return;
  const room = me.room,
    d = ensure(layout(room));
  d.objects = d.objects.filter((o) => o.id === 110);
  [600, 601, 602, 603, 604, 605].forEach((id, i) =>
    d.objects.push(placed(id, [12, 28, 44, 60, 74, 87][i], 55)),
  );
  d.slots = [];
  renderDecor();
};
