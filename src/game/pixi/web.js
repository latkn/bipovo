(() => {
  const state = { paused: false };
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
    // Effects share the desk's render-on-demand loop. Coordinates are in the
    // same 20 x 16 pixel grid as the collectible artwork.
    const accents = new Map();
    listen(studio, "table-effect", ({target, detail}) => {
      if (!["blossom", "drum"].includes(detail) || !target.matches(".placed")) return;
      const graphic = accents.get(target)?.graphic ?? new PIXI.Graphics();
      graphic.zIndex = 12001;
      graphic.label = detail;
      if (!graphic.parent) app.stage.addChild(graphic);
      accents.set(target, {graphic, start: performance.now(), kind: detail});
      requestDraw();
    });
    function drumStroke(g, ms) {
      // The drum sample has 104 ms of lead-in. Pivot around the handle.
      const dt = ms - 104;
      const swing = dt < 0 ? (ms / 104) ** 3 : Math.exp(-dt / 135) * Math.cos(dt / 66);
      const angle = -.58 + swing * 1.02;
      const gripY = 2.45 + .5 * swing;
      const x = 16 - 8.3 * Math.cos(angle), y = gripY + 8.3 * Math.sin(angle);
      if (dt >= 0 && dt < 185) {
        const p = dt / 185, r = 1 + 5 * Math.sqrt(p);
        g.ellipse(8.5, 7.6, r, r * .26).stroke({width:.75,color:0xffbb39,alpha:1-p});
        for (const side of [-1,1]) {
          for (const rise of [1, 3]) {
            g.rect(8 + side * (r + 2 - rise*.5), 6 - rise * (1+p), 1, 1)
              .fill({color:rise===1 ? 0xffac37 : 0xffeb92,alpha:1-p});
          }
        }
      }
      for (const [width,color] of [[1.75,0x382336],[.86,0xffbd64]]) {
        g.moveTo(16,gripY).lineTo(x,y).stroke({width,color,cap:"round"});
      }
      g.circle(x,y,1.58).fill(0x482337).circle(x,y,1.1).fill(0xffdf93);
      g.rect(x-.55,y-.75,.7,.7).fill(0xfffee1);
      g.alpha = Math.max(0, Math.min(1,ms/38,(560-ms)/185));
    }
    function blossoms(g, ms) {
      const buds = [[4,7],[7,2],[13,7],[10,3],[6,8],[15,6],[9,1]];
      buds.forEach(([x,y],i)=>{
        const age=ms-i*115;
        if(age<0)return;
        const pink=i%2 ? 0xff91ad : 0xffc7cf;
        if(age<1180){
          const r=Math.min(1,age/160);
          for(const [dx,dy] of [[0,-1],[1,0],[0,1],[-1,0]])
            g.rect(x+dx*r,y+dy*r,r,r).fill(pink);
          g.rect(x,y,r,r).fill(0xffdf68);
        } else {
          for(let k=0;k<3;k++){
            const t=(age-1180)/(780+k*150);
            if(t>=1)continue;
            const px=x+(i%2?1:-1)*t*(4+k*2)+Math.sin(t*7+k*2)*2;
            const py=y+(15-y)*t*t-Math.sin(t*Math.PI)*(1+k);
            g.rect(px,py,k===1 ? .7 : 1.2,.9).fill({color:pink,alpha:Math.min(1,(1-t)*5)});
          }
        }
      });
    }
    function drawAccents(){
      const now=performance.now();
      for(const [node,{graphic,kind,start}] of accents){
        const ms=now-start;
        const item=group.find(entry=>entry.node===node);
        if(!node.isConnected || ms>=(kind==="drum"?560:2950)){
          graphic.destroy();
          accents.delete(node);
          continue;
        }
        graphic.clear();
        const s=item?.sprite;
        if(!s?.visible)continue;
        graphic.position.set(s.x-s.width/2,s.y-s.height/2);
        graphic.scale.set(s.width/20,s.height/16);
        if(kind==="drum")drumStroke(graphic,ms);
        else blossoms(graphic,ms);
      }
      return accents.size>0;
    }
    const remote = new WeakMap();
    listen(studio, "table-motion", ({ target, detail }) => {
      const item = group.find((entry) => entry.node === target);
      if (!item) return;
      if (detail) remote.set(target, detail);
      else remote.delete(target);
      requestDraw();
    });
    // A real sheet moves through the slot. The mask reveals the paper at
    // constant scale, then the whole sprite settles on its saved desk position.
    let feed;
    function clearFeed() {
      if (!feed) return;
      feed.sprite.mask = null;
      feed.mask.destroy();
      feed.led.destroy();
      feed = null;
    }
    function drawPrint() {
      const paper = group.find((entry) =>
        entry.node.classList.contains("freshPrint"),
      );
      const machine = group.find(
        (entry) => entry.node.dataset.prop === "112",
      )?.sprite;
      if (
        !paper ||
        !machine ||
        !state.effects ||
        matchMedia("(prefers-reduced-motion: reduce)").matches
      ) {
        clearFeed();
        paper?.node.classList.remove("freshPrint");
        return false;
      }
      const { sprite, node, shadow } = paper;
      if (feed?.sprite !== sprite) {
        clearFeed();
        const mask = new PIXI.Graphics(),
          led = new PIXI.Graphics();
        app.stage.addChild(mask, led);
        led.zIndex = 13002;
        feed = { sprite, mask, led, start: performance.now() };
      }
      const elapsed = performance.now() - feed.start;
      if (elapsed >= 1340) {
        node.classList.remove("freshPrint");
        clearFeed();
        return false;
      }
      const { mask, led } = feed;
      const x = Math.round(machine.x),
        y = Math.round(machine.y + machine.height * 0.12);
      const h = sprite.height;
      const progress = Math.min(1, Math.floor(elapsed / 55) / 16);
      const travel = Math.max(0, (elapsed - 880) / 460);
      const u = 1 - (1 - travel) ** 3;
      sprite.zIndex = 13001;
      const startY = y + (progress - 0.5) * h;
      sprite.position.set(
        Math.round(x + (sprite.x - x) * u),
        Math.round(
          startY + (sprite.y - startY) * u + Math.sin(travel * Math.PI) * 9,
        ),
      );
      if (!travel) {
        mask
          .clear()
          .rect(
            x - machine.width / 2,
            y,
            machine.width,
            Math.ceil(h + 2),
          )
          .fill(0xffffff);
        sprite.mask = mask;
      } else if (sprite.mask) {
        sprite.mask = null;
        mask.clear();
      }
      led.clear();
      if (!travel) {
        led
          .rect(
            Math.round(x + machine.width * 0.3),
            Math.round(machine.y - machine.height * 0.1),
            4,
            3,
          )
          .fill(Math.floor(elapsed / 135) % 2 ? 0x77ffac : 0xffe06a);
        led
          .rect(
            x - Math.floor(machine.width * 0.32),
            y - 2,
            Math.floor(machine.width * 0.64),
            2,
          )
          .fill(0x231e35);
      }
      shadow.alpha *= u;
      shadow.x = sprite.x;
      shadow.y = sprite.y + sprite.height * 0.46;
      return true;
    }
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
      for (const { node, art, sprite, shadow, profile, board } of group) {
        if (!node.isConnected) continue;
        const box = art.getBoundingClientRect();
        const onTable = !node.matches(".onRack:not(.movingProp)");
        const motion = remote.get(node);
        const depth = Math.max(
          0,
          Math.min(100, motion?.depth ?? (parseFloat(node.style.top) || 0)),
        );
        const size = onTable && !board && !node.classList.contains("smallPrint") ? tableContact.scale(depth) : 1;
        const order = onTable ? Math.round(depth * 100) + 2 : 1;
        if (node.style.getPropertyValue("--prop-order") !== String(order))
          node.style.setProperty("--prop-order", String(order));
        const style = getComputedStyle(node);
        sprite.visible =
          !!(box.width && box.height) &&
          style.visibility !== "hidden" &&
          !node.matches(".binOpen,.litProp,.glowingToy,.giantToy,.playingToy,.liveGame,.printPhoto:is(.onRack,.onWire):not(.movingProp)");
        if (
          node.classList.contains("movingProp") &&
          studio.querySelector(".chest.target")
        )
          sprite.visible = false;
        node.classList.toggle("web-rendered", !board && sprite.visible);
        sprite.position.set(
          (box.left - bounds.left + box.width / 2) * sx,
          (box.top - bounds.top + box.height / 2) * sy,
        );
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
          sprite.y + sprite.height * (profile?.bottom ?? (board ? 0.47 : 0.4)),
        );
        shadow.scale.set(
          sprite.width * (profile?.span ?? (board ? 0.9 : 0.7)) * 0.54,
          sprite.height * 0.076,
        );
        shadow.alpha = sprite.alpha * (onTable ? 0.34 : 0.22);
      }
      actors.update();
      evening?.update(group, {
        width: studio.clientWidth,
        height: studio.clientHeight,
      });
      if (drawPrint()) moving = true;
      if (accents.size && drawAccents()) moving = true;
      if (!state.inTown) app.render();
      if (moving) requestDraw();
    }
    app.stage.sortableChildren = true;
    async function loadArt(art) {
      const image = new Image();
      if (art.tagName.toLowerCase() === "svg") {
        const svg = art.cloneNode(true);
        svg.setAttribute("xmlns", "http://www.w3.org/2000/svg");
        svg.setAttribute("width", art.matches(".standingBoard") ? "126" : "180");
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
    function releaseGroup() {
      evening?.beforeBuild();
      for (const { node, sprite, shadow } of group) {
        node.classList.remove("web-rendered");
        shadow.destroy();
        sprite.destroy({ texture: true, textureSource: true });
      }
      group = [];
    }
    async function build() {
      clearFeed();
      const version = ++revision;
      if (!mat) {
        releaseGroup();
        if (!state.inTown) app.render();
        return;
      }
      // Keep the previous frame visible while decoding the replacement art.
      // renderDecor replaces every button. Keep the previous Pixi frame as
      // the only visible copy until the replacement textures are ready.
      const rendered = new Set(group.filter(o => !o.board && o.sprite.visible)
        .map(o => o.node.dataset.prop));
      const pending = [...mat.querySelectorAll(".placed")];
      for (const node of pending)
        if (rendered.has(node.dataset.prop)) node.classList.add("web-rendered");
      const results = await Promise.all(
        pending.map(
          async (node) => {
            const art = node.querySelector(
              ":scope>svg:first-child,:scope>img:first-child",
            );
            if (!art) return;
            const image = await loadArt(art);
            if (!image) return;
            if (version !== revision || !node.isConnected) return;
            // Board notes and photos stay live in the DOM. Only project its silhouette.
            const board = node.matches(".boardProp");
            return { art: board ? node : art, image, node, board };
          },
        ),
      );
      if (version !== revision) return;
      releaseGroup();
      for (const node of pending) node.classList.remove('web-rendered');
      for (const item of results.filter(Boolean)) {
        const profile = item.board ? null : propShape.capture(item.image);
        if (profile) {
          profile.width = item.art.offsetWidth || 60;
          profile.height = item.art.offsetHeight || 48;
          propShape.profiles.set(Number(item.node.dataset.prop), profile);
        }
        const texture = PIXI.Texture.from(item.image);
        texture.source.scaleMode = item.node.classList.contains("printPhoto")
          ? "linear"
          : "nearest";
        const sprite = new PIXI.Sprite(texture);
        sprite.renderable = !item.board;
        sprite.anchor.set(0.5);
        const shadow = new PIXI.Graphics().ellipse(0, 0, 1, 1).fill(0x482337);
        app.stage.addChild(shadow, sprite);
        group.push({ ...item, sprite, shadow, profile });
      }

      cancelAnimationFrame(frame);
      draw();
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
        clearFeed();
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
