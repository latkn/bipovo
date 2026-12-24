// The seat remains the accessible hit target. Its SVG matrix includes desk
// scrolling, zoom and the original recoil animations.
globalThis.createCabinActors = (app, studio, redraw, listen, state) => {
  const cast = new PIXI.Container(),
    effects = new PIXI.Container();
  cast.zIndex = 0;
  effects.zIndex = 15000;
  app.stage.addChild(cast, effects);
  const seats = new Map(),
    icons = new Map();
  let used = 0,
    disposed = false,
    impact,
    origin,
    sx,
    sy;
  function space() {
    origin = studio.getBoundingClientRect();
    sx = studio.clientWidth / origin.width;
    sy = studio.clientHeight / origin.height;
  }
  function position(sprite, m, x, y, w, h, angle = 0) {
    sprite.position.set(
      (m.e + m.a * x + m.c * y - origin.left) * sx,
      (m.f + m.b * x + m.d * y - origin.top) * sy,
    );
    sprite.rotation = Math.atan2(m.b, m.a) + angle;
    sprite.width = w * Math.hypot(m.a, m.b) * sx;
    sprite.height = h * Math.hypot(m.c, m.d) * sy;
  }
  function texture(image) {
    const t = PIXI.Texture.from(image);
    t.source.scaleMode = "nearest";
    return t;
  }
  function remove(el) {
    const actor = seats.get(el);
    seats.delete(el);
    el.classList.remove("pixi-actor");
    for (const meter of actor?.meters || []) meter.destroy();
    actor?.sprite?.destroy({ texture: true, textureSource: true });
  }
  async function prepare(el) {
    const actor = {};
    seats.set(el, actor);
    const copy = el.cloneNode(true);
    copy.setAttribute("xmlns", "http://www.w3.org/2000/svg");
    copy.setAttribute("width", "248");
    copy.setAttribute("height", "196");
    const face = copy.querySelector('g[stroke="#acffda"]');
    if (face) face.style.display = "";
    copy.querySelector("[data-voice-id]")?.remove();
    const img = new Image();
    img.src =
      "data:image/svg+xml;charset=utf-8," + encodeURIComponent(copy.outerHTML);
    try {
      await img.decode();
    } catch {
      return;
    }
    if (disposed || seats.get(el) !== actor || !el.isConnected) return;
    const canvas = document.createElement("canvas");
    canvas.width = 264;
    canvas.height = 212;
    const ctx = canvas.getContext("2d");
    ctx.filter = getComputedStyle(el).filter;
    ctx.drawImage(img, 8, 8);
    const sprite = (actor.sprite = new PIXI.Sprite(texture(canvas)));
    sprite.anchor.set(0.5);
    sprite.visible = false;
    cast.addChild(sprite);
    actor.meters = Array.from(
      el.querySelectorAll("[data-voice-id] .bar"),
      () => {
        const meter = new PIXI.Sprite(PIXI.Texture.WHITE);
        meter.anchor.set(0.5);
        meter.tint = 0xacffda;
        meter.visible = false;
        cast.addChild(meter);
        return meter;
      },
    );
    redraw();
  }
  function update() {
    space();
    const current = new Set(studio.querySelectorAll("#desks svg.machine"));
    for (const el of seats.keys()) if (!current.has(el)) remove(el);
    for (const el of current) {
      // Animated SVG accessories keep their original renderer.
      if (el.querySelector(".teaSteam,.melonHelmet,.jackpotChain,.playCrown,.solePrint")) {
        if (seats.has(el)) remove(el);
        continue;
      }
      if (!seats.has(el)) void prepare(el);
      const sprite = seats.get(el)?.sprite;
      if (!sprite) continue;
      const m = el.getScreenCTM();
      sprite.visible = !!m && !!el.getClientRects().length;
      el.classList.toggle("pixi-actor", sprite.visible);
      const bars = el.querySelectorAll("[data-voice-id] .bar");
      seats.get(el).meters.forEach((meter, i) => {
        const bar = bars[i];
        meter.visible =
          sprite.visible && !!bar && !bar.closest('g[style*="display: none"]');
        if (!meter.visible) return;
        const b = bar.getBBox();
        position(meter, m, b.x, b.y + b.height / 2, 4, Math.max(1, b.height));
      });
      if (!sprite.visible) continue;
      position(sprite, m, 62, 49, 132, 106);
      sprite.alpha = Number(getComputedStyle(el.closest(".seat")).opacity);
      if (
        [el, el.closest(".seat")].some((node) =>
          node.getAnimations().some((a) => a.playState === "running"),
        )
      )
        redraw();
    }
  }
  function next(t) {
    let s = effects.children[used++];
    if (!s) {
      s = new PIXI.Sprite(t);
      s.anchor.set(0.5);
      effects.addChild(s);
    }
    s.texture = t;
    s.visible = true;
    s.tint = 0xffffff;
    return s;
  }
  const api = {
    begin() {
      if (
        disposed ||
        state.inTown ||
        state.paused ||
        !studio.clientWidth ||
        studio.classList.contains("pixi-lost")
      )
        return;
      effects.visible = true;
      used = 0;
      update();
      return api;
    },
    pixel(m, x, y, w, h, color) {
      const s = next(PIXI.Texture.WHITE);
      s.tint = color;
      position(s, m, x + w / 2, y + h / 2, w, h);
    },
    icon(m, img, x, y, size, angle, stretch) {
      if (!icons.has(img)) icons.set(img, texture(img));
      position(
        next(icons.get(img)),
        m,
        x,
        y,
        size * stretch,
        size / stretch,
        angle,
      );
    },
    crown(m,img) {
      if (!icons.has(img)) icons.set(img,texture(img));
      const sprite=next(icons.get(img));
      position(sprite,m,0,-18,72,48);
    },
    present(layer, live) {
      for (let i = used; i < effects.children.length; i++)
        effects.children[i].visible = false;
      // Only complex splashes and clipped masks need a dynamic full-screen texture.
      if (live) {
        if (!impact) {
          impact = new PIXI.Sprite(texture(layer));
          impact.zIndex = 15001;
          app.stage.addChild(impact);
        }
        impact.visible = true;
        impact.texture.source.resize(layer.width, layer.height);
        impact.texture.source.update();
        impact.position.set(-origin.left * sx, -origin.top * sy);
        impact.scale.set(sx, sy);
      } else if (impact) {
        impact.destroy({ texture: true, textureSource: true });
        impact = null;
      }
      layer.style.visibility = "hidden";
      app.render();
    },
  };
  window.cabinActors = api;
  function pause() {
    effects.visible = false;
    if (impact) impact.visible = false;
  }
  listen(document, "visibilitychange", () => {
    if (document.hidden) pause();
  });
  const changes = new MutationObserver((records) => {
    if (records.some((r) => r.type === "childList" || r.target.matches(".bar")))
      redraw();
  });
  changes.observe(studio, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ["d"],
  });
  listen(studio, "scroll", redraw, true);
  listen(studio, "transitionrun", redraw);
  listen(studio, "transitionend", redraw);
  return {
    update,
    pause,
    dispose() {
      disposed = true;
      if (window.cabinActors === api) delete window.cabinActors;
      changes.disconnect();
      for (const el of seats.keys()) remove(el);
      impact?.destroy({ texture: true, textureSource: true });
      for (const t of icons.values()) t.destroy(true);
    },
  };
};
