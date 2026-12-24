globalThis.createEvening = (app, studio, redraw, listen, state) => {
  let room,
    on = true,
    timer,
    cup,
    width,
    height,
    active = false;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const layer = new PIXI.Container();
  layer.zIndex = -2;
  app.stage.addChild(layer);
  const rect = (parent, color) => {
    const s = new PIXI.Sprite(PIXI.Texture.WHITE);
    s.tint = color;
    parent.addChild(s);
    return s;
  };
  const rain = Array.from({ length: 90 }, () => rect(layer, 0xc3ebff));
  const mist = new PIXI.Container();
  mist.zIndex = 11000;
  app.stage.addChild(mist);
  const steam = Array.from({ length: 28 }, () => rect(mist, 0xfff3d9));
  // Bake illumination once per switch. Only particles need periodic updates.
  const c = document.createElement("canvas");
  c.width = 480;
  c.height = 240;
  const ctx = c.getContext("2d");
  const light = new PIXI.Sprite(PIXI.Texture.from(c));
  layer.addChild(light);
  // Build once in the wire's SVG coordinates. Each bulb casts short stepped
  // bands in its own colour, with more light below the socket.
  const timber = studio.querySelector(".timber");
  const wire = timber?.querySelector("#lights");
  const glow = new PIXI.Graphics();
  layer.addChild(glow);
  for (const bulb of wire?.querySelectorAll(".bulbGlass") ?? []) {
    const bx = bulb.x.baseVal.value + 2.5;
    const by = bulb.y.baseVal.value + 2;
    const color = bulb.getAttribute("fill");
    // Hard-edged reflections, not concentric halos.
    const left = bx - 2.5;
    glow.rect(left, by + 2, 5, 2).rect(left - 1, by + 4, 7, 2)
      .rect(left - 2, by + 6, 9, 1).fill({color, alpha:.16});
    glow.rect(left + 1, by + 2, 3, 2).rect(left + 2, by + 4, 1, 1)
      .fill({color, alpha:.34});
    glow.rect(left, by - 2, 5, 1).rect(left, by - 1, 1, 2)
      .fill({color:0xfffbd5,alpha:.6});
    const index = Math.floor(bx/16);
    if (index % 3 !== 1) {
      const px = left + (index % 3 ? -4 : 8), py = by + (index % 3 ? 4 : -1);
      glow.rect(px-1,py,3,1).rect(px,py-1,1,1).rect(px,py+1,1,1)
        .fill({color,alpha:.8});
      glow.rect(px,py,1,1).fill(0xfff9d1);
    }
  }
  listen(studio, "click", event => {
    if (event.target.closest(".garlandSwitch")) redraw();
  });
  let x = 0,
    y = 0,
    foot = 0,
    stored = true,
    weatherActive = false;
  function paint() {
    ctx.clearRect(0, 0, 480, 240);
    if (on && !stored && state.effects) {
      // Warm spill is confined to the shade and a small pool on the tabletop.
      const lx = x * 480,
        ly = y * 240;
      const base = foot;
      const radius = base < 155 ? 23 : 40;
      for (let n = 4; n > 0; n--) {
        ctx.fillStyle = ["#ffdb6820", "#ffce5032", "#ffe59140", "#fff09c52"][
          4 - n
        ];
        for (let row = -n * 3; row <= n * 3; row += 2) {
          const half = Math.floor(
            ((radius * n) / 4) * Math.sqrt(1 - (row / (n * 3)) ** 2),
          );
          ctx.fillRect(
            Math.round(lx) - half,
            Math.round(base) + row,
            2 * half,
            2,
          );
        }
      }
    }
    light.texture.source.update();
  }
  paint();
  listen(studio, "lamp-change", () => redraw());
  listen(window, "bipovo-visuals", () => {
    stop();
    paint();
    redraw();
  });
  const casts = new PIXI.Container();
  layer.addChild(casts);
  const settling = new Map();
  let lifted,
    winter = false;
  function animate() {
    const now = performance.now();
    for (const [id, motion] of settling) {
      const elapsed = (now - motion.start) / 1000;
      const tilt =
        elapsed > 1 || reduced.matches
          ? 0
          : Math.sin(elapsed * 16) * Math.exp(-4 * elapsed) * 0.22;
      if (motion.sprite && !motion.sprite.destroyed)
        motion.sprite.rotation = tilt;
      if (elapsed > 1 || reduced.matches) settling.delete(id);
    }
    const t = performance.now() / 1000;
    rain.forEach((s, i) => {
      const slow = winter || i % 6 === 0;
      const y = (i * 0.618 + t * (slow ? 0.063 : 0.52 + (i % 4) * 0.11)) % 1;
      s.position.set(
        Math.round(
          width * (0.145 + 0.71 * ((i * 0.382) % 1)) -
            y * 7 +
            (winter ? Math.sin(t * 0.8 + i) * 5 : 0),
        ),
        Math.round(height * (0.05 + y * 0.52)),
      );
      s.width = slow ? 2 : 1;
      s.height = winter ? 2 : slow ? 4 : 5 + (i % 6);
      s.alpha = (0.2 + 0.13 * (i % 3)) * Math.sin(Math.PI * y);
      s.rotation = slow ? 0 : 0.14;
    });
    if (!cup) return;
    steam.forEach((s, i) => {
      const phase = (i / 14 + t * 0.45) % 1;
      const x =
        cup.x -
        3 +
        (i < 14 ? -5 : 5) +
        Math.sin(phase * 7 + t * 2 + (i % 2) * 0.25) * (2 + phase * 4);
      s.position.set(
        Math.round(x),
        Math.round(cup.y - cup.height * 0.24 - phase * 44),
      );
      s.width = 2 + Math.floor(phase * 3);
      s.height = 3;
      s.alpha = 0.56 * (1 - phase);
    });
  }
  function stop() {
    clearTimeout(timer);
    timer = 0;
  }
  function tick() {
    timer = 0;
    if (
      document.hidden ||
      state.inTown ||
      state.paused ||
      !active ||
      reduced.matches ||
      !studio.clientWidth
    )
      return;
    animate();
    app.render();
    schedule();
  }
  function schedule() {
    if (
      !timer &&
      !document.hidden &&
      !state.inTown &&
      !state.paused &&
      document.hasFocus() &&
      active &&
      state.effects &&
      (weatherActive || cup || settling.size) &&
      !reduced.matches
    )
      timer = setTimeout(
        tick,
        settling.size
          ? 33
          : document.documentElement.classList.contains("web-sleep")
            ? 125
            : 83,
      );
  }
  listen(window, "blur", stop);
  listen(window, "focus", redraw);
  listen(document, "visibilitychange", stop);
  listen(reduced, "change", redraw);
  const view = studio.querySelector(".view");

  return {
    dispose() {
      stop();

      light.destroy({ texture: true, textureSource: true });
    },
    pause: stop,
    beforeBuild() {
      stop();
      cup = null;
      mist.visible = false;
      for (const cast of casts.removeChildren()) cast.destroy();
    },
    update(group, bounds) {
      const current = typeof keys === "undefined" ? me.room : keys[me.room];
      if (current !== room) {
        room = current;
        lifted = undefined;
        settling.clear();
        on = true;
        stored = true;
        paint();
      }
      active = studio.classList.contains("evening");
      const sky = view.querySelector(".vistaLife")?.dataset.sky;
      winter = sky === "2";
      weatherActive = state.effects && state.weather && sky != null;
      for (const drop of rain) drop.visible = weatherActive;
      layer.visible = active;
      mist.visible = false;
      if (!active) {
        stop();
        return;
      }
      light.width = width = bounds.width;
      light.height = height = bounds.height;
      glow.visible = !!wire && state.effects && !wire.classList.contains("unlit");
      if (glow.visible) {
        const box = timber.getBoundingClientRect();
        const origin = studio.getBoundingClientRect();
        const sx = width / origin.width, sy = height / origin.height;
        glow.position.set((box.left-origin.left)*sx, (box.top-origin.top)*sy);
        glow.scale.set(box.width*sx/320, box.height*sy/92);
      }
      cup = null;
      const lamp = group.find((o) => o.node.dataset.prop === "111");
      const lit = lamp?.node.dataset.lamp !== "false";
      const changed = on !== lit;
      on = lit;
      const hidden = !lamp?.sprite.visible;
      const nx = hidden ? 0 : lamp.sprite.x / width,
        ny = hidden ? 0 : lamp.sprite.y / height;
      const base = hidden ? 0 : Math.round((lamp.shadow.y / height) * 240);
      if (changed || hidden !== stored || x !== nx || y !== ny || foot !== base) {
        foot = base;
        stored = hidden;
        x = nx;
        y = ny;
        paint();
      }
      if (lamp) {
        lamp.sprite.tint = on ? 0xffffff : 0x9588a6;
      }
      let count = 0;
      const next = group.find((o) => o.node.matches(".movingProp"))?.node
        .dataset.prop;
      if (lifted && next !== lifted && ["100", "108"].includes(lifted))
        settling.set(lifted, { start: performance.now() });
      lifted = next;
      for (const { sprite, shadow, node } of group) {
        const held = node.classList.contains("movingProp");
        const motion = settling.get(node.dataset.prop);
        if (motion) motion.sprite = sprite;
        const delta = sprite.x / width - x;
        const power =
          on && !stored && state.effects
            ? Math.max(0, 1 - Math.abs(delta) * 1.85)
            : 0;
        const side = Math.max(-1, Math.min(1, delta * 8));
        if (held) {
          sprite.y -= 9;
          sprite.scale.set(sprite.scale.x * 1.07, sprite.scale.y * 1.07);
        }
        if (
          node.dataset.prop === "107" &&
          node.querySelector(".toyFx.steam") &&
          sprite.visible &&
          !node.classList.contains("onRack")
        )
          cup = sprite;
        if (!shadow.visible) continue;
        if (
          power > 0 &&
          node.dataset.prop !== "111" &&
          !node.classList.contains("onRack")
        ) {
          const cast =
            casts.children[count++] || casts.addChild(new PIXI.Sprite());
          cast.texture = sprite.texture;
          cast.tint = 0x321835;
          cast.anchor.set(0.5, 0.94);
          cast.position.set(
            sprite.x + side * (held ? 14 : 0),
            shadow.y + (held ? 5 : 0),
          );
          cast.width = sprite.width;
          cast.height = sprite.height * 0.56;
          cast.skew.x = -side * 0.93;
          cast.alpha = power * (held ? 0.17 : 0.32);
        }
        if (held || !node.classList.contains("onRack"))
          shadow.x += side * power * (held ? 17 : 9);
        shadow.y += held ? 5 : 1;
        shadow.scale.x *= 1 + power * 0.65;
        shadow.alpha = held ? 0.16 : 0.3 + power * 0.16;
      }
      while (casts.children.length > count)
        casts.removeChildAt(count).destroy();
      mist.visible = state.effects && !!cup;
      animate();
      schedule();
    },
  };
};
