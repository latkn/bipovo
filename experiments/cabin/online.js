window.connectTable = (app, PIXI, textures) => {
  const canvas = app.canvas,
    title = document.querySelector("strong"),
    status = document.querySelector("header span");
  document.querySelector("footer").innerHTML =
    '<button data-op="4">Только мяч</button><button data-op="5">Башня</button><button data-op="6">Луна</button><span id="rate" style="margin-left:auto"></span>';
  const rate = document.querySelector("#rate");
  const sprites = new Map();
  const glove = new PIXI.Graphics().circle(0, 0, 42).stroke({ width: 3, color: 0xfff0c4 });
  app.stage.addChild(glove);
  glove.visible = false;
  let slot = 0,
    bytes = 0,
    frame = 0,
    held = null,
    pending,
    ws,
    previous = performance.now();
  function draw(t) {
    frame = 0;
    let moving = false;
    for (const s of sprites.values()) {
      const a = Math.min(1, (t - s.time) / 33);
      const f = Math.max(0, a);
      s.position.set(s.x0 + (s.tx - s.x0) * f, s.y0 + (s.ty - s.y0) * f);
      s.rotation = s.r0 + s.dr * f;
      moving ||= a < 1;
    }
    const ball = sprites.get(0);
    if (glove.visible && ball && !ball.owner && Math.hypot(glove.x - ball.x, glove.y - ball.y) < 58) {
      glove.visible = false;
      held = 0;
      send(1, 0, glove.x, glove.y);
    }
    app.render();
    if (moving) frame = requestAnimationFrame(draw);
  }
  function send(op, id = 0, x = 0, y = 0) {
    if (ws.readyState !== 1 || !slot) return;
    const m = new DataView(new ArrayBuffer(6));
    m.setUint8(0, op);
    m.setUint8(1, id);
    m.setUint16(2, Math.max(0, x), true);
    m.setUint16(4, Math.max(0, y), true);
    ws.send(m.buffer);
    bytes += 6;
  }
  function flush() {
    if (pending) {
      send(2, ...pending);
      pending = null;
    }
  }
  function release() {
    if (glove.visible) {
      glove.visible = false;
      app.render();
    }
    if (held !== null) {
      flush();
      send(3);
      held = null;
    }
  }
  function connect() {
    ws = new WebSocket("ws://" + location.host + "/game");
    ws.binaryType = "arraybuffer";
    ws.onclose = (e) => {
      slot = 0;
      held = pending = null;
      glove.visible = false;
      title.textContent = "Бипово";
      status.textContent = e.code === 4001 ? "В избе уже двое" : "Подключение…";
      if (e.code !== 4001) setTimeout(connect, 1200);
    };
    ws.onmessage = (e) => {
      const m = new DataView(e.data);
      bytes += m.byteLength;
      slot = m.getUint8(0);
      const count = m.getUint8(2);
      title.textContent = "Игрок " + slot + " · " + m.getUint8(1) + "/2";
      document.title = "Бипово · Игрок " + slot;
      document.querySelector('[data-op="6"]').textContent = m.getUint8(3) ? "Земля" : "Луна";
      for (const [id, s] of sprites)
        if (id >= count) {
          s.destroy();
          sprites.delete(id);
        }
      for (let i = 4; i < m.byteLength; i += 8) {
        const id = m.getUint8(i),
          owner = m.getUint8(i + 1),
          x = m.getInt16(i + 2, true) / 8,
          y = m.getInt16(i + 4, true) / 8,
          r = m.getInt16(i + 6, true) / 1000;
        let s = sprites.get(id);
        if (!s) {
          s = new PIXI.Sprite(textures[id ? 9 + (id % 3) : 8]);
          s.anchor.set(0.5);
          s.width = s.height = id ? 36 : 42;
          app.stage.addChild(s);
          sprites.set(id, s);
          s.position.set(x, y);
        }
        s.owner = owner;
        s.tint = !owner ? 0xffffff : owner === slot ? 0x99ffce : 0xff9fbc;
        Object.assign(s, {
          x0: s.x,
          y0: s.y,
          r0: s.rotation,
          tx: x,
          ty: y,
          dr: Math.atan2(Math.sin(r - s.rotation), Math.cos(r - s.rotation)),
          time: performance.now(),
        });
      }
      const owner = sprites.get(0)?.owner;
      status.textContent =
        owner === slot
          ? "Мяч у тебя · Размахнись и отпусти"
          : owner
            ? "Мяч у второго игрока"
            : "Зажми мяч для броска или удерживай пустое место для ловли";
      if (!frame) frame = requestAnimationFrame(draw);
      canvas.dataset.ready = "true";
    };
  }
  function point(e) {
    const r = canvas.getBoundingClientRect();
    return [((e.clientX - r.left) * 904) / r.width, ((e.clientY - r.top) * 394) / r.height];
  }
  canvas.onpointerdown = (e) => {
    if (!e.isPrimary || e.button !== 0 || held !== null) return;
    const [x, y] = point(e);
    for (const [id, s] of [...sprites].reverse()) {
      if (Math.hypot(s.x - x, s.y - y) > (id ? 26 : 35)) continue;
      canvas.setPointerCapture(e.pointerId);
      held = id;
      send(1, id, x, y);
      return;
    }
    canvas.setPointerCapture(e.pointerId);
    glove.visible = true;
    glove.position.set(x, y);
    if (!frame) frame = requestAnimationFrame(draw);
  };
  canvas.onpointermove = (e) => {
    if (!e.isPrimary) return;
    if (glove.visible) {
      glove.position.set(...point(e));
      if (!frame) frame = requestAnimationFrame(draw);
    }
    if (held !== null) pending = [held, ...point(e)];
  };
  canvas.onlostpointercapture = release;
  window.addEventListener("blur", release);
  document.querySelectorAll("[data-op]").forEach((b) => (b.onclick = () => send(+b.dataset.op)));
  setInterval(flush, 1000 / 30);
  setInterval(() => {
    const now = performance.now();
    rate.textContent = "↕ " + Math.round((bytes * 1000) / (now - previous)) + " Б/с";
    previous = now;
    bytes = 0;
  }, 1000);
  connect();
};
