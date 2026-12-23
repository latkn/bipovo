// Temporary room effects. Pictures and reminders never enter snapshot().
const extrasDemo = new URLSearchParams(location.search).has("toys");
const roomBus =
  typeof BroadcastChannel === "function"
    ? new BroadcastChannel("bipovo.table.preview.v1")
    : null;
const scope = () => new URLSearchParams(location.search).has("post")?"post-preview": new URLSearchParams(location.search).has("games")?"games-preview": new URLSearchParams(location.search).has("magic")?"magic-preview":
  showcase
    ? "play-preview"
    : goldDemo
      ? "gold-preview"
      : window.boardTown || "demo";
const stamps = new Map(),
  alarms = new Map();
let currentDay = dayKey(),
  lastHouse = -1,
  fx,
  stopCamera,
  alarmTimeout,
  edgeHint;
const roomKey = (room) => JSON.stringify([scope(), room]);
function emit(kind, data = {}) {
  roomBus?.postMessage({
    kind,
    room: me.room,
    scope: scope(),
    day: dayKey(),
    ...data,
  });
}
function ding(kind) {
  if (kind !== "knock" && kind !== "alarm") return toySound(kind);
  try {
    fx ??= window.villageAudio();
    if (fx.state === "suspended") void fx.resume();
    const play = (frequency, t, duration, vol, type, end) => {
      const osc = fx.createOscillator(),
        gain = fx.createGain(),
        at = fx.currentTime + t;
      osc.type = type;
      osc.frequency.setValueAtTime(frequency, at);
      if (end) osc.frequency.exponentialRampToValueAtTime(end, at + duration);
      gain.gain.setValueAtTime(0.0001, at);
      gain.gain.linearRampToValueAtTime(vol, at + 0.009);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + duration);
      osc.connect(gain).connect(fx.destination);
      osc.start(at);
      osc.stop(at + duration);
    };
    if (kind === "knock")
      for (const t of [0, 0.16]) {
        play(240, t, 0.15, 0.13, "sine", 105);
        play(530, t, 0.06, 0.035, "triangle", 360);
      }
    if (kind === "alarm")
      for (let i = 0; i < 8; i++) {
        play(i % 2 ? 880 : 1175, i * 0.14, 0.38, 0.085, "triangle");
        play(i % 2 ? 1760 : 2350, i * 0.14, 0.33, 0.016, "sine");
      }
  } catch {}
}
function duck() {
  ding("duck");
  document
    .querySelector('[data-prop="100"]')
    ?.animate(
      [
        { rotate: "0deg" },
        { rotate: "-13deg", translate: "0 -9px" },
        { rotate: "8deg" },
        { rotate: "0deg" },
      ],
      { duration: 280, iterations: 2 },
    );
}
function clearDay() {
  if (currentDay === dayKey()) return;
  currentDay = dayKey();
  document.querySelector(".crater")?.remove();
  stamps.clear();
  alarms.clear();
  stopCamera?.();
  document
    .querySelectorAll(".instantPrint,.alarmBadge,#roomRing")
    .forEach((el) => el.remove());
  if ($("printDialog") || $("reminderForm")) close();
}
function markAlarm() {
  const el = document.querySelector('[data-prop="109"]');
  if (!el) return;
  el.querySelector(".alarmBadge")?.remove();
  const a = alarms.get(roomKey(me.room));
  if (a) {
    const tag = document.createElement("span");
    tag.className = "alarmBadge";
    tag.textContent = new Date(a.at).toLocaleTimeString("ru", {
      hour: "2-digit",
      minute: "2-digit",
    });
    el.append(tag);
  }
}
function checkAlarm() {
  clearDay();
  for (const [key, a] of alarms) {
    if (Date.now() < a.at) continue;
    alarms.delete(key);
    if (key !== roomKey(me.room)) continue;
    markAlarm();
    ding("alarm");
    document
      .querySelector('[data-prop="109"]')
      ?.animate([{ rotate: "-14deg" }, { rotate: "14deg" }], {
        duration: 90,
        direction: "alternate",
        iterations: 18,
      });
    $("roomRing")?.remove();
    const ring = document.createElement("button");
    ring.id = "roomRing";
    ring.setAttribute("popover", "manual");
    ring.innerHTML = art(109) + "<span>" + esc(a.text) + "</span> ×";
    document.body.append(ring);
    ring.showPopover();
    ring.onclick = () => ring.remove();
    clearTimeout(alarmTimeout);
    alarmTimeout = setTimeout(() => ring.remove(), 14000);
  }
}
setInterval(checkAlarm, 500);
window.addEventListener("focus", checkAlarm);
function reminder() {
  const room = me.room,
    key = roomKey(room),
    old = alarms.get(key);
  const local = new Date(old?.at ?? Date.now() + 5 * 60000);
  show(
    "Будильник",
    '<form id="reminderForm"><div class="propIntro">' +
      art(109) +
      "<div>Сегодня · " +
      esc(rooms[room]) +
      '<small>Услышат все, кто будет в избе</small></div></div><label class="field">Во сколько<input type="time" required id="when"></label><label class="field">О чём напомнить<input id="what" maxlength="80" placeholder="Например, общий созвон"></label><small role="alert" id="alarmError"></small><div class="actions">' +
      (old ? '<button type="button" id="unsetAlarm">Снять</button>' : "") +
      '<button type="submit" class="primary">' +
      (old ? "Изменить" : "Завести") +
      "</button></div></form>",
  );
  $("when").value = [local.getHours(), local.getMinutes()]
    .map((n) => String(n).padStart(2, "0"))
    .join(":");
  $("what").value = old?.text || "";
  const form = $("reminderForm");
  const current = () => form.isConnected && $("popup").open &&
    me.room === room && layout(room).objects.some(o => o.id === 109);
  function apply(a) {
    if (!current()) return;
    if (a) alarms.set(key, a);
    else alarms.delete(key);
    emit("alarm", { room, a });
    markAlarm();
    close();
  }
  if (old) $("unsetAlarm").onclick = () => apply(null);
  form.onsubmit = (e) => {
    e.preventDefault();
    if (!current()) return;
    const d = new Date();
    const [h, m] = $("when").value.split(":").map(Number);
    d.setHours(h, m, 0, 0);
    if (d.getTime() <= Date.now()) {
      $("alarmError").textContent = "Выбери время позже текущего.";
      return;
    }
    apply({ at: d.getTime(), text: $("what").value.trim() || "Время пришло!" });
  };
}
function camera() {
  const room = me.room,
    day = dayKey();
  show(
    "Моментальное фото",
    '<section id="printDialog"><div class="photoPaper"><div class="photoStage">' +
      art(106) +
      '<video playsinline muted autoplay hidden></video><canvas width="360" height="300" hidden></canvas></div><b>' +
      esc(rooms[room]) +
      '</b></div><p role="status" id="photoLine">Снимок увидят в этой избе после твоего подтверждения. Он исчезнет ночью или при закрытии вкладок.</p><div class="actions"><button id="openLens" class="primary">Включить камеру</button><button id="snap" hidden class="primary">Снять</button><button id="publishShot" hidden class="primary">На стол</button></div></section>',
  );
  const dialog = $("popup"),
    panel = $("printDialog"),
    video = panel.querySelector("video"),
    canvas = panel.querySelector("canvas"),
    icon = panel.querySelector("svg"),
    line = $("photoLine"),
    start = $("openLens"),
    snap = $("snap"),
    publish = $("publishShot");
  let stream,
    alive = true;
  let attempt = 0,
    timer;
  const device = document.createElement("select");
  device.ariaLabel = "Выбор камеры";
  device.hidden = true;
  device.id = "lensDevice";
  line.before(device);
  const stop = () => {
    ++attempt;
    clearTimeout(timer);
    stream?.getTracks().forEach((t) => t.stop());
    stream = null;
    video.srcObject = null;
    video.hidden = true;
    snap.hidden = true;
    video.onloadeddata = null;
    video.onerror = null;
  };
  const dispose = () => {
    alive = false;
    stop();
    stopCamera = null;
    canvas.width = 0;
    watch.disconnect();
    window.removeEventListener("pagehide", dispose);
  };
  const watch = new MutationObserver(() => {
    if (!panel.isConnected || !dialog.open) dispose();
  });
  watch.observe(dialog, {
    attributes: true,
    attributeFilter: ["open"],
    childList: true,
    subtree: true,
  });
  stopCamera = dispose;
  window.addEventListener("pagehide", dispose);
  function failed(reason) {
    stop();
    const hints = {
      NoAPI: "В этом окне веб-камера недоступна. Открой макет в Edge.",
      PermissionPolicy:
        "Встроенное окно блокирует камеру. Открой макет отдельно в Edge.",
      NotAllowedError:
        /Mac/.test(navigator.platform) ? "Открой Системные настройки → Конфиденциальность и безопасность → Камера. Разреши доступ для Бипово и перезапусти приложение." : "Разреши доступ к камере для Бипово в настройках конфиденциальности и повтори попытку.",
      NotFoundError:
        "Браузер не видит камеру. Проверь подключение USB и попробуй в Edge.",
      NotReadableError:
        "Не удалось запустить камеру. Закрой приложения, использующие её, и повтори.",
      OverconstrainedError: "Выбранная камера недоступна. Выбери другую.",
      AbortError: "Запуск камеры прерван. Повтори попытку.",
      SecurityError:
        "Браузер запретил использование камеры. Попробуй открыть макет в Edge.",
      WaitAccess:
        "Браузер не ответил на запрос доступа. Проверь окно разрешения или открой макет в Edge.",
      NoFrame:
        "Доступ получен, но нет изображения. Выбери другую камеру или открой макет в Edge.",
      Ended: "Соединение с камерой прервалось. Проверь подключение.",
    };
    line.textContent =
      (hints[reason] || "Не удалось открыть камеру. Попробуй в Edge.") +
      " (" +
      reason +
      ")";
    start.hidden = false;
    start.disabled = false;
    start.textContent = "Повторить";
    icon.style.display = canvas.hidden ? "" : "none";
    publish.hidden = canvas.hidden;
    device.disabled = false;
  }
  async function listCameras(id, token) {
    try {
      const cams = (await navigator.mediaDevices.enumerateDevices()).filter(
        (d) => d.kind === "videoinput" && d.deviceId,
      );
      if (!alive || token !== attempt) return;
      device.replaceChildren(
        ...cams.map(
          (d, i) => new Option(d.label || "Камера " + (i + 1), d.deviceId),
        ),
      );
      if (id) device.value = id;
      device.hidden = cams.length < 2;
      device.disabled = false;
    } catch {}
  }
  device.onchange = () => start.onclick();
  start.onclick = async () => {
    stop();
    const token = attempt;
    const valid = () => alive && dialog.open && panel.isConnected && token === attempt &&
      me.room === room && layout(room).objects.some(o => o.id === 106);
    start.disabled = true;
    device.disabled = true;
    publish.hidden = true;
    if (!navigator.mediaDevices?.getUserMedia) return failed("NoAPI");
    if (
      document.permissionsPolicy?.allowsFeature?.("camera") === false ||
      document.featurePolicy?.allowsFeature?.("camera") === false
    )
      return failed("PermissionPolicy");
    line.textContent = "Ждём разрешения на доступ к камере…";
    timer = setTimeout(() => failed("WaitAccess"), 20000);
    try {
      const result = await navigator.mediaDevices.getUserMedia({
        video: device.value ? { deviceId: { exact: device.value } } : true,
        audio: false,
      });
      if (!valid()) {
        result.getTracks().forEach((t) => t.stop());
        return;
      }
      clearTimeout(timer);
      stream = result;
      const track = stream.getVideoTracks()[0];
      if (!track) return failed("NotFoundError");
      track.onended = () => {
        if (valid()) failed("Ended");
      };
      void listCameras(track.getSettings?.().deviceId, token);
      line.textContent = "Доступ получен. Ждём первый кадр…";
      video.muted = true;
      video.playsInline = true;
      video.hidden = false;
      canvas.hidden = true;
      icon.style.display = "none";
      video.onerror = () => {
        if (valid()) failed("NoFrame");
      };
      const ready = () => {
        if (!valid() || !video.videoWidth || video.readyState < 2) return;
        clearTimeout(timer);
        line.textContent = "Камера включена только для тебя.";
        start.hidden = true;
        start.disabled = false;
        snap.hidden = false;
      };
      timer = setTimeout(() => failed("NoFrame"), 8500);
      video.onloadeddata = ready;
      video.srcObject = result;
      await video.play();
      ready();
    } catch (error) {
      if (valid()) failed(stream ? "NoFrame" : error.name || "CameraError");
    }
  };

  snap.onclick = () => {
    if (!video.videoWidth) return;
    const c = canvas.getContext("2d"),
      scale = Math.max(360 / video.videoWidth, 300 / video.videoHeight);
    const w = video.videoWidth * scale,
      h = video.videoHeight * scale;
    c.drawImage(video, (360 - w) / 2, (300 - h) / 2, w, h);
    stop();
    device.hidden = true;
    ding("print");
    canvas.hidden = false;
    snap.hidden = true;
    start.hidden = false;
    start.textContent = "Переснять";
    publish.hidden = false;
    line.textContent =
      "Камера выключена. Положить снимок на общий стол до полуночи?";
  };
  publish.onclick = () => {
    if (!alive || !panel.isConnected || day !== dayKey() || me.room !== room ||
        !layout(room).objects.some(o => o.id === 106) || canvas.hidden) return;
    const point = freeSpot(ensure(layout(room)), room);
    const photo = {
      id: crypto.randomUUID(),
      room,
      scope: scope(),
      ...point,
      pixels: canvas.getContext("2d").getImageData(0, 0, 360, 300),
    };
    stamps.set(photo.id, photo);
    emit("photo", { photo });
    close();
    drawPhotos();
  };
}
function freeSpot(d, room = me.room) {
  const occupied = [
    ...d.objects,
    ...[...stamps.values()].filter((p) => p.room === room),
  ];
  const cells = [72, 34, 93, 13].flatMap((y) =>
    [50, 28, 72, 8, 90, 39, 61, 18, 81].map((x) => ({ x, y })),
  );
  return (
    cells.find((c) =>
      occupied.every(
        (o) => Math.abs(c.x - o.x) > 8 || Math.abs(c.y - o.y) > 18,
      ),
    ) || cells[occupied.length % cells.length]
  );
}
function fillPrint(canvas, p) {
  canvas.width = 360;
  canvas.height = 300;
  canvas.getContext("2d").putImageData(p.pixels, 0, 0);
}
function drawPhotos() {
  document.querySelectorAll(".instantPrint").forEach((el) => el.remove());
  const mat = document.querySelector(".playmat");
  if (!mat) return;
  for (const photo of stamps.values()) {
    if (photo.room !== me.room || photo.scope !== scope()) continue;
    const el = document.createElement("button");
    el.className = "instantPrint";
    el.dataset.printId = photo.id;
    el.ariaLabel = "Рассмотреть снимок";
    el.innerHTML = "<canvas></canvas>";
    fillPrint(el.firstChild, photo);
    const place = (x, y) => {
      el.style.left = x + "%";
      el.style.top = y + "%";
    };
    place(photo.x, photo.y);
    mat.append(el);
    let g, suppressClick = false;
    el.onpointerdown = (e) => {
      if (e.button || g) return;
      suppressClick = false;
      e.stopPropagation();
      el.setPointerCapture(e.pointerId);
      g = { id: e.pointerId, x: e.clientX, y: e.clientY };
    };
    el.onpointermove = (e) => {
      if (!g || g.id !== e.pointerId) return;
      if (!(e.buttons & 1)) return cancelDrag(e);
      if (Math.hypot(g.x - e.clientX, g.y - e.clientY) < 4 && !g.moved)
        return;
      g.moved = true;
      const r = mat.getBoundingClientRect(),
        clamp = (v) => Math.max(0, Math.min(100, v));
      g.nx = clamp((100 * (e.clientX - r.left)) / r.width);
      g.ny = clamp((100 * (e.clientY - r.top)) / r.height);
      place(g.nx, g.ny);
      if(typeof previewMotion==="function")previewMotion(photo.id,e);
      const chest = document.querySelector(".chest"),
        b = chest.getBoundingClientRect();
      g.drop =
        e.clientX >= b.left &&
        e.clientX <= b.right &&
        e.clientY >= b.top &&
        e.clientY <= b.bottom;
      chest.classList.toggle("target", g.drop);
    };
    function remove() {
      stamps.delete(photo.id);
      emit("trash", { id: photo.id });
      el.remove();
    }
    function finishDrag(e) {
      if (!g || e.pointerId !== g.id) return;
      const drag = g;
      g = null;
      suppressClick = !!drag.moved;
      document.querySelector(".chest")?.classList.remove("target");
      return drag;
    }
    function cancelDrag(e) {
      if (finishDrag(e)) place(photo.x, photo.y);
    }
    el.onpointercancel = el.onlostpointercapture = cancelDrag;
    el.onpointerup = (e) => {
      const drag = finishDrag(e);
      if (drag?.drop) remove();
      else if (drag?.moved) {
        photo.x = drag.nx;
        photo.y = drag.ny;
        emit("movePhoto", { id: photo.id, x: drag.nx, y: drag.ny });
      }
    };
    el.onclick = (e) => {
      if (suppressClick && e.detail) return;
      show(
        "Снимок из избы",
        '<section id="printDialog"><div class="photoPaper"><canvas></canvas><b>До полуночи</b></div><div class="actions"><button id="trashPrint">Убрать со стола</button></div></section>',
      );
      fillPrint(document.querySelector("#printDialog canvas"), photo);
      $("trashPrint").onclick = () => {
        remove();
        close();
      };
    };
  }
}
function paintDonut(el, eaten) {
  const part = (x, y) => (y < 8 ? (x >= 9 ? 0 : 3) : x >= 9 ? 1 : 2);
  const pixels = el.querySelectorAll("svg rect");
  for (const pixel of pixels) {
    const x = +pixel.getAttribute("x"),
      y = +pixel.getAttribute("y");
    if (part(x, y) < eaten) pixel.remove();
    else if (
      eaten &&
      [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ].some(([dx, dy]) => part(x + dx, y + dy) < eaten)
    ) {
      pixel.setAttribute("fill", (x + y) % 3 === 0 ? "#ba6336" : "#ffe39b");
    }
  }
  el.dataset.bites = eaten;
  el.ariaLabel = "Откусить пончик. Осталось " + (4 - eaten) + " из 4";
}
function eatDonut(room, remote = false) {
  const d = layout(room);
  const index = d.objects?.findIndex((o) => o.id === 104) ?? -1;
  if (index < 0) return;
  const donut = d.objects[index];
  const eaten = (donut.bites || 0) + 1;
  const el = room === me.room && document.querySelector('[data-prop="104"]');
  if (el) {
    const rect = el.querySelector("svg").getBoundingClientRect();
    const [x, y] = [
      [0.62, 0.27],
      [0.62, 0.69],
      [0.27, 0.69],
      [0.27, 0.27],
    ][eaten - 1];
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    for (let i = 0; i < (eaten === 4 ? 12 : 5); i++) {
      const crumb = document.createElement("i");
      Object.assign(crumb.style, {
        position: "fixed",
        pointerEvents: "none",
        zIndex: 25,
        width: "4px",
        height: "4px",
        background: ["#ff97ba", "#ffe498", "#a05337"][i % 3],
        left: rect.left + rect.width * x + "px",
        top: rect.top + rect.height * y + "px",
      });
      document.body.append(crumb);
      const dx = Math.round(Math.random() * 36 - 18);
      const dy = Math.round(10 + Math.random() * 12);
      crumb
        .animate(
          still
            ? [{ opacity: 1 }, { opacity: 0 }]
            : [
                { transform: "translate(0,0)" },
                { transform: "translate(" + dx + "px,-9px)", offset: 0.2 },
                {
                  transform: "translate(" + dx + "px," + dy + "px)",
                  offset: 0.55,
                },
                {
                  transform: "translate(" + dx + "px," + dy + "px)",
                  opacity: 0,
                },
              ],
          { duration: eaten === 4 ? 1050 : 470 },
        )
        .finished.then(() => crumb.remove());
    }
    if (!still)
      el.querySelector("svg").animate(
        [{ scale: 1 }, { scale: 0.81 }, { scale: 1 }],
        { duration: 160 },
      );
    ding("bite");
  }
  if (eaten === 4) {
    if (!(d.spent ??= []).includes(104)) d.spent.push(104);
    d.objects.splice(index, 1);
    if (d.slots) d.slots = d.slots.map((id) => (id === 104 ? null : id));
    if (room === me.room) renderDecor();
  } else {
    donut.bites = eaten;
    if (el) paintDonut(el, eaten);
  }
  if (!remote) {
    saveRooms();
    emit("bite");
  }
}
function decorateProps() {
  const here = layout(me.room);
  const missing = id => !here.objects.some(o => o.id === id);
  // A scene update may come from another player while a dialog is open.
  if ($("popup").open && (
    ($("reminderForm") && (lastHouse !== me.room || missing(109))) ||
    ($("openLens") && (lastHouse !== me.room || missing(106))) ||
    ($("deckPanel") && (lastHouse !== me.room || here.deckState === "stored")) ||
    ($("board") && (lastHouse !== me.room || missing(110)))
  )) {
    if ($("openLens")) stopCamera?.();
    close();
  }
  paintCrater();
  if (lastHouse !== me.room) {
    lastHouse = me.room;
    if (window.bipMap && $("town")?.hidden) {
      ding("knock");
      emit("knock");
    }
  }
  const d = layout(me.room);
  for (const el of document.querySelectorAll(".placed")) {
    const id = d.objects[+el.dataset.object]?.id;
    el.dataset.prop = id;
    if(id===111)el.classList.add("eveningLamp");
    if(id===112){el.onclick=openPrinter;continue}
    if(d.objects[+el.dataset.object]?.pinnedPrint)el.classList.add("pinnedPrint");
    const title = library[id - 8]?.title?.trim();
    el.querySelector(".toyPlaque")?.remove();
    if (title && !["Мой предмет","My item"].includes(title)) {
      const plaque=document.createElement("span");
      plaque.className="toyPlaque";plaque.textContent=title;
      const owner=window.toyOwner?.(id-8);
      if(owner){const line=document.createElement("small");line.textContent=owner;plaque.append(line)}
      el.append(plaque);
    }
    const obj=d.objects[+el.dataset.object];
    dressToy(el,obj);
    if(id===100 || id===goldId || (isParcel(id)&&parcelKind(id)===1)){
      const right=obj.duckRight ?? false;
      el.dataset.facing=right?"right":"left";
      const sprite=el.querySelector("svg");
      if(sprite)sprite.style.scale=right?"-1 1":"1";
    }
    if (id === 100)
      el.onclick = () => {
        duck();
        emit("duck");
      };
    if (id === 104) {
      paintDonut(el, d.objects[+el.dataset.object].bites || 0);
      el.onclick = () => eatDonut(me.room);
    }
    if(id===101 && rooms.length>1){if(d.objects[+el.dataset.object].arrives>Date.now()) el.style.visibility="hidden";
      el.onclick=()=>launchParcel(el,id);continue}
    if(isParcel(id)){el.onclick=()=>launchParcel(el,id);continue}
    if(isParty(id)){armGame(el,id);continue}
    if (id === goldId) {
      el.ariaLabel = royalDuck[1];
      el.onclick = () => royalCall(me.room, true);
    } else if (isDaily(id)) {
      el.ariaLabel = dailyToy(id)[1];
      restoreToy(el, d.objects[+el.dataset.object]);
      el.onclick = () => {
        if (dailyType(id) === 5) return launch(id, me.room, true);
        const result = Math.floor(
          Math.random() * (dailyType(id) === 3 ? 125 : 60),
        );
        dailyAction(id, result);
        if ([0, 3].includes(dailyType(id))) saveRooms();
        emit("daily", { id, result });
      };
    }
    if (id === 106) el.onclick = camera;
    if (id === 109) el.onclick = reminder;
  }
  markAlarm();
  drawPhotos();
}
function edge(e, g) {
  const r = document.querySelector(".tableTrack").getBoundingClientRect();
  const x = e.clientX;
  if (g.pin || g.drop || g.slot!=null || rooms.length < 2 || g.el.matches(".boardProp,.partyPiece.inGame")) return 0;
  return x <= r.left + 26 ? -1 : x >= r.right - 26 ? 1 : 0;
}
function edgePreview(e, g) {
  const direction = edge(e, g);
  if (!direction) {
    edgeHint?.remove();
    return;
  }
  edgeHint ??= document.createElement("div");
  edgeHint.id = "carryDoor";
  const label = rooms[(me.room + direction + rooms.length) % rooms.length];
  edgeHint.textContent = direction < 0 ? "◀  " + label : label + "  ▶";
  edgeHint.className = direction < 0 ? "left" : "right";
  if (!edgeHint.isConnected) document.body.append(edgeHint);
}
function carry(e, g) {
  const dir = edge(e, g);
  edgeHint?.remove();
  if (!dir) return false;
  window.racks?.clear();
  const from = me.room,
    to = (me.room + dir + rooms.length) % rooms.length;
  const id = g.tape ? 6 : layout(from).objects[g.idx]?.id;
  if (id == null) return false;
  const destination = ensure(layout(to));
  const occupied = id === 6
    ? destination.deckState !== "stored" &&
      (destination.tapeX != null || destination.slots?.includes(6) || destination.deckState === "idle")
    : destination.objects.some(o => o.id === id);
  if (occupied) {
    renderDecor();
    notice("В соседней избе уже есть такой предмет");
    return true;
  }
  const pos = { x: dir > 0 ? 14 : 84, y: g.ny ?? 60 };
  moveAcross(from, to, id, pos);
  emit("carry", { from, to, id, pos });
  saveRooms();
  run("room:" + to);
  return true;
}
function moveAcross(from, to, id, pos) {
  if (isDaily(id)) giveToy(id, to);
  const src = ensure(layout(from)),
    dest = ensure(layout(to));
  for (const d of [src, dest])
    if (d.slots) d.slots = d.slots.map((v) => (v === id ? null : v));
  if (id === 6) {
    if (hostRoom === from) {
      hostRoom = -1;
      liveSource = "";
    }
    src.deckState = "stored";
    delete src.tapeX;
    delete src.tapeY;
    if (playing === from) stopTrack();
    if (dest.deckState !== "stored" && to === 1 && !dest.deckState) stopTrack();
    Object.assign(dest, { deckState: "idle", tapeX: pos.x, tapeY: pos.y });
  } else {
    const moved = src.objects.find((o) => o.id === id);
    src.objects = src.objects.filter((o) => o.id !== id);
    dest.objects = dest.objects.filter((o) => o.id !== id);
    dest.objects.push({ ...moved, ...placed(id, pos.x, pos.y) });
    if (id === 109) {
      const a = alarms.get(roomKey(from));
      alarms.delete(roomKey(from));
      if (a) alarms.set(roomKey(to), a);
    }
  }
}
if (roomBus)
  roomBus.onmessage = ({ data: m }) => {
    if (m.scope !== scope() || m.day !== dayKey()) return;
    clearDay();
    if (m.kind === "flight" && isDaily(m.id) && dailyType(m.id) === 5) {
      launch(m.id, m.room, false);
      return;
    }
    if(m.kind==="parcel")return deliverParcel(m);
    if(m.kind==="trick")return playTrick(m.room,m.id,m.on);
    if (m.kind === "royal") {
      royalCall(m.room);
      return;
    }
    if (m.kind === "toyPosition") {
      updateToy(m);
      return;
    }
    if (m.kind === "bite") {
      eatDonut(m.room, true);
      return;
    }
    if (m.kind === "carry") {
      moveAcross(m.from, m.to, m.id, m.pos);
      if ([m.from, m.to].includes(me.room)) renderDecor();
      return;
    }
    if (m.kind === "alarm") {
      if (m.a) alarms.set(roomKey(m.room), m.a);
      else alarms.delete(roomKey(m.room));
      markAlarm();
      return;
    }
    if (m.kind === "trash") {
      stamps.delete(m.id);
      drawPhotos();
      return;
    }
    if (m.kind === "movePhoto" && stamps.has(m.id)) {
      Object.assign(stamps.get(m.id), { x: m.x, y: m.y });
      drawPhotos();
      return;
    }
    if (m.room !== me.room || !$("town")?.hidden) return;
    if (m.kind === "knock") {
      const a = alarms.get(roomKey(me.room));
      if (a) emit("alarm", { a });
      for (const photo of stamps.values())
        if (photo.scope === scope() && photo.room === me.room)
          emit("photo", { photo });
    }
    if (m.kind === "daily" && isDaily(m.id)) dailyAction(m.id, m.result);
    if (m.kind === "duck") duck();
    if (m.kind === "knock") ding("knock");
    if (m.kind === "photo" && !stamps.has(m.photo.id)) {
      stamps.set(m.photo.id, m.photo);
      drawPhotos();
    }
  };
window.addEventListener("pointercancel", () => edgeHint?.remove());
window.addEventListener("pagehide", () => {
  stamps.clear();
  alarms.clear();
  stopCamera?.();
  document.querySelectorAll(".instantPrint").forEach((el) => el.remove());
});
window.demoProps = () => {
  if (!extrasDemo) return;
  const d = ensure(layout(me.room));
  for (const [id, x, y] of [
    [106, 32, 55],
    [109, 53, 60],
    [100, 71, 55],
    [104, 85, 55],
  ]) {
    d.objects = d.objects.filter((o) => o.id !== id);
    if (d.spent?.includes(id)) continue;
    d.objects.push(placed(id, x, y));
    window.racks?.put(id, null);
  }
  renderDecor();
  if (new URLSearchParams(location.search).has("camera"))
    setTimeout(camera, 250);
};
