// The SVG is the shared source of pixel art and room state, including custom signs.
// The map and the cabin take turns using one WebGL renderer.
globalThis.createVillage = (app, studio, state, listen, restore) => {
  const town = document.getElementById("town");
  const land = town?.querySelector(".land");
  if (!land) return;
  const canvas = app.canvas,
    reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const map = new PIXI.Container(),
    sky = new PIXI.Container(),
    island = new PIXI.Container();
  const back = new PIXI.Container(),
    houses = new PIXI.Container(),
    light = new PIXI.Container(),
    front = new PIXI.Container();
  map.addChild(sky, island);
  island.addChild(back, houses, light, front);
  const textures = new Set();
  const doors = [...town.querySelectorAll(".door")];
  const slots = [...land.querySelectorAll("[data-cabin-slot]")];
  const season = Math.floor(((new Date().getMonth() + 1) % 12) / 3);
  const winter = season === 0;
  let frame,
    timer,
    disposed = false,
    mode = "room",
    selected = 0;
  let width,
    height,
    scale,
    ox,
    oy,
    pointer = 0,
    drift = 0,
    ready = false;
  function sprite(parent, t = PIXI.Texture.WHITE) {
    const s = new PIXI.Sprite(t);
    parent.addChild(s);
    return s;
  }
  function pixel(parent, x, y, w, h, tint) {
    const p = sprite(parent);
    p.position.set(x, y);
    p.width = w;
    p.height = h;
    p.tint = tint;
    return p;
  }
  function texture(source) {
    const t = PIXI.Texture.from(source);
    t.source.scaleMode = "nearest";
    textures.add(t);
    return t;
  }
  function release(t) {
    if (textures.delete(t)) t.destroy(true);
  }
  function glowTexture() {
    const c = document.createElement("canvas");
    c.width = c.height = 128;
    const ctx = c.getContext("2d"),
      g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, "#fff");
    g.addColorStop(0.33, "#ffffff66");
    g.addColorStop(1, "#ffffff00");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
    return texture(c);
  }
  const halo = glowTexture();
  function glow(parent, x, y, w, h, color) {
    const s = sprite(parent, halo);
    s.anchor.set(0.5);
    s.position.set(x, y);
    s.width = w;
    s.height = h;
    s.tint = color;
    s.blendMode = "add";
    return s;
  }
  // Bake stationary scenery once. Each house has an independent sprite and roof glyph.
  async function art(node, box) {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", box.join(" "));
    svg.setAttribute("width", box[2] * 3);
    svg.setAttribute("height", box[3] * 3);
    svg.setAttribute("shape-rendering", "crispEdges");
    svg.append(node);
    const img = new Image();
    img.src =
      "data:image/svg+xml;charset=utf-8," +
      encodeURIComponent(new XMLSerializer().serializeToString(svg));
    await img.decode();
    if (!disposed) return texture(img);
  }
  const ground = document.createElementNS(land.namespaceURI, "g");
  for (const node of land.children) {
    if (!node.matches("[data-cabin-slot],.seasonDot"))
      ground.append(node.cloneNode(true));
  }
  const terrain = sprite(back);
  terrain.visible = false;
  // One seamless, prepainted pixel ribbon per colour, scrolling below the stars.
  const ribbons = [0x4abfcf, 0x68e7ac, 0x9374eb].map((color, j) => {
    const strip = document.createElement("canvas");
    strip.width = 256;
    strip.height = 64;
    const c = strip.getContext("2d");
    for (let i = 0; i < 128; i++) {
      const v = (i * Math.PI) / 64 + j * 0.8;
      const bottom = Math.round(
        44 + 10 * Math.sin(v) + 3 * Math.sin(v * 2) + j * 3,
      );
      const h = Math.round(27 + 8 * Math.sin(v) + 3 * Math.cos(i * 13));
      const g = c.createLinearGradient(0, bottom - h, 0, bottom);
      g.addColorStop(0, "#ffffff00");
      g.addColorStop(0.8, "#ffffffaa");
      g.addColorStop(1, "#ffffff00");
      c.fillStyle = g;
      c.globalAlpha = 0.66 + 0.34 * Math.cos(i * 0.5 + j);
      for (const x of [i, i + 128]) c.fillRect(x, bottom - h, 1, h);
    }
    const s = sprite(sky, texture(strip));
    s.tint = color;
    s.blendMode = "add";
    s.alpha = 0.19;
    s.texture.source.scaleMode = "linear";
    return s;
  });
  const moon = glow(sky, 0, 0, 160, 160, 0xffc780);
  moon.alpha = 0.14;
  const crescent = new PIXI.Graphics();
  sky.addChild(crescent);
  // Cut out the moon's shadow so the sky shows through it.
  for (let y = 0; y < 16; y++)
    for (let x = 0; x < 16; x++) {
      if (
        (x - 7.5) ** 2 + (y - 7.5) ** 2 < 57 &&
        (x - 10.5) ** 2 + (y - 4.5) ** 2 > 45
      )
        crescent.rect(x, y, 1, 1).fill(0xffecb1);
    }
  const stars = Array.from({ length: 155 }, (_, i) =>
    pixel(sky, 0, 0, i % 13 ? 2 : 4, 2, [0xd6e8ff, 0xffdfa0, 0xbfb1ff][i % 3]),
  );
  const meteor = Array.from({ length: 13 }, () =>
    pixel(sky, 0, 0, 5, 2, 0xffe6bc),
  );
  const lamps = [126, 274].map((x) => [
    glow(light, x, 89, 44, 50, 0xffb548),
    glow(light, x, 114, 50, 9, 0xffbd63),
  ]);
  const rows = slots.map((node, i) => {
    const group = new PIXI.Container();
    houses.addChild(group);
    const home = sprite(group);
    home.visible = false;
    home.position.set(-45, 34);
    const smoke = Array.from({ length: 6 }, () =>
      pixel(group, 0, 0, 5, 3, 0xcecae1),
    );
    const windows = [-21, 21].map((x) => glow(group, x, 89, 46, 43, 0xff9f3c));
    const porch = glow(group, 0, 109, 66, 15, 0xffb242);
    const bulbs = Array.from({ length: 8 }, (_, n) =>
      glow(group, -34 + n * 10, 78, 9, 8, n % 2 ? 0x62ffd5 : 0xffbb60),
    );
    return { node, home, group, smoke, windows, porch, bulbs, i };
  });
  function refresh(row) {
    const { node, group, home, i } = row;
    group.visible = !doors[i].hidden && node.style.display !== "none";
    if (!group.visible) return;
    group.x = parseFloat(doors[i].style.left) * 4;
    const empty = node.classList.contains("vacant");
    row.empty = empty;
    const key = empty + "|" + node.querySelector("[data-roof]")?.innerHTML;
    if (row.key === key) return;
    row.key = key;
    const clone = node.cloneNode(true);
    clone.removeAttribute("transform");
    clone.querySelectorAll(".puff").forEach((n) => n.remove());
    if (empty) {
      clone
        .querySelectorAll(".windowPane")
        .forEach((n) => n.setAttribute("fill", "#292942"));
      clone
        .querySelectorAll(".windowReflection")
        .forEach((n) => n.setAttribute("fill", "#424366"));
    }
    art(clone, [-45, 34, 90, 78])
      .then((t) => {
        if (!t) return;
        if (row.key !== key) {
          release(t);
          return;
        }
        const old = home.texture;
        home.texture = t;
        home.width = 90;
        home.height = 78;
        home.visible = true;
        release(old);
        invalidate();
      })
      .catch(fallback);
  }
  const flakes = Array.from({ length: winter ? 115 : 43 }, (_, i) =>
    pixel(
      front,
      0,
      0,
      i % 6 ? 1 : 2,
      1,
      [0xe7f5ff, 0xffcbd9, 0xfff89e, 0xffab5d][season],
    ),
  );
  const cat = new PIXI.Container();
  front.addChild(cat);
  pixel(cat, -5, -5, 9, 4, 0x331e3b);
  pixel(cat, -4, -5, 7, 3, 0xf19558);
  pixel(cat, 1, -7, 6, 5, 0x321f39);
  pixel(cat, 1, -8, 2, 2, 0x321f39);
  pixel(cat, 5, -8, 2, 2, 0x321f39);
  pixel(cat, 2, -6, 4, 3, 0xffad59);
  pixel(cat, 4, -5, 1, 1, 0x241d35);
  pixel(cat, 6, -4, 1, 1, 0xffe7b5);
  const tail = pixel(cat, -7, -7, 3, 4, 0xf49b56);
  const feet = [-3, 2].map((x) => pixel(cat, x, -2, 2, 2, 0x3b2338));
  const path = glow(front, 0, 115, 23, 4, 0xffd488);

  function geometry() {
    const b = land.getBoundingClientRect();
    if (!b.width) return;
    width = town.clientWidth;
    height = Math.max(town.clientHeight, town.scrollHeight);
    scale = b.width / 400;
    ox = b.left;
    oy = b.top + town.scrollTop;
    if (!scale) return;
    app.renderer.resize(width, height);
    island.scale.set(scale);
    island.position.set(ox, oy);
    const k = Math.max(1.5, Math.min(3, width / 430));
    crescent.scale.set(k);
    crescent.position.set(Math.round(width * 0.88), Math.round(height * 0.095));
    moon.position.set(crescent.x + 7 * k, crescent.y + 7 * k);
  }
  function animate(t) {
    drift += (pointer - drift) * 0.15;
    ribbons.forEach((s, j) => {
      s.visible = state.effects;
      s.width = width * 2;
      s.height = 64 * scale;
      s.x = -width * ((t * (0.014 + j * 0.002)) % 1);
      s.y = oy + (11 + 1.6 * Math.sin(t * 0.42 + j)) * scale;
    });
    stars.forEach((s, i) => {
      s.position.set(
        Math.round(width * ((i * 0.618034) % 1) + drift * (i % 5)),
        Math.round(height * ((i * 0.39731) % 1)),
      );
      s.alpha = 0.52 + 0.36 * Math.sin(t * (0.7 + (i % 4) * 0.19) + i * 13);
    });
    const u = (t % 16) / 1.4;
    meteor.forEach((s, i) => {
      const v = u - i * 0.013;
      s.visible = state.effects && v >= 0 && v < 1;
      if (s.visible) {
        s.position.set(
          Math.round(width * (0.75 - 0.25 * v)),
          Math.round(height * (0.05 + 0.19 * v)),
        );
        s.alpha = (1 - i / 13) * Math.sin(Math.PI * v);
      }
    });
    lamps.forEach(([a, b], i) => {
      a.alpha = 0.48 + 0.08 * Math.sin(3 * t + i);
      b.alpha = 0.44 + 0.05 * Math.cos(4 * t + i);
    });
    rows.forEach(({ i, empty, smoke, windows, porch, bulbs }) => {
      const strength =
        0.32 + 0.055 * Math.sin(t * 2 + i) + 0.035 * Math.sin(t * 5 + i);
      windows.forEach((w) => (w.alpha = empty ? 0 : strength));
      porch.alpha = empty ? 0 : strength + (selected === i ? 0.24 : 0);
      bulbs.forEach(
        (b, j) => (b.alpha = 0.32 + 0.27 * Math.sin(t * 2 + j * 0.9 + i)),
      );
      smoke.forEach((s, j) => {
        s.visible = state.effects && !empty;
        const v = (t * 0.24 + j / 6 + i * 0.35) % 1;
        s.width = 4 + Math.floor(v * 7);
        s.height = 2 + Math.floor(v * 3);
        s.position.set(
          Math.round(21 + v * 15 + v * 4 * Math.sin(t + i + v * 6)),
          Math.round(42 - v * 24),
        );
        s.alpha = 0.65 * (1 - v);
      });
    });
    front.visible = state.effects;
    flakes.forEach((s, i) => {
      const v = (i * 0.382 + t * (0.035 + (i % 6) * 0.009)) % 1;
      s.x = Math.round(((i * 73.817) % 400) + Math.sin(t + i) * 2 + v * 7);
      s.y = Math.round(winter ? -45 + v * 165 : 75 + v * 41);
      s.alpha = (0.55 + 0.33 * Math.sin(t + i)) * Math.sin(v * Math.PI);
    });
    const phase = t * 0.17;
    cat.x = Math.round(200 - 107 * Math.cos(phase));
    cat.y = 116;
    cat.scale.x = Math.sin(phase) < 0 ? -1 : 1;
    tail.y = -7 + Math.round(Math.sin(t * 3));
    feet.forEach((f, i) => (f.y = -2 + (Math.floor(t * 6 + i) % 2)));
    path.x = rows[selected]?.group.x ?? 200;
    path.alpha = 0.55 + 0.19 * Math.sin(t * 3);
  }
  function stop() {
    clearTimeout(timer);
    cancelAnimationFrame(frame);
    frame = timer = 0;
  }
  function invalidate() {
    if (
      !disposed &&
      !state.paused &&
      !document.hidden &&
      !frame &&
      mode !== "room"
    ) {
      clearTimeout(timer);
      frame = requestAnimationFrame(draw);
    }
  }
  function restoreRoom() {
    stop();
    mode = "room";
    state.inTown = false;
    town.classList.remove("pixi-town");
    studio.classList.remove("pixi-away");
    canvas.className = "web-layer";
    studio.append(canvas);
    canvas.style.removeProperty("top");
    restore();
  }
  function fallback(err) {
    console.warn("Village renderer unavailable", err);
    ready = false;
    if (state.inTown) restoreRoom();
  }
  function draw(now) {
    frame = 0;
    if (state.paused || document.hidden || disposed) return;
    if (mode !== "map" || !scale) return;
    animate(reduce.matches || !state.effects ? 0 : now / 1000);
    app.renderer.render({ container: map });
    if (!(reduce.matches || !state.effects))
      timer = setTimeout(
        invalidate,
        document.hasFocus() ? Math.max(0, 39 - (performance.now() - now)) : 250,
      );
  }
  function select() {
    selected = Math.max(
      0,
      doors.findIndex((d) => d.classList.contains("selected")),
    );
    rows.forEach(refresh);
    invalidate();
  }
  function toggle() {
    if (!ready || disposed || state.paused) return;
    if (!town.hidden) {
      if (mode !== "map") {
        stop();
        mode = "map";

        state.inTown = true;
        canvas.className = "web-layer pixi-map";
        canvas.style.removeProperty("top");
        town.prepend(canvas);
        town.classList.add("pixi-town");
      }
      select();
      geometry();
      invalidate();
    } else if (mode === "map") restoreRoom();
  }
  const visibility = new MutationObserver(toggle);
  visibility.observe(town, { attributes: true, attributeFilter: ["hidden"] });
  const changes = new MutationObserver(() => {
    if (!town.hidden && ready) select();
  });
  changes.observe(land, { subtree: true, attributes: true, childList: true });
  for (const d of doors)
    changes.observe(d, {
      attributes: true,
      attributeFilter: ["class", "hidden", "data-house"],
    });
  const size = new ResizeObserver(() => {
    if (mode === "map") {
      geometry();
      invalidate();
    }
  });
  size.observe(land);
  listen(window, "resize", () => {
    if (mode === "map") {
      geometry();
      invalidate();
    }
  });
  listen(town, "pointermove", (e) => {
    if (!(reduce.matches || !state.effects))
      pointer = e.clientX / innerWidth - 0.5;
  });
  listen(document, "visibilitychange", () => {
    if (document.hidden) stop();
    else toggle();
  });
  listen(reduce, "change", toggle);
  listen(window, "bipovo-visuals", () => {
    stop();
    toggle();
  });
  listen(canvas, "webglcontextlost", () => {
    stop();
    town.classList.remove("pixi-town");
  });
  listen(canvas, "webglcontextrestored", () => {
    if (mode === "map") town.classList.add("pixi-town");
    toggle();
  });
  art(ground, [0, 0, 400, 150])
    .then((t) => {
      if (!t) return;
      terrain.texture = t;
      terrain.width = 400;
      terrain.height = 150;
      terrain.visible = true;
      ready = true;
      toggle();
    })
    .catch(fallback);
  return {
    pause: stop,
    resume: toggle,
    dispose() {
      studio.classList.remove("pixi-away");
      disposed = true;
      stop();
      visibility.disconnect();
      changes.disconnect();
      size.disconnect();
      state.inTown = false;
      town.classList.remove("pixi-town");
      map.destroy({ children: true });

      for (const t of textures) t.destroy(true);
    },
  };
};
