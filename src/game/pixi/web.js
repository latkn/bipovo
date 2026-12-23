(() => {
  const state = { paused: false, lamps: new Map() };
  const root = document.documentElement;
  let instance,
    starting = false,
    timer;
  async function start() {
    if (starting || instance || state.paused) return;
    starting = true;
    try {
      instance = await create();
    } finally {
      starting = false;
    }
    if (instance && state.paused) syncPause();
  }
  function syncPause() {
    clearTimeout(timer);
    state.paused = root.classList.contains("scene-paused");
    if (!state.paused) {
      if (instance) instance.resume();
      else void start();
      return;
    }
    instance?.pause();
    if (!instance || globalThis.keepSceneForBenchmark) return;
    timer = setTimeout(() => {
      if (!root.classList.contains("scene-paused")) return;
      instance.dispose();
      instance = null;
    }, 4000);
  }
  if (root.dataset.studio === "office") {
    new MutationObserver((records) => {
      if (
        records.some(
          (r) =>
            r.oldValue?.split(" ").includes("scene-paused") !==
            root.classList.contains("scene-paused"),
        )
      )
        syncPause();
    }).observe(root, {
      attributes: true,
      attributeFilter: ["class"],
      attributeOldValue: true,
    });
  }
  syncPause();
  async function create() {
    const controller = new AbortController();
    const listen = (target, type, fn, capture = false) =>
      target.addEventListener(type, fn, { capture, signal: controller.signal });

    const studio = document.querySelector("#cabin .studio");
    if (!studio || location.search.includes("widget")) return;
    const app = new PIXI.Application();
    try {
      await app.init({
        preference: "webgl",
        autoStart: false,
        antialias: false,
        backgroundAlpha: 0,
        width: 904,
        height: 394,
        autoDensity: true,
        resolution: Math.min(2, devicePixelRatio),
      });
    } catch (error) {
      console.warn("PixiJS unavailable", error);
      return;
    }
    const canvas = app.canvas;
    if (root.dataset.studio === "office") studio.classList.add("evening");
    // Keep the original controls usable during GPU resets.
    listen(canvas, "webglcontextlost", () => {
      studio.classList.add("pixi-lost");
    });
    listen(canvas, "webglcontextrestored", () => {
      studio.classList.remove("pixi-lost");
      resize();
    });
    canvas.className = "web-layer";
    canvas.setAttribute("aria-hidden", "true");
    studio.append(canvas);
    const en = document.documentElement.lang === "en";
    const prefs = "bipovo.visuals.v1";
    state.effects = localStorage.getItem(prefs) !== "off";
    state.weather = localStorage.getItem(prefs + ".weather") === "yes";

    const panel = document.createElement("div");
    panel.className = "visualSettings";
    function option(name, label, key) {
      const row = document.createElement("label");
      const input = document.createElement("input");
      input.type = "checkbox";
      input.className = name;
      input.checked = state[key];
      row.append(input, label);
      panel.append(row);
      listen(input, "change", () => {
        state[key] = input.checked;
        localStorage.setItem(prefs, state.effects ? "on" : "off");
        localStorage.setItem(prefs + ".weather", state.weather ? "yes" : "no");
        syncControls();
        window.dispatchEvent(new Event("bipovo-visuals"));
        requestDraw();
      });
      return input;
    }
    option(
      "visualSwitch",
      en
        ? "Visual effects"
        : "\u0412\u0438\u0437\u0443\u0430\u043b\u044c\u043d\u044b\u0435 \u044d\u0444\u0444\u0435\u043a\u0442\u044b",
      "effects",
    );
    const weather = option(
      "weatherSwitch",
      en
        ? "Precipitation outside"
        : "\u041e\u0441\u0430\u0434\u043a\u0438 \u0437\u0430 \u043e\u043a\u043d\u043e\u043c",
      "weather",
    );
    function syncControls() {
      root.classList.toggle("visuals-off", !state.effects);
      weather.disabled = !state.effects;
    }
    syncControls();
    listen(window, "bipovo-settings", () => {
      const content = document.querySelector("#popup #content");
      const anchor = content?.querySelector(".caseEditor,h3:last-of-type");
      if (anchor?.matches(".caseEditor")) anchor.after(panel);
      else if (anchor) anchor.before(panel);
      else content?.append(panel);
    });

    const evening = globalThis.createEvening?.(
      app,
      studio,
      requestDraw,
      listen,
      state,
    );
    const actors = globalThis.createCabinActors(
      app,
      studio,
      requestDraw,
      listen,
      state,
    );
    PIXI.Ticker.system.stop();
    let mat,
      frame = 0,
      revision = 0,
      group = [],
      idle;
    function awaken() {
      clearTimeout(idle);
      document.documentElement.classList.remove("web-sleep");
      idle = setTimeout(
        () => document.documentElement.classList.add("web-sleep"),
        4500,
      );
    }
    function sleep() {
      clearTimeout(idle);
      document.documentElement.classList.add("web-sleep");
    }
    for (const event of ["pointerdown", "keydown"])
      listen(document, event, awaken, true);
    function resize() {
      if (state.inTown) return;
      const w = studio.clientWidth,
        h = studio.clientHeight;
      if (!w || !h) return;
      app.renderer.resize(w, h);
      requestDraw();
    }
    function requestDraw() {
      if (!state.paused && !state.inTown && !frame && !document.hidden)
        frame = requestAnimationFrame(draw);
    }
    const remote = new WeakMap();
    listen(studio, "table-motion", ({ target, detail }) => {
      const item = group.find((entry) => entry.node === target);
      if (!item) return;
      if (detail)
        remote.set(target, {
          x: item.sprite.x,
          y: item.sprite.y,
          start: performance.now(),
          depth: detail.depth,
        });
      else remote.delete(target);
      requestDraw();
    });
    function draw() {
      frame = 0;
      if (
        state.inTown ||
        !mat ||
        !studio.clientWidth ||
        document.hidden ||
        state.paused
      )
        return;
      const bounds = studio.getBoundingClientRect();
      const sx = studio.clientWidth / bounds.width;
      const sy = studio.clientHeight / bounds.height;
      let moving = false;
      for (const { node, art, sprite, shadow, profile } of group) {
        const box = art.getBoundingClientRect();
        const onTable = !node.matches(".onRack:not(.movingProp)");
        const motion = remote.get(node);
        const depth = Math.max(
          0,
          Math.min(100, motion?.depth ?? (parseFloat(node.style.top) || 0)),
        );
        const size = onTable ? tableContact.scale(depth) : 1;
        const order = onTable ? Math.round(depth * 100) + 2 : 1;
        if (node.style.getPropertyValue("--prop-order") !== String(order))
          node.style.setProperty("--prop-order", String(order));
        const style = getComputedStyle(node);
        sprite.visible =
          !!(box.width && box.height) &&
          style.visibility !== "hidden" &&
          !node.matches(".glowingToy,.giantToy,.playingToy");
        if (
          node.classList.contains("movingProp") &&
          studio.querySelector(".chest.target")
        )
          sprite.visible = false;
        node.classList.toggle("web-rendered", sprite.visible);
        sprite.position.set(
          (box.left - bounds.left + box.width / 2) * sx,
          (box.top - bounds.top + box.height / 2) * sy,
        );
        if (motion && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
          const t = Math.min(1, (performance.now() - motion.start) / 85);
          sprite.x = motion.x + (sprite.x - motion.x) * t;
          sprite.y = motion.y + (sprite.y - motion.y) * t;
          moving ||= t < 1;
        }
        sprite.width = box.width * size * sx;
        sprite.height = box.height * size * sy;
        moving ||= node
          .getAnimations()
          .some(
            (a) =>
              a.playState === "running" &&
              Number.isFinite(a.effect?.getComputedTiming().endTime),
          );
        sprite.alpha = Number(style.opacity);
        sprite.zIndex = node.matches(".movingProp") ? 12000 : order;
        shadow.visible = sprite.visible;
        if (profile && onTable && box.width && box.height) {
          profile.width = box.width;
          profile.height = box.height;
          const key = [
            box.width,
            box.height,
            size,
            node.offsetWidth,
            node.offsetHeight,
          ].join("/");
          if (profile.clipKey !== key) {
            profile.clipKey = key;
            const point = (x, y) =>
              (node.offsetWidth / 2 + x * sprite.width).toFixed(2) +
              "px " +
              (node.offsetHeight / 2 + y * sprite.height).toFixed(2) +
              "px";
            const left = [],
              right = [];
            for (const row of profile.rows) {
              left.push(point(row.l, row.t), point(row.l, row.b));
              right.push(point(row.r, row.t), point(row.r, row.b));
            }
            node.style.setProperty(
              "--prop-shape",
              "polygon(" + left.concat(right.reverse()).join(",") + ")",
            );
          }
        }
        shadow.position.set(
          sprite.x + sprite.width * (profile?.foot ?? 0),
          sprite.y + sprite.height * (profile?.bottom ?? 0.4),
        );
        shadow.scale.set(
          sprite.width * (profile?.span ?? 0.7) * 0.54,
          sprite.height * 0.076,
        );
        shadow.alpha = sprite.alpha * (onTable ? 0.34 : 0.22);
      }
      actors.update();
      evening?.update(group, {
        width: studio.clientWidth,
        height: studio.clientHeight,
      });
      if (!state.inTown) app.render();
      if (moving) requestDraw();
    }
    app.stage.sortableChildren = true;
    async function loadArt(art) {
      const image = new Image();
      if (art.tagName.toLowerCase() === "svg") {
        const svg = art.cloneNode(true);
        svg.setAttribute("xmlns", "http://www.w3.org/2000/svg");
        svg.setAttribute("width", "180");
        svg.setAttribute("height", "144");
        image.src =
          "data:image/svg+xml;charset=utf-8," +
          encodeURIComponent(svg.outerHTML);
      } else image.src = art.src;
      try {
        await image.decode();
      } catch {
        return;
      }

      return image;
    }
    // Start decoding while the user is still choosing the item.
    const loading = new WeakSet();
    async function prepare(event) {
      const button = event.target.closest?.('#chestBox [data-act^="toy:"]');
      if (!button || loading.has(button)) return;
      const art = button.querySelector("svg,img");
      if (!art) return;
      loading.add(button);
      const id = Number(button.dataset.act.slice(4));
      const image = await loadArt(art);
      if (controller.signal.aborted || !image || !button.isConnected) return;
      const profile = propShape.capture(image);
      if (!profile) return;
      const sample = mat?.querySelector(".placed:not(.onRack,.boardProp)");
      const small = matchMedia("(max-width:600px)").matches;
      profile.width = sample?.offsetWidth || (small ? 45 : 60);
      profile.height = sample?.offsetHeight || (small ? 36 : 48);
      propShape.profiles.set(id, profile);
    }
    for (const name of ["pointerover", "pointerdown", "focusin"])
      listen(document, name, prepare, true);
    async function build() {
      const version = ++revision;
      evening?.beforeBuild();
      for (const { node, sprite, shadow } of group) {
        node.classList.remove("web-rendered");
        shadow.destroy();
        sprite.destroy({ texture: true, textureSource: true });
      }
      group = [];
      if (!state.inTown) app.render();
      if (!mat) return;
      const results = await Promise.all(
        [...mat.querySelectorAll(".placed:not(.boardProp)")].map(
          async (node) => {
            const art = node.querySelector(
              ":scope>svg:first-child,:scope>img:first-child",
            );
            if (!art) return;
            const image = await loadArt(art);
            if (!image) return;
            if (version !== revision || !node.isConnected) return;
            return { art, image, node };
          },
        ),
      );
      if (version !== revision) return;
      for (const item of results.filter(Boolean)) {
        const profile = propShape.capture(item.image);
        if (profile) {
          profile.width = item.art.offsetWidth || 60;
          profile.height = item.art.offsetHeight || 48;
          propShape.profiles.set(Number(item.node.dataset.prop), profile);
        }
        const texture = PIXI.Texture.from(item.image);
        texture.source.scaleMode = "nearest";
        const sprite = new PIXI.Sprite(texture);
        sprite.anchor.set(0.5);
        const shadow = new PIXI.Graphics().ellipse(0, 0, 1, 1).fill(0x482337);
        app.stage.addChild(shadow, sprite);
        group.push({ ...item, sprite, shadow, profile });
      }

      resize();
    }
    const changes = new MutationObserver((records) => {
      if (
        records.some(
          (r) =>
            (r.target === mat && r.type === "childList") ||
            r.attributeName === "data-bites",
        )
      )
        void build();
      else requestDraw();
    });
    function sync() {
      const next = studio.querySelector(".playmat");
      if (next === mat) return;

      mat = next;
      changes.disconnect();
      if (mat)
        changes.observe(mat, {
          subtree: true,
          attributes: true,
          attributeFilter: ["style", "class", "data-bites"],
          childList: true,
        });
      void build();
    }
    const tree = new MutationObserver(sync);
    tree.observe(studio, { childList: true });
    const sizes = new ResizeObserver(resize);
    sizes.observe(studio);

    listen(document, "visibilitychange", () => {
      if (document.hidden) {
        sleep();
        cancelAnimationFrame(frame);
        frame = 0;
      } else {
        awaken();
        resize();
      }
    });
    listen(studio, "pointerover", requestDraw);

    listen(studio, "animationstart", requestDraw);
    listen(studio, "animationend", requestDraw);
    listen(studio, "pointerout", requestDraw);
    listen(document, "pointermove", (e) => {
      if (e.buttons) requestDraw();
    });
    const village = globalThis.createVillage(
      app,
      studio,
      state,
      listen,
      resize,
    );
    sync();
    awaken();
    return {
      pause() {
        sleep();
        village?.pause();
        actors.pause();
        evening?.pause();
        cancelAnimationFrame(frame);
        frame = 0;
      },
      resume() {
        village?.resume();
        awaken();
        resize();
      },
      dispose() {
        studio.classList.remove("pixi-lost");
        if (root.dataset.studio === "office")
          studio.classList.remove("evening");
        revision++;
        controller.abort();
        tree.disconnect();
        changes.disconnect();
        sizes.disconnect();
        clearTimeout(idle);
        cancelAnimationFrame(frame);
        evening?.beforeBuild();
        panel.remove();
        village?.dispose();
        actors.dispose();
        evening?.dispose();
        for (const { node, sprite } of group) {
          node.classList.remove("web-rendered");
          sprite.destroy({ texture: true, textureSource: true });
        }
        group = [];
        propShape.profiles.clear();
        app.destroy({ removeView: true }, { children: true });
      },
    };
  }
})();
