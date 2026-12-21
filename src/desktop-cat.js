(() => {
  const cat = $("kitty");
  if (widgetOnly || restOnly || !cat) return;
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
    local;
  function update() {
    if (!model || !window.efirReady || !$("town")?.hidden) return paint("gone");
    const now = Date.now();
    if (model.solo && (!local || now >= local.rise + 2160)) {
      const neighbors=keys.filter(key=>key!==local?.room);
      const travel=local && neighbors.length>0;
      const start = now + (travel ? 7000 : 10000 + Math.random() * 85000);
      local = {
        room: travel ? neighbors[Math.floor(Math.random()*neighbors.length)] : keys[me.room],
        start,
        rise: start + 43000 + Math.random() * 260000,
      };
    }
    current = model.solo ? local : model.catVisit;
    if(current)window.catDestination?.(keys.indexOf(current.room),current.start);
    if (
      !current ||
      (!model.solo && !model.online) ||
      current.room !== keys[me.room] ||
      now < current.start ||
      now >= current.rise + 2160
    )
      return paint("gone");
    const t = now - current.start;
    paint(
      now >= current.rise + 460
        ? "leave"
        : now >= current.rise
          ? "rise"
          : t < 1900
            ? "arrive"
            : t < 2380
              ? "curl"
              : "nap",
    );
  }
  document.addEventListener("visibilitychange",update);
  setInterval(update, 200);
  paint("gone");
  function paint(state) {
    if (drag || cat.dataset.visit === state) return;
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
  cat.addEventListener(
    "click",
    (e) => {
      if (suppress && e.detail) {
        e.stopImmediatePropagation();
        e.preventDefault();
      } else if (!current || current.petted || Date.now() >= current.rise) {
        e.stopImmediatePropagation();
      } else if (model.solo) {
        current.petted = true;
        current.rise = Math.min(current.rise, Math.max(current.start + 2380, Date.now() + 440));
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
      if (model?.solo) local = null;
      else {
        bridge("catLeave");
        if (current) current.rise = 0;
      }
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
