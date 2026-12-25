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
  let building;
  function finishBuild() {
    if (!building) return;
    const {row, parts, slices} = building;
    building = null;
    row.home.alpha = 1;
    row.group.children.forEach(child => child.renderable = true);
    parts?.destroy({children:true});
    slices.forEach(t => t.destroy(false));
    delete town.dataset.building;
    town.dispatchEvent(new Event("cabin-finished"));
  }
  listen(town, "cabin-built", ({detail:index}) => {
    finishBuild();
    if (mode!=="map" || reduce.matches || !state.effects || document.hidden) return;
    const row=rows[index%3];
    refresh(row);
    building={row,index,slices:[],beat:-1};
    town.dataset.building="logs";
    invalidate();
  });
  function assemble(now) {
    if (!building) return;
    const b=building, {row,index}=b;
    if (reduce.matches || !state.effects || !row.group.visible ||
        +doors[row.i].dataset.house!==index) return finishBuild();
    if (!b.parts) {
      row.home.alpha=0;
      row.group.children.forEach(child=>child.renderable=false);
      if (row.loaded!==row.key) return;
      b.start=now;
      const parts=b.parts=new PIXI.Container();
      row.group.addChild(parts);
      // The baked house spans y=34..112 at three texels per world pixel.
      function slice(y,h) {
        const tex=new PIXI.Texture({source:row.home.texture.source,
          frame:new PIXI.Rectangle(0,(y-34)*3,270,h*3)});
        b.slices.push(tex);
        const part=sprite(parts,tex);
        part.position.set(-45,y);
        part.scale.set(1/3);
        return part;
      }
      slice(105,7);
      b.logs=Array.from({length:7},(_,i)=>{
        const log=new PIXI.Container();
        parts.addChild(log);
        const w=i%2?36:37;
        pixel(log,-w,0,w*2,4,0x432d43);
        pixel(log,-w+1,0,w*2-2,3,0x985665);
        pixel(log,-w+2,0,w*2-4,1,0xc17b6b);
        for(const x of [-w+1,w-4])pixel(log,x,0,3,3,0xe39c6d);
        return log;
      });
      b.wall=slice(77,28);
      b.roof=slice(34,43);
      b.chips=Array.from({length:16},(_,i)=>pixel(parts,0,0,i%3?2:3,2,i%2?0xffcb76:0xfff0cc));
    }
    const age=now-b.start;
    if (age>=1980) return finishBuild();
    b.logs.forEach((log,i)=>{
      const p=Math.min(1,Math.max(0,(age-i*137)/195));
      log.visible=p>0 && age<1160;
      log.y=101-4*i-Math.round(31*(1-p*p));
      log.x=Math.round((i%2?1:-1)*10*(1-p));
    });
    b.wall.visible=age>=1030;
    b.wall.alpha=Math.min(1,Math.max(0,(age-1030)/130));
    const drop=Math.min(1,Math.max(0,(age-1160)/360)), hit=age-1520;
    b.roof.visible=drop>0;
    b.roof.y=34-Math.round(40*(1-drop*drop)+(hit>0&&hit<180?4*Math.sin(hit*Math.PI/180):0));
    const beat=hit>=0?7:Math.min(6,Math.floor((age-195)/137));
    if(beat>b.beat){
      b.beat=beat;
      window.cabinKnock?.(beat);
      if(beat===7)town.dataset.building="roof";
    }
    b.chips.forEach((chip,i)=>{
      const p=(hit>=0?hit/430:(age-195-beat*137)/145);
      chip.visible=beat>=0 && p>=0 && p<1 && (hit>=0 || i<4);
      chip.x=(i%2?1:-1)*Math.round(32+p*(7+i));
      chip.y=Math.round((hit>=0?77:101-4*beat)-4*p*(1-p)*(5+i%7)+p*p*(hit>=0?14:3));
      chip.alpha=1-p;
    });
  }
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
        if(building?.row === row && building.parts) finishBuild();
        row.loaded=key;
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
  const steps = Array.from({length:8},(_,i)=>texture(window.tabbyFrame("walk",i)));
  const crouch = texture(window.tabbyFrame("curl",0));
  const footprint = pixel(front,0,115,16,2,0x38243b);
  footprint.alpha=.32;
  const cat = sprite(front,steps[0]);
  cat.anchor.set(.5,1);
  const path = glow(front, 0, 115, 23, 4, 0xffd488);

  const petFrames=Array.from({length:6},(_,i)=>texture(window.tabbyFrame("pet",i)));
  const catKey=document.createElement("button");
  catKey.className="mapCat";
  catKey.type="button";
  catKey.setAttribute("aria-label",document.documentElement.lang==="en"?"Pet the cat":"Погладить кота");
  town.append(catKey);
  let catX=104, direction=1, stride=0, previous=0, waitUntil=0, petUntil=0, catTimer, cursor;
  listen(town,"pointermove",e=>{
    if(e.pointerType!=="touch")cursor={x:e.clientX,y:e.clientY};
  });
  listen(town,"pointerleave",()=>{cursor=null});
  listen(catKey,"click",e=>{
    e.stopPropagation();
    const now=performance.now();
    if(now<petUntil)return;
    petUntil=now+1650;
    cursor=null;
    catKey.dispatchEvent(new CustomEvent("bip-purr",{bubbles:true}));
    clearTimeout(catTimer);
    catTimer=setTimeout(invalidate,1660);
    invalidate();
  });
  function walkCat(now){
    const still=reduce.matches||!state.effects, pet=now<petUntil;
    const dt=Math.min(.09,(now-previous)/1000);
    previous=now;
    if(!still&&!pet&&now>=waitUntil){
      const ahead=cursor?((cursor.x-ox)/scale-catX)*direction:Infinity;
      const blocked=cursor && Math.abs((cursor.y+town.scrollTop-oy)/scale-109)<11 &&
        ahead>1 && ahead<19 && (direction>0?catX>64:catX<336);
      if(blocked || (direction<0?catX<=44:catX>=356)){
        direction*=-1;
        waitUntil=now+270;
      }else{
        catX+=direction*dt*21;
        stride+=dt*10;
      }
    }
    const jump=still||pet?0:Math.max(0,1-((catX-200)/10)**2);
    cat.texture=pet?petFrames[still?5:Math.min(5,Math.floor((now-petUntil+1650)/100))]:
      still?crouch:jump>0?steps[2]:steps[Math.floor(stride)%8];
    cat.x=Math.round(catX);
    cat.y=116-Math.round(7*jump);
    cat.scale.set(-.7*direction,.7);
    footprint.x=cat.x-8;
    footprint.alpha=.32-.18*jump;
    catKey.style.transform="translate("+Math.round(ox+cat.x*scale)+"px,"+Math.round(oy+cat.y*scale)+"px) translate(-50%,-100%)";
  }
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
    catKey.style.width=28*scale+"px";
    catKey.style.height=18*scale+"px";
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
    front.visible = true;
    path.visible=state.effects;
    flakes.forEach((s, i) => {
      s.visible=state.effects;
      const v = (i * 0.382 + t * (0.035 + (i % 6) * 0.009)) % 1;
      s.x = Math.round(((i * 73.817) % 400) + Math.sin(t + i) * 2 + v * 7);
      s.y = Math.round(winter ? -45 + v * 165 : 75 + v * 41);
      s.alpha = (0.55 + 0.33 * Math.sin(t + i)) * Math.sin(v * Math.PI);
    });
    walkCat(performance.now());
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
    finishBuild();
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
    assemble(now);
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
    if (document.hidden) {finishBuild();stop();}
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
      finishBuild();
      studio.classList.remove("pixi-away");
      disposed = true;
      stop();
      visibility.disconnect();
      changes.disconnect();
      size.disconnect();
      state.inTown = false;
      town.classList.remove("pixi-town");
      clearTimeout(catTimer);catKey.remove();
      map.destroy({ children: true });

      for (const t of textures) t.destroy(true);
    },
  };
};
