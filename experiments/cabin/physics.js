const fit = () =>
  document.documentElement.style.setProperty("--scale", Math.min(innerWidth / 904, innerHeight / 560));
fit();
window.addEventListener("resize", fit);
window.startCabin = async (room) => {
  const { PIXI } = room;
  const app = new PIXI.Application();
  await app.init({
    width: 904,
    height: 394,
    backgroundAlpha: 0,
    autoStart: false,
    antialias: false,
    preference: "webgl",
  });
  const canvas = app.canvas;
  document.querySelector("main").append(canvas);
  const textures = [];
  for (const node of room.document.querySelectorAll(".playmat .placed")) {
    const svg = node.querySelector("svg").cloneNode(true);
    svg.setAttribute("xmlns", "http://www.w3.org/2000/svg");
    svg.setAttribute("width", 100);
    svg.setAttribute("height", 80);
    const img = new room.Image();
    img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg.outerHTML);
    await img.decode();
    const texture = PIXI.Texture.from(img);
    texture.source.scaleMode = "nearest";
    textures.push(texture);
    node.style.visibility = "hidden";
  }
  function pixel(rows, colors) {
    const c = room.document.createElement("canvas");
    c.width = c.height = rows.length;
    const ctx = c.getContext("2d");
    rows.forEach((row, y) =>
      [...row].forEach((key, x) => {
        if (colors[key]) {
          ctx.fillStyle = colors[key];
          ctx.fillRect(x, y, 1, 1);
        }
      }),
    );
    const texture = PIXI.Texture.from(c);
    texture.source.scaleMode = "nearest";
    return texture;
  }
  textures.push(
    pixel(
      [
        "...####...",
        "..#oooo#..",
        ".#owwooo#.",
        "#owwoooor#",
        "#oooooorr#",
        "#ooooorrr#",
        "#oooorrrr#",
        ".#orrrrr#.",
        "..#rrrr#..",
        "...####...",
      ],
      { "#": "#321e37", o: "#ff7944", w: "#fff3af", r: "#c33542" },
    ),
  );
  for (const [a, b] of [
    ["#61d6ae", "#298e83"],
    ["#ffdc7f", "#d28043"],
    ["#e88ca9", "#9b4e78"],
  ])
    textures.push(
      pixel(
        [
          "##########",
          "#wwwwwwwa#",
          "#waaaaaab#",
          "#wa####ab#",
          "#wa#bb#ab#",
          "#wa#bb#ab#",
          "#wa####ab#",
          "#waaaaaab#",
          "#abbbbbbb#",
          "##########",
        ],
        { "#": "#36273f", a, b, w: "#fff4c4" },
      ),
    );
  if(window.connectTable) return window.connectTable(app, PIXI, textures);
  const { Engine, Composite, Bodies, Body, Query, Sleeping, Constraint } = Matter;
  const engine = Engine.create({ enableSleeping: true, positionIterations: 10 });
  const world = engine.world;
  const wall = (x, y, w, h) => Bodies.rectangle(x, y, w, h, { isStatic: true, friction: 0.85 });
  Composite.add(world, [
    wall(452, 430, 1100, 80),
    wall(452, -40, 1100, 80),
    wall(-40, 195, 80, 400),
    wall(944, 195, 80, 400),
    wall(58, 350, 84, 58),
    wall(854, 362, 68, 42),
  ]);
  const pieces = new Map();
  let grab,
    frame = 0,
    last = 0,
    elapsed = 0;
  function add(id, x, y) {
    if (pieces.size >= 45) return;
    const ball = id === 8,
      cube = id > 8;
    const opt = {
      restitution: ball ? 0.86 : cube ? 0.05 : 0.28,
      friction: 0.65,
      frictionAir: 0.006,
      density: ball ? 0.002 : 0.001,
    };
    const body =
      ball || id === 2
        ? Bodies.circle(x, y, ball ? 19 : 20, opt)
        : Bodies.rectangle(x, y, cube ? 36 : 43, cube ? 36 : 34, opt);
    const sprite = new PIXI.Sprite(textures[id]);
    sprite.anchor.set(0.5);
    sprite.width = cube ? 36 : ball ? 38 : 54;
    sprite.height = cube ? 36 : ball ? 38 : 43;
    app.stage.addChild(sprite);
    Composite.add(world, body);
    pieces.set(body, { sprite, id });
    wake();
  }
  function remove(body) {
    Composite.remove(world, body);
    pieces.get(body).sprite.destroy();
    pieces.delete(body);
  }
  function release() {
    if (grab) {
      Composite.remove(world, grab);
      grab = null;
      wake();
    }
  }
  function tower() {
    release();
    let displaced = 0;
    for (const [b, p] of pieces) {
      if (p.id > 8) remove(b);
      else if (Math.abs(b.position.x - 657) < 100) {
        Body.setPosition(b, { x: 135 + (displaced % 8) * 50, y: 35 + Math.floor(displaced / 8) * 45 });
        Body.setVelocity(b, { x: 0, y: 0 });
        Sleeping.set(b, false);
        displaced++;
      }
    }
    for (let row = 0; row < 4; row++)
      for (let i = 0; i < 4 - row; i++)
        add(9 + ((row + i) % 3), 657 + (i - (3 - row) / 2) * 37, 371 - row * 37);
  }
  function reset() {
    release();
    for (const b of pieces.keys()) remove(b);
    for (const [i, x] of [144, 206, 270, 331, 392, 453, 515, 775].entries()) add(i, x, 300 - (i % 2) * 65);
    tower();
    add(8, 245, 95);
    engine.gravity.y = 1;
    document.querySelector("#gravity").textContent = "Лунная гравитация";
  }
  function wake() {
    if (!frame && !document.hidden) frame = requestAnimationFrame(draw);
  }
  function draw(t) {
    frame = 0;
    if (document.hidden) return;
    elapsed += last ? Math.min(50, t - last) : 16.67;
    last = t;
    while (elapsed >= 1000 / 120) {
      for (const b of pieces.keys()) if (b.speed > 22) Body.setSpeed(b, 22);
      Engine.update(engine, 1000 / 120);
      elapsed -= 1000 / 120;
    }
    let active = false;
    for (const [b, { sprite }] of pieces) {
      sprite.position.set(b.position.x, b.position.y);
      sprite.rotation = b.angle;
      active ||= !b.isSleeping;
    }
    app.render();
    if (active || grab) wake();
    else last = 0;
  }
  function point(e) {
    const r = canvas.getBoundingClientRect();
    return { x: ((e.clientX - r.left) * 904) / r.width, y: ((e.clientY - r.top) * 394) / r.height };
  }
  canvas.onpointerdown = (e) => {
    if (grab || !e.isPrimary || e.button !== 0) return;
    const pos = point(e),
      b = Query.point([...pieces.keys()], pos).pop();
    if (!b) return;
    canvas.setPointerCapture(e.pointerId);
    Sleeping.set(b, false);
    grab = Constraint.create({
      pointA: pos,
      bodyB: b,
      pointB: { x: pos.x - b.position.x, y: pos.y - b.position.y },
      length: 0,
      stiffness: 0.16,
      damping: 0.12,
    });
    Composite.add(world, grab);
    wake();
  };
  canvas.onpointermove = (e) => {
    if (grab && e.isPrimary) {
      grab.pointA = point(e);
      Sleeping.set(grab.bodyB, false);
    }
  };
  canvas.onlostpointercapture = release;
  window.addEventListener("blur", release);
  document.onvisibilitychange = () => {
    release();
    cancelAnimationFrame(frame);
    frame = last = 0;
    wake();
  };
  document.querySelector("#ball").onclick = () => add(8, 140 + Math.random() * 600, 30);
  document.querySelector("#cube").onclick = () => add(9 + (pieces.size % 3), 140 + Math.random() * 600, 30);
  document.querySelector("#tower").onclick = tower;
  document.querySelector("#reset").onclick = reset;
  document.querySelector("#gravity").onclick = (e) => {
    engine.gravity.y = engine.gravity.y === 1 ? 0.16 : 1;
    e.target.textContent = engine.gravity.y === 1 ? "Лунная гравитация" : "Земная гравитация";
    for (const b of pieces.keys()) {
      Sleeping.set(b, false);
      if (engine.gravity.y < 1) Body.setVelocity(b, { x: b.velocity.x, y: -6 });
    }
    wake();
  };
  reset();
  canvas.dataset.ready = "true";
};
