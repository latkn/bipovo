(() => {
  const cat = $("kitty");
  const demo = new URLSearchParams(location.search).has("cat");
  cat.insertAdjacentHTML(
    "beforeend",
    `<svg class="roaming" viewBox="0 0 30 19" shape-rendering="crispEdges" aria-hidden="true">
    <g stroke="#402638" stroke-width="1" fill="#ffa45c">
      <path d="M22 9h3V4h1V2h3v3h-1v5h-1v2h-5Z"/>
      <g class="hind" fill="#d56845"><path d="M9 12h3v6H8v-2h1ZM22 12h3v6h-4v-2h1Z"/></g>
      <g class="stride"><path d="M6 12h3v6H5v-2h1ZM19 12h3v6h-4v-2h1Z"/></g>
      <path d="M6 7h3V6h14v1h2v2h1v4h-2v1H8v-1H6Z"/>
      <path fill="#d56845" stroke="none" d="M14 7h2v3h-2zm4 0h2v4h-2zm4 0h1v3h-1z"/>
      <g class="snout">
        <path d="M2 2h1v1h1v1h5V3h1V2h1v4h1v5h-2v1H3v-1H1V6h1Z"/>
        <path stroke="none" fill="#ffebbf" d="M2 8h9v2H9v1H4v-1H2Z"/>
        <path stroke="none" fill="#402638" d="M3 7h1v2H3zm5 0h1v2H8z"/>
        <path stroke="none" fill="#f27777" d="M5 9h2v1H5z"/>
      </g>
    </g></svg>`,
  );
  let drag,
    suppress = false,
    current,
    key;
  const wait = (a, b) => Math.round(1000 * (a + Math.random() * (b - a)));
  const village = () =>
    "bipovo.cat.v2." +
    (demo ? "fast." : "normal.") +
    (window.boardTown || "preview");
  const bus =
    typeof BroadcastChannel === "function"
      ? new BroadcastChannel("bipovo.cat")
      : null;
  const read = () => {
    try {
      return JSON.parse(localStorage.getItem(key));
    } catch {
      return current;
    }
  };
  function save(v) {
    current = v;
    try {
      localStorage.setItem(key, JSON.stringify(v));
    } catch {}
  }
  function visit(previous) {
    const choices = rooms.map((_, i) => i).filter((i) => i !== previous);
    const room =
      previous == null
        ? me.room
        : (choices[Math.floor(Math.random() * choices.length)] ?? me.room);
    const start =
      Date.now() +
      (previous!=null && room!==previous ? 7000 : demo
        ? previous == null
          ? 550
          : 11800
        : previous == null
          ? wait(12, 95)
          : wait(8, 150));
    return {
      room,
      start,
      rise: start + 2380 + (demo ? 7000 : wait(40, 300)),
      last: 0,
    };
  }
  function update(action) {
    const id = village();
    if (key !== id) {
      current = null;
      key = id;
    }
    if (!action && !$("town").hidden) return paint("gone");
    function sync() {
      if (id !== village()) return;
      const now = Date.now();
      let v = action ? read() : current;
      if (!v || Date.now() >= v.rise + 2160 || !rooms[v.room]) v = read();
      if (!v || !rooms[v.room] || now >= v.rise + 2160) {
        if (!$("town").hidden) return paint("gone");
        save((v = visit(v?.room)));
      }
      const here = v.room === me.room && $("town").hidden && now >= v.start;
      if (here && action && v.start === action.start) {
        if (action.kind === "remove") save((v = visit(v.room)));
        else if (now < v.rise && now - v.last >= 4000) {
          save((v = { ...v, last: now, rise: Math.min(v.rise, Math.max(v.start+2380, now+440)) }));
          window.playVillageCue?.("meow", true);
          bus?.postMessage({ id, room: v.room, start: v.start, at: now });
        }
      }
      current = v;
      window.catDestination?.(v.room,v.start);
      const t = now - v.start;
      paint(
        !here || t < 0
          ? "gone"
          : now >= v.rise + 460
            ? "leave"
            : now >= v.rise
              ? "rise"
              : t < 1900
                ? "arrive"
                : t < 2380
                  ? "curl"
                  : "nap",
      );
    }
    if (
      !action &&
      current &&
      rooms[current.room] &&
      Date.now() < current.rise + 2160
    )
      return sync();
    if (navigator.locks) navigator.locks.request(id, sync);
    else sync();
  }
  function paint(state) {
    if (drag || cat.dataset.visit === state) return;
    if(state==="rise")cat.classList.remove("purr");
    if(state==="leave") window.catOutside?.(current.rise+2160-Date.now());
    cat.dataset.visit = state;
    cat.inert = state === "gone";
    cat.style.animationDelay =
      state === "arrive" || state === "leave"
        ? Math.min(
            0,
            (state === "arrive" ? current.start : current.rise + 460) -
              Date.now(),
          ) + "ms"
        : "";
  }
  if (bus)
    bus.onmessage = ({ data }) => {
      if (
        data.id === village() &&
        data.room === me.room &&
        data.start === current?.start &&
        $("town").hidden &&
        Date.now() - data.at < 1500
      )
        window.playVillageCue?.("meow", true);
    };
  window.petVillageCat = () => update({ kind: "pet", start: current?.start });
  window.addEventListener("storage", (e) => {
    if (e.key === key) {
      current = read();
      update();
    }
  });
  document.addEventListener("visibilitychange", () => {
    current = null;
    update();
  });
  setInterval(() => update(), 250);
  paint("gone");

  cat.addEventListener(
    "click",
    (e) => {
      if (suppress && e.detail) {
        e.stopImmediatePropagation();
        e.preventDefault();
      }
      suppress = false;
    },
    true,
  );
  cat.onpointerdown = (e) => {
    if (e.button !== 0 || drag) return;
    suppress = false;
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
    cat.setPointerCapture(e.pointerId);
  };
  function move(e) {
    if (!drag || drag.id !== e.pointerId) return;
    const dx = e.clientX - drag.x,
      dy = e.clientY - drag.y;
    if (!suppress && Math.hypot(dx, dy) < 5) return;

    suppress = true;
    cat.classList.add("carried");
    cat.style.translate = dx + "px " + (dy + 7) + "px";
    if (
      e.clientX <= 2 ||
      e.clientY <= 2 ||
      e.clientX >= innerWidth - 3 ||
      e.clientY >= innerHeight - 3
    )
      end(true);
  }
  function end(out) {
    if (!drag) return;
    drag = null;
    cat.classList.remove("carried");
    cat.style.translate = "";
    if (out) {
      paint("gone");
      update({ kind: "remove", start: current?.start });
    } else update();
  }
  cat.onpointermove = move;
  cat.onpointerup = (e) => {
    move(e);
    end(false);
  };
  cat.onlostpointercapture = () => end(false);
  update();
})();
