(async () => {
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
  canvas.className = "web-layer";
  canvas.setAttribute("aria-hidden", "true");
  studio.append(canvas);
  PIXI.Ticker.system.stop();
  let mat,
    frame = 0,
    revision = 0,
    group = [],
    idle;
  function awaken() {
    clearTimeout(idle);
    document.documentElement.classList.remove("web-sleep");
    idle = setTimeout(() => document.documentElement.classList.add("web-sleep"), 4500);
  }
  function sleep() {
    clearTimeout(idle);
    document.documentElement.classList.add("web-sleep");
  }
  for (const event of ["pointerdown", "keydown"]) document.addEventListener(event, awaken, true);
  function resize() {
    const w = studio.clientWidth,
      h = studio.clientHeight;
    if (!w || !h) return;
    app.renderer.resize(w, h);
    requestDraw();
  }
  function requestDraw() {
    if (!frame && !document.hidden) frame = requestAnimationFrame(draw);
  }
  function draw() {
    frame = 0;
    if (!mat || !studio.clientWidth) return;
    const r = studio.getBoundingClientRect();
    for (const { node, art, sprite, shadow, profile } of group) {
      const box = art.getBoundingClientRect();
      const onTable = !node.matches(".onRack:not(.movingProp)");
      const depth = Math.max(0, Math.min(100, parseFloat(node.style.top) || 0));
      const size = onTable ? tableContact.scale(depth) : 1;
      const order = onTable ? Math.round(depth * 100) + 2 : 1;
      if (node.style.getPropertyValue("--prop-order") !== String(order))
        node.style.setProperty("--prop-order", String(order));
      sprite.visible = !!(box.width && box.height) && !node.matches(".glowingToy,.giantToy");
      node.classList.toggle("web-rendered", sprite.visible);
      sprite.position.set(box.left - r.left + box.width / 2, box.top - r.top + box.height / 2);
      sprite.width = box.width * size;
      sprite.height = box.height * size;
      sprite.alpha = Number(getComputedStyle(node).opacity);
      sprite.zIndex = order;
      shadow.visible = sprite.visible && onTable;
      if (profile && onTable && box.width && box.height) {
        profile.width = box.width;
        profile.height = box.height;
        const key = [box.width, box.height, size, node.offsetWidth, node.offsetHeight].join("/");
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
          node.style.setProperty("--prop-shape", "polygon(" + left.concat(right.reverse()).join(",") + ")");
        }
      }
      shadow.position.set(
        sprite.x + sprite.width * (profile?.foot ?? 0),
        sprite.y + sprite.height * (profile?.bottom ?? 0.4),
      );
      shadow.scale.set(sprite.width * (profile?.span ?? 0.7) * 0.54, sprite.height * 0.076);
      shadow.alpha = sprite.alpha * 0.34;
    }
    app.render();
  }
  app.stage.sortableChildren = true;
  async function loadArt(art) {
    const image = new Image();
    if (art.tagName.toLowerCase() === "svg") {
      const svg = art.cloneNode(true);
      svg.setAttribute("xmlns", "http://www.w3.org/2000/svg");
      svg.setAttribute("width", "180");
      svg.setAttribute("height", "144");
      image.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg.outerHTML);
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
    if (!image || !button.isConnected) return;
    const profile = propShape.capture(image);
    if (!profile) return;
    const sample = mat?.querySelector(".placed:not(.onRack,.boardProp)");
    const small = matchMedia("(max-width:600px)").matches;
    profile.width = sample?.offsetWidth || (small ? 45 : 60);
    profile.height = sample?.offsetHeight || (small ? 36 : 48);
    propShape.profiles.set(id, profile);
  }
  for (const name of ["pointerover", "pointerdown", "focusin"])
    document.addEventListener(name, prepare, true);
  async function build() {
    const version = ++revision;
    for (const { node, sprite, shadow } of group) {
      node.classList.remove("web-rendered");
      shadow.destroy();
      sprite.destroy({ texture: true, textureSource: true });
    }
    group = [];
    app.render();
    if (!mat) return;
    const results = await Promise.all(
      [...mat.querySelectorAll(".placed:not(.boardProp)")].map(async (node) => {
        const art = node.querySelector(":scope>svg:first-child,:scope>img:first-child");
        if (!art) return;
        const image = await loadArt(art);
        if (!image) return;
        if (version !== revision || !node.isConnected) return;
        return { art, image, node };
      }),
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
    if (records.some((r) => r.target === mat && r.type === "childList")) void build();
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
        attributeFilter: ["style", "class"],
        childList: true,
      });
    void build();
  }
  new MutationObserver(sync).observe(studio, { childList: true });
  const sizes = new ResizeObserver(resize);
  sizes.observe(studio);

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      sleep();
      cancelAnimationFrame(frame);
      frame = 0;
    } else {
      awaken();
      resize();
    }
  });
  studio.addEventListener("pointerover", requestDraw);
  studio.addEventListener("pointerout", requestDraw);
  document.addEventListener("pointermove", (e) => {
    if (e.buttons) requestDraw();
  });
  sync();
  awaken();
})();
