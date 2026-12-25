// Shared pixel frames for the Pixi map, the window panorama and the shelf.
// The shelf is outside the WebGL viewport. Reuse the same artwork there
// without creating a second renderer or reading pixels back from the GPU.
(() => {
  const palette = {
    k: "#402337",
    o: "#f68a45",
    h: "#ffb35b",
    d: "#c35137",
    c: "#fff2cf",
    p: "#ff8490",
    r: "#df4256",
    g: "#ffdc54",
    b: "#61dfce",
    s: "#39213c66",
  };
  const frames = new Map();
  function frame(pose, step) {
    step &= 7;
    const key = pose + step;
    if (frames.has(key)) return frames.get(key);
    const canvas = document.createElement("canvas");
    canvas.width = 40;
    canvas.height = 25;
    const ctx = canvas.getContext("2d");
    const box = (x, y, w, h, c) => {
      ctx.fillStyle = palette[c];
      ctx.fillRect(Math.round(x), Math.round(y), w, h);
    };
    function art(x, y, rows) {
      rows.forEach((row, j) => {
        for (let i = 0; i < row.length; i++)
          if (row[i] !== ".") box(x + i, y + j, 1, 1, row[i]);
      });
    }
    const nap = pose === "nap",
      pet = pose === "pet",
      held = pose === "held";
    const low = nap || pet,
      curling = pose === "curl";
    const wave = [0, 1, 2, 1, 0, -1, -2, -1][step];
    const bob = low ? (step < 4 ? 0 : 1) : held ? 0 : step % 4 < 2 ? 1 : 0;
    if (!held) {
      box(6, 23, 27, 1, "s");
      box(9, 24, 20, 1, "s");
    }
    // A curled, ringed tail with a cream tip.
    if (!low) {
      const path = Array.from({ length: 13 }, (_, i) => [
        28 + Math.min(i, 5) + Math.round((wave * i) / 12) - Math.max(0, i - 10),
        15 + Number(curling) * 3 - i + Math.max(0, i - 10),
      ]);
      for (const [x, y] of path) box(x - 1, y - 1, 5, 5, "k");
      path.forEach(([x, y], i) =>
        box(x, y, 3, 3, i > 10 ? "c" : i % 5 < 2 ? "d" : "o"),
      );
    }
    const leg = (x, i) => {
      const phase = (step + i) % 8;
      const dx = held ? 0 : [-2, -2, -1, 0, 1, 2, 1, 0][phase];
      const y = held ? 23 : 22 - (phase > 4 ? 2 : 0);
      box(x + dx - 1, 15, 5, y - 14, "k");
      box(x + dx, 16, 3, y - 16, i > 3 ? "d" : "o");
      box(x + dx - 1, y - 2, 4, 2, "c");
      box(x + dx - 2, y - 2, 1, 3, "k");
      box(x + dx - 1, y, 4, 1, "k");
    };
    if (!low) {
      leg(14, 4);
      leg(23, 0);
      leg(10, 0);
      leg(27, 4);
    }
    const top = (low ? 10 : curling ? 10 : 7) + bob;
    const bottom = low ? 22 : curling ? 20 : 17 + bob;
    box(10, top, 19, bottom - top, "k");
    box(8, top + 2, 23, bottom - top - 2, "k");
    box(11, top + 1, 17, bottom - top - 2, "h");
    box(10, top + 2, 20, bottom - top - 3, "o");
    box(16, top + 1, 11, 2, "h");
    box(17, bottom - 3, 10, 2, "c");
    for (let i = 0; i < 3; i++) box(18 + 4 * i, top + 1, 2, 4 - (i % 2), "d");
    box(14, top + 4, 3, 7, "r");
    box(15, top + 10, 3, 2, "g");
    if (low) {
      box(7, 19, 14, 4, "k");
      box(8, 20, 5, 2, "c");
      box(14, 20, 6, 2, "c");
      const tip = step === 3 || step === 4 ? 1 : 0;
      art(20, 15 - tip, [
        ".........kkkk.",
        ".......kkhhhok",
        ".....kkhooddok",
        "...kkhoooddok.",
        "kkkccooddokk..",
        "kcccooddkk....",
        "kccookkk......",
        ".kkkk.........",
      ]);
    }
    const y = nap ? 9 : pet ? 6 : curling ? 6 : held ? 2 : 3 + bob;
    art(3, y, [
      ".kk.........kk.",
      ".khk.......khk.",
      ".kphkkkkkkkhpk.",
      ".kpoohdddhhopk.",
      ".khohdhdhdhohk.",
      "khhhhhhhhhhhhhk",
      "khooooooooooohk",
      "koooocccccooook",
      "koopcccpcccpook",
      "kccccccrcccccck",
      ".kccccckccccck.",
      "..kkkkkkkkkkk..",
    ]);
    for (const x of [6, 12]) {
      if (nap || pet || (!held && step === 6)) {
        box(x, y + 7, 3, 1, "k");
        if (pet) box(x + 1, y + 6, 1, 1, "k");
      } else {
        box(x, y + 5, 3, 4, "k");
        box(x, y + 5, 1, 1, "c");
        box(x + 1, y + 8, 2, 1, "b");
      }
    }
    box(1, y + 9, 4, 1, "k");
    box(16, y + 9, 4, 1, "k");
    if (low) {
      box(9, y + 9, 3, 1, "d");
      box(9, y + 10, 1, 1, "k");
      box(11, y + 10, 1, 1, "k");
      box(10, y + 10, 1, 1, "c");
    }
    if (nap && step === 5) box(4, y - 1, 2, 1, "k");
    if (pet)
      art(32, Math.max(2, 7 - step), [
        ".pp.pp.",
        "prrrrpp",
        "prrrrrp",
        ".prrrp.",
        "..prp..",
        "...p...",
      ]);
    frames.set(key, canvas);
    return canvas;
  }
  window.tabbyFrame = frame;
  const kitty = document.getElementById("kitty");
  if (!kitty) return;
  const canvas = document.createElement("canvas");
  canvas.width = 40;
  canvas.height = 25;
  canvas.className = "tabby";
  canvas.setAttribute("aria-hidden", "true");
  kitty.append(canvas);
  const ctx = canvas.getContext("2d");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let timer;
  function paint() {
    clearTimeout(timer);
    const visit = kitty.dataset.visit;
    if (
      !visit ||
      visit === "gone" ||
      document.hidden ||
      !kitty.getClientRects().length
    )
      return;
    const pose = kitty.classList.contains("carried")
      ? "held"
      : visit === "nap" && kitty.classList.contains("purr")
        ? "pet"
        : visit === "nap"
          ? "nap"
          : visit === "rise" || visit === "curl"
            ? "curl"
            : "walk";
    const animated =
      !reduced.matches &&
      !document.documentElement.matches(".visuals-off,.web-sleep");
    const delay = pose === "nap" ? 440 : pose === "pet" ? 110 : 80;
    const step =
      animated && pose !== "held" ? Math.floor(performance.now() / delay) : 0;
    ctx.clearRect(0, 0, 40, 25);
    ctx.drawImage(frame(pose, step), 0, 0);
    canvas.style.transform =
      (visit === "leave" || visit === "rise" ? "scaleX(-1) " : "") +
      (pose === "held" ? "rotate(-8deg)" : "");
    if (animated && pose !== "held") timer = setTimeout(paint, delay);
  }
  const changes = new MutationObserver(paint);
  changes.observe(kitty, {
    attributes: true,
    attributeFilter: ["class", "data-visit"],
  });
  changes.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["class"],
  });
  document.addEventListener("visibilitychange", paint);
  reduced.addEventListener("change", paint);
  paint();
})();
