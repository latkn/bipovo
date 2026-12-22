// Injected only by the lab. Keep the actual cabin, characters, controls and background.
globalThis.openLab = async function ({ mode, native = false }) {
  if (!["dom", "translate", "pixi"].includes(mode)) throw Error("Select a renderer");
  const ids = [100, 104, 106, 107, 108, 0, 3, 5];
  const objects = ids.map((id, i) => ({ id, x: 8 + i * 12, y: i % 2 ? 70 : 40 }));
  const engine = {
    cfg: {
      idle: 30,
      idle_reset: 120,
      every: [600, 1500, 7200],
      duration: [30, 300, 1200],
      enabled: [false, true, false],
      mode: "studio",
    },
    day: { done: 0, active: 0 },
    used: [0, 80, 0],
    current: null,
    left: 242,
  };
  const data = {
    engine,
    rooms: { a: "Изба" },
    icons: {},
    id: "one",
    title: "Бипово",
    solo: true,
    voice: false,
    admin: true,
    speaking: [],
    peers: [{ id: "one", name: "Я", room: "a", presence: "online" }],
    scene: { rev: 1, byRoom: { a: { sky: 5, left: 0, right: 6, objects, boardStored: true } } },
  };
  efirUpdate(data);
  const mat = document.querySelector(".playmat");
  const nodes = [...mat.querySelectorAll(".placed")];
  if (nodes.length !== ids.length || nodes.some((node, i) => Number(node.dataset.prop) !== ids[i]))
    throw Error("Unexpected fixture: " + nodes.map((node) => node.dataset.prop));
  const sprites = [];
  let app;
  if (mode === "pixi") {
    app = new PIXI.Application();
    await app.init({
      preference: "webgl",
      width: mat.clientWidth + 80,
      height: mat.clientHeight + 80,
      backgroundAlpha: 0,
      antialias: false,
      autoStart: false,
      autoDensity: true,
      resolution: devicePixelRatio,
    });
    app.stop();
    Object.assign(app.canvas.style, {
      position: "absolute",
      left: "-40px",
      top: "-40px",
      pointerEvents: "none",
    });
    mat.prepend(app.canvas);
    for (const node of nodes) {
      const svg = node.querySelector("svg").cloneNode(true);
      const { width, height } = node.querySelector("svg").getBoundingClientRect();
      svg.setAttribute("xmlns", "http://www.w3.org/2000/svg");
      svg.setAttribute("width", width);
      svg.setAttribute("height", height);
      const img = new Image();
      img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg.outerHTML);
      await img.decode();
      const texture = PIXI.Texture.from(img);
      texture.source.scaleMode = "nearest";
      const sprite = new PIXI.Sprite(texture);
      sprite.anchor.set(0.5);
      app.stage.addChild(sprite);
      sprites.push(sprite);
      node.remove();
    }
  }
  const width = mat.clientWidth,
    height = mat.clientHeight;
  const points = objects.map((obj) => ({ ...obj }));
  let frames = 0,
    next = 0,
    moving = false;
  function paint() {
    points.forEach(({ x, y }, i) => {
      if (app) sprites[i].position.set(40 + (width * x) / 100, 40 + (height * y) / 100);
      else if (mode === "translate") {
        nodes[i].style.translate =
          ((x - objects[i].x) * width) / 100 + "px " + ((y - objects[i].y) * height) / 100 + "px";
      } else {
        nodes[i].style.left = x + "%";
        nodes[i].style.top = y + "%";
      }
    });
    app?.render();
    frames++;
  }
  function frame(t) {
    if (document.hidden || !moving) return;
    for (let i = 0; i < points.length; i++) {
      points[i].x = objects[i].x + 3 * Math.sin(t / 500 + i);
      points[i].y = objects[i].y + 10 * Math.cos(t / 400 + i);
    }
    paint();
    next = requestAnimationFrame(frame);
  }
  function schedule() {
    cancelAnimationFrame(next);
    if (document.hidden) return;
    if (moving) next = requestAnimationFrame(frame);
    else paint();
  }
  document.addEventListener("visibilitychange", schedule);
  paint();
  // Same simulated Rust tick in both modes. No input, network peers or audio capture.
  if (!native) setInterval(() => efirNotify("tick", engine), 1000);
  globalThis.lab = {
    setMoving(v) {
      moving = v;
      schedule();
    },
    count() {
      return frames;
    },
  };
  return { width, height, items: points.length, renderer: app ? "WebGL" : "DOM" };
};
