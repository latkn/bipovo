(() => {
  const root = $("cabin"),
    studio = root.querySelector(".studio"),
    wall = studio.querySelector(".timber");
  const track = document.createElement("div");
  track.className = "tableTrack";
  track.tabIndex = 0;
  track.setAttribute("role", "region");
  track.setAttribute("aria-label", "Общий стол. Листай влево и вправо");
  studio.before(track);
  track.append(studio);
  const guides = document.createElement("div");
  guides.className = "rackGuides";
  guides.setAttribute("aria-hidden", "true");
  for (let i = 0; i < 8; i++) {
    const cell = document.createElement("i");
    cell.style.left = (i < 4 ? 0 : 86.25) + (i % 2) * 6.875 + "%";
    cell.style.bottom = 100 - ((i % 4 < 2 ? 40 : 77) / 92) * 100 + "%";
    guides.append(cell);
  }
  studio.append(guides);
  const cells = [...guides.children];
  function slots() {
    const d = layout(me.room);
    return (d.slots ??= []);
  }
  function put(id, index) {
    const a = slots();
    for (let i = 0; i < a.length; i++) if (a[i] === id) a[i] = null;
    if(id===110){layout(me.room).boardTable=index==null;if(index!=null)index-=index%2;}
    if (index != null) a[index] = id;
  }
  function reserved(index, id) {
    if (window.breakClockOccupies?.(index)) return true;
    const a = slots();
    if (
      (index === 2 || index === 3) &&
      id !== 110 &&
      !layout(me.room).boardTable &&
      a.indexOf(110) < 0 &&
      layout(me.room).objects.some((o) => o.id === 110)
    )
      return true;
    if (id===110) return [index,index^1].some(i=>a[i]!=null && a[i]!==110);
    if(a[index^1]===110)return true;
    return a[index] != null && a[index] !== id;
  }
  function hover(e, id) {
    let match = null;
    cells.forEach((cell, i) => {
      const r = cell.getBoundingClientRect(),
        free = !reserved(i, id);
      const hit =
        free &&
        e.clientX >= r.left &&
        e.clientX < r.right &&
        e.clientY >= r.top - 8 &&
        e.clientY <= r.bottom + 10;

      if (hit) match = i;
    });
    return match;
  }
  function clear() {
    guides.classList.remove("visible");
  }
  window.racks = { put, hover, clear, freePair: i => !reserved(i,-1) && !reserved(i+1,-1) };
  function place() {
    const tray = studio.querySelector(".deskTray");
    if (!tray) return;
    const a = slots(),
      d = layout(me.room);
    for (const el of tray.querySelectorAll(".placed,.tape")) {
      const id = el.matches(".tape")
        ? 6
        : d.objects[Number(el.dataset.object)]?.id;
      const i = a.indexOf(id);
      if(id===110)el.classList.toggle("onTable",i<0 && !!d.boardTable);
      if(i<0)el.classList.remove("onRack");
      if (i < 0 || i > 7 || el.matches(".movingProp")) continue;
      const r = cells[i].getBoundingClientRect(),
        area = el.parentNode.getBoundingClientRect();
      const scale = area.width / el.parentNode.offsetWidth;
      el.classList.add("onRack");
      el.style.setProperty(
        "--rack-x",
        ((id===110 ? (r.left+cells[i^1].getBoundingClientRect().left)/2 : r.left) + r.width / 2 - area.left) / scale + "px",
      );
      el.style.setProperty("--rack-y", (r.bottom - area.top) / scale + "px");
      el.style.setProperty(
        "--rack-w",
        Math.min(r.width * (id===110?1.6:0.99), r.height * 1.1) / scale + "px",
      );
    }
  }
  const brush =
    '<svg viewBox="0 0 18 16" aria-hidden="true" shape-rendering="crispEdges"><path fill="#412438" d="M0 0h18v16H0z"/><path fill="#ffce78" d="M1 1h16v13H1z"/><path fill="#6c78ac" d="M3 3h12v9H3z"/><path fill="#ffed96" d="M11 4h3v3h-3z"/><path fill="#3c6357" d="M3 10h2V8h2V6h2v2h2v2h1V9h3v3H3z"/><path fill="#89dfa7" d="M3 10h2V8h2V6h2v2H8v1H6v2H3z"/></svg>';
  const positions = new Map(),
    desks = $("desks"),
    sky = studio.querySelector(".nightView");
  const skyline = document.createElementNS(sky.namespaceURI, "g");
  skyline.id = "skyline";
  while (sky.firstChild) skyline.append(sky.firstChild);
  sky.append(skyline, $("moon") || skyline.querySelector("#moon"));
  let currentRoom = -1,
    previousWidth = 0;
  function repeat(target, id, units) {
    target.setAttribute("viewBox", "0 0 " + units + " 92");
    target.querySelectorAll("use").forEach((el) => el.remove());
    for (let i = 1; i < Math.ceil(units / 320); i++) {
      const part = document.createElementNS(target.namespaceURI, "use");
      part.setAttribute("href", "#" + id);
      part.setAttribute(
        "transform",
        i % 2
          ? "translate(" + (i + 1) * 320 + " 0) scale(-1 1)"
          : "translate(" + i * 320 + " 0)",
      );
      target.append(part);
    }
  }
  function resizeTable(n) {
    const viewport = track.clientWidth;
    if (!viewport) return;
    const edge = Math.min(146, Math.max(76, viewport * 0.1375));
    const stride =
      n > 4
        ? Math.max(155, Math.min(206, (viewport - edge) / 4.3))
        : viewport < 610
          ? 147
          : Math.max(158, Math.min(201, (viewport - edge * 2) / 4));
    const width = Math.max(viewport, Math.ceil(n * stride + edge * 2));
    const wide = width > viewport + 2;
    track.classList.toggle("long", wide);
    studio.style.width = width + "px";
    studio.style.setProperty("--edgeWidth", edge + "px");
    studio.style.setProperty("--stride", stride + "px");
    if (previousWidth !== width || studio.dataset.edge !== String(edge)) {
      const units = (44 * width) / edge;
      repeat(wall, "lights", units);
      // Shape the hit area around the wire, leaving the status bubbles free.
      const upper=[], lower=[];
      for(let x=0;x<units+4;x+=4){
        const y=3+8*Math.abs(Math.sin(x*Math.PI/80));
        const left=(x*100/units).toFixed(3)+"% ";
        upper.push(left+Math.max(0,(y-3)*5)+"%");
        lower.push(left+((y+8)*5)+"%");
      }
      studio.querySelector(".garlandSwitch").style.clipPath="polygon("+upper.concat(lower.reverse()).join(",")+")";
      repeat(sky, "skyline", units);
      $("wallRight").setAttribute(
        "transform",
        "translate(" + (units - 320) + " 0)",
      );
      previousWidth = width;
      studio.dataset.edge = edge;
    }
    if (currentRoom !== me.room) {
      currentRoom = me.room;
      track.scrollLeft = positions.get(me.room) || 0;
    }
    track.setAttribute("aria-label", "Общий стол · " + n + " чел.");
  }
  new ResizeObserver(() => {
    resizeTable(desks.children.length);
    place();
  }).observe(track);
  track.addEventListener(
    "scroll",
    () => {
      positions.set(currentRoom, track.scrollLeft);
      studio.querySelector(".view")?.style.setProperty("--vistaScroll",track.scrollLeft+"px");

      if ($("chestBox") && !$("toyGhost"))
        document.querySelector(".foldChest")?.click();
    },
    { passive: true },
  );
  let pan = null,
    skip = false;
  track.addEventListener("pointerdown", (e) => {
    if (
      !track.classList.contains("long") ||
      e.button !== 0 ||
      e.pointerType === "touch" ||
      e.target.closest(".placed,.tape")
    )
      return;
    skip = false;
    pan = { id: e.pointerId, x: e.clientX, at: track.scrollLeft };
  });
  window.addEventListener("pointermove", (e) => {
    if (!pan || pan.id !== e.pointerId) return;
    const offset = pan.x - e.clientX;
    if (!pan.active && Math.abs(offset) < 5) return;
    if (!pan.active) {
      track.setPointerCapture(e.pointerId);
      track.classList.add("panning");
      pan.active = true;
    }
    track.scrollLeft = pan.at + offset;
  });
  function end(e) {
    if (!pan || e.pointerId !== pan.id) return;
    skip = pan.active;
    pan = null;
    track.classList.remove("panning");
    setTimeout(() => (skip = false), 0);
  }
  window.addEventListener("pointerup", end, true);
  window.addEventListener("pointercancel", end, true);
  track.addEventListener(
    "click",
    (e) => {
      if (skip) {
        e.preventDefault();
        e.stopImmediatePropagation();
      }
    },
    true,
  );
  track.addEventListener(
    "wheel",
    (e) => {
      if (
        e.ctrlKey ||
        !track.classList.contains("long") ||
        Math.abs(e.deltaX) > Math.abs(e.deltaY)
      )
        return;
      const before = track.scrollLeft;
      track.scrollLeft += e.deltaY * (e.deltaMode === 1 ? 20 : 1);
      if (before !== track.scrollLeft) e.preventDefault();
    },
    { passive: false },
  );
  let frame = 0;
  const cancelSlide = () => {
    cancelAnimationFrame(frame);
    frame = 0;
  };
  window.slideProp = (e) => {
    if (!e.isTrusted || !track.classList.contains("long")) return;
    cancelSlide();
    const rect = track.getBoundingClientRect(),
      x = e.clientX;
    const speed = x < rect.left + 40 ? -12 : x > rect.right - 40 ? 12 : 0;
    if (!speed) return;
    function tick() {
      if (!e.target.isConnected) return;
      const before = track.scrollLeft;
      track.scrollLeft += speed;
      if (before === track.scrollLeft) return;
      e.target.dispatchEvent(
        new PointerEvent("pointermove", {
          pointerId: e.pointerId,
          clientX: e.clientX,
          clientY: e.clientY,
          bubbles: true,
          buttons: 1,
        }),
      );
      frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
  };
  for (const name of ["pointerup", "pointercancel", "blur"])
    window.addEventListener(name, cancelSlide, true);

  function refresh() {
    const n = $("desks").children.length;
    for (const text of $("desks").querySelectorAll("small")) {
      text.classList.toggle("ordinary", text.textContent === "За компьютером");
      text.parentElement.querySelector("b").title = text.textContent;
    }
    resizeTable(n);
    const btn = studio.querySelector(".skyEdit");
    if (btn && !btn.dataset.pixel) {
      btn.dataset.pixel = "1";
      btn.innerHTML = brush;
    }
    place();
  }
  new MutationObserver(refresh).observe(studio, { childList: true });
  new MutationObserver(refresh).observe($("desks"), { childList: true });
  new ResizeObserver(place).observe(wall);
  window.addEventListener("resize", place);
  document.addEventListener("pointercancel", clear);
  refresh();
  const map = window.bipMap;
  const switcher = document.createElement("button");
  switcher.className = "bareKey";
  switcher.id = "fullHouse";
  switcher.textContent = "Комната на 15 человек";
  $("townExtras").append(switcher);
  let saved = null;
  const names = [
    "Лера",
    "Саша",
    "Аня",
    "Егор",
    "Даша",
    "Кирилл",
    "Юля",
    "Матвей",
    "Марат",
    "Вера",
    "Илья",
    "Александра",
    "Рома",
    "Женя",
  ];
  const states = [
    "open",
    "focus",
    "meeting",
    "open",
    "open",
    "dnd",
    "open",
    "open",
    "open",
    "meeting",
    "focus",
    "open",
    "open",
    "open",
  ];
  const labels = [
    "Рисую",
    "Пишу код",
    "Созвон",
    "Кофе",
    "Слушаю",
    "Перерыв",
    "На волне",
    "Релиз",
    "Обедаю",
    "На встрече",
    "Думаю",
    "Есть идея",
    "Рисую",
    "В потоке",
  ];
  const marks = [
    "✨",
    "💻",
    "📞",
    "☕",
    "🎧",
    "☕",
    "🎧",
    "🚀",
    "🍕",
    "📞",
    "💻",
    "💡",
    "✨",
    "🎧",
  ];
  function toggle() {
    if (!saved) {
      saved = map.members.slice();
      const group = names.map((name, i) => ({
        name,
        emoji: marks[i],
        text: labels[i],
        room: 0,
        color: [
          "#c7b4ee",
          "#98d5ca",
          "#ef997b",
          "#9dbdf3",
          "#f7a9c5",
          "#ead490",
        ][i % 6],
        mode: states[i],
        away: [3, 8, 12].includes(i),
        onBreak: i === 8,
        receiveAway: i === 3,
      }));
      map.members.splice(0, map.members.length, ...group);
      switcher.textContent = "Вернуть обычную избу";
    } else {
      map.members.splice(0, map.members.length, ...saved);
      saved = null;
      switcher.textContent = "Комната на 15 человек";
    }
    map.home();
    map.select(0);
    map.enter(false);
  }
  switcher.onclick = toggle;
  window.openLongTable = () => {
    $("prologue").hidden = true;
    $("town").inert = false;
    if (saved) {
      map.home();
      map.select(0);
      map.enter(false);
    } else toggle();
  };
  $("menuMap").addEventListener("click", () => {
    saved = null;
    switcher.textContent = "Попробовать 15 человек";
  });
  if (
    location.hash === "#crowd" ||
    document.documentElement.hasAttribute("data-crowd")
  ) {
    $("prologue").hidden = true;
    $("town").inert = false;
    toggle();
  }
})();
