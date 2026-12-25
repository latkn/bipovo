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
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  // The aerial unfolds once, then pulses on the existing voice meter redraws.
  function antenna(){
    const root=new PIXI.Container(), mast=new PIXI.Container();
    const base=new PIXI.Graphics();
    base.rect(-7,-5,14,7).rect(-4,-8,8,4).fill(0x231c39);
    base.rect(-5,-3,10,3).fill(0xfaa358).rect(-3,-6,6,3).fill(0xffdf8b);
    const rod=new PIXI.Graphics();
    for(let i=0;i<6;i++)rod.rect(i*2-3,-8-i*3,6,5);
    rod.fill(0x211c39);
    for(let i=0;i<6;i++)rod.rect(i*2-1,-7-i*3,2,4);
    rod.fill(0xbde3f8);
    const tip=new PIXI.Graphics();
    tip.rect(-6,-4,12,8).rect(-4,-6,8,12).fill(0x221b36);
    tip.rect(-4,-3,8,6).rect(-3,-4,6,8).fill(0xff705f);
    tip.rect(-2,-3,4,5).fill(0xffdc77).rect(-2,-3,2,2).fill(0xffffff);
    tip.position.set(11,-24);
    const waves=[];
    for(let j=0;j<2;j++){
      const arc=new PIXI.Graphics();
      const x=8+j*6, h=4+j*3;
      for(const d of [-1,1]){
        const left=d*x-(d<0?3:0);
        arc.rect(left,-h,3,2*h);
        for(const y of [-h-2,h])arc.rect(left-d*2,y,3,2);
      }
      arc.fill(j?0xffde86:0x9dffe2);
      arc.position.copyFrom(tip.position);
      waves.push(arc);
    }
    mast.addChild(rod,tip,...waves);
    root.addChild(mast,base);
    root.visible=false;
    cast.addChild(root);
    return {root,mast,tip,waves,start:performance.now()};
  }
  function listenerFace(){
    const root=new PIXI.Container(), eyes=new PIXI.Graphics();
    const smile=new PIXI.Graphics();
    for(const x of [-12,12]){
      eyes.rect(x-3,-4,6,8).rect(x-2,-5,4,10).fill(0x9af8d4);
      eyes.rect(x-2,-4,3,3).fill(0xfffeed);
    }
    smile.rect(-19,4,7,3).rect(12,4,7,3).fill(0xffac94);
    smile.rect(-5,5,3,3).rect(2,5,3,3).rect(-3,7,6,3).fill(0xacffda);
    root.addChild(smile,eyes);
    root.visible=false;
    cast.addChild(root);
    return {root,eyes,blinkAt:1000+Math.random()*2400};
  }
  function listenPose(actor,m,side=0){
    const {root,mast,tip,waves,start}=actor.receiver;
    const animated=state.effects&&!reduced.matches;
    const age=animated?performance.now()-start:400;
    const p=Math.min(1,age/340);
    const spring=1+2.7*(p-1)**3+1.7*(p-1)**2;
    const baseX=side<0?31:93;
    root.position.set((m.e+baseX*m.a+12*m.c-origin.left)*sx,(m.f+baseX*m.b+12*m.d-origin.top)*sy);
    root.rotation=actor.sprite.rotation;
    root.scale.set((side||1)*Math.hypot(m.a,m.b)*sx,Math.hypot(m.c,m.d)*sy);
    const face=actor.listener;
    if(face){
      const {eyes}=face;
      const x=62+side*3, y=40+Math.round(2*(1-spring));
      face.root.position.set((m.e+x*m.a+y*m.c-origin.left)*sx,(m.f+x*m.b+y*m.d-origin.top)*sy);
      face.root.rotation=root.rotation;
      face.root.scale.set(Math.abs(root.scale.x),root.scale.y);
      face.root.alpha=root.alpha;
      const blink=animated?(age-face.blinkAt)%3400:-1;
      eyes.scale.y=blink>=0 && blink<150 ? .23 : 1;
      eyes.position.set(side,-3);
    }
    root.alpha=actor.sprite.alpha;
    mast.scale.set(Math.max(.05,spring));
    mast.rotation=animated ? .12*Math.sin(p*8)*(1-p):0;
    const phase=age/145;
    tip.scale.set(animated?1+.12*Math.cos(phase):1);
    waves.forEach((wave,i)=>{
      const pulse=animated?(1+Math.cos(phase+i*2.1))/2:1;
      wave.alpha=Math.max(0,2*p-1)*(.18+.82*pulse);
      wave.scale.set(.9+.12*pulse);
    });
    if(p<1)redraw();
  }
  function remove(el) {
    const actor = seats.get(el);
    seats.delete(el);
    el.classList.remove("pixi-actor");
    for (const meter of actor?.meters || []) meter.destroy();
    actor?.receiver?.root.destroy({children:true});
    actor?.listener?.root.destroy({children:true});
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
    const listening=copy.querySelector("svg > .reception");
    const listener=listening && copy.querySelector(".listenFace");
    if(listener)listener.remove();
    listening?.remove();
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
    if(listening)actor.receiver=antenna();
    if(listener)actor.listener=listenerFace();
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
  // Match the visible speaking face to active receivers, excluding standby.
  const signals=new PIXI.Container();
  signals.zIndex=14999;
  app.stage.addChild(signals);
  let signalTimer=0, started=0;
  // Stationary wavefronts light up in sequence, from the case to the antenna.
  function radioArc(){
    const arc=new PIXI.Graphics();
    for(const color of [0x272044,0x9dffe2]){
      const pad=color===0x272044?1:0;
      const pixel=(x,y,w,h)=>arc.rect(x-pad,y-pad,w+2*pad,h+2*pad);
      pixel(0,-5,3,10);
      for(const sign of [-1,1]){
        pixel(-2,sign>0?5:-9,3,4);
        pixel(-5,sign>0?9:-12,4,3);
        pixel(-8,sign>0?12:-14,4,2);
      }
      arc.fill(color);
    }
    signals.addChild(arc);
    return arc;
  }
  function radioSignals(sources,targets,row=[]){
    let used=0;
    const now=performance.now();
    for(const to of targets){
      if(sources.some(source=>source.el===to.el))continue;
      // Coalesce speakers by side. The voice meters still identify each speaker.
      const sides=new Set();
      for(const from of sources){
        if(from.local || to.self)sides.add(from.m.e<to.m.e?-1:1);
      }
      const actor=seats.get(to.el);
      const side=sides.size===1?sides.values().next().value:0;
      if(actor?.receiver && actor.sprite.visible)listenPose(actor,to.m,side);
      for(const dir of sides){
        const adjacent=row[row.indexOf(to.m)+dir];
        if(!adjacent)continue;
        if(!started)started=now;
        const mast=dir===(side||1);
        const x0=to.m.e+(dir>0?110:mast?14:32)*to.m.a;
        const y0=to.m.f-12*to.m.d;
        const x1=adjacent.e+(dir>0?36:88)*adjacent.a;
        const y1=adjacent.f-10*adjacent.d;
        const k=Math.max(.75,Math.min(1.6,to.m.a*sx));
        const span=Math.abs(x1-x0)*sx;
        const count=Math.max(3,Math.min(9,Math.round(span/(26*k))));
        const age=now-started;
        for(let j=0;j<count;j++){
          const t=(j+1)/(count+1);
          const arc=signals.children[used++]||radioArc();
          const phase=age/1280-t*.58;
          const pulse=phase<0?0:Math.sin(Math.PI*(phase%1))**2;
          const size=Math.min(k,span/(14*(count+1)))*(.66+.54*t);
          arc.visible=true;
          arc.position.set(Math.round((x0+(x1-x0)*t-origin.left)*sx),
            Math.round((y0+(y1-y0)*t-origin.top)*sy));
          arc.scale.set(dir*size,size);
          arc.alpha=Math.min(1,age/180)*(.26+.74*pulse);
        }
      }
    }
    for(let i=used;i<signals.children.length;i++)signals.children[i].visible=false;
    if(!used){
      clearTimeout(signalTimer);
      signalTimer=started=0;
    }else if(started&&!signalTimer){
      signalTimer=setTimeout(()=>{signalTimer=0;redraw()},33);
    }
  }
  function update() {
    space();
    const current = new Set(studio.querySelectorAll("#desks svg.machine"));
    for (const el of seats.keys()) if (!current.has(el)) remove(el);
    const sources=[], targets=[], row=[];
    const animate=state.effects&&!reduced.matches && !state.paused && !state.inTown && !document.hidden;
    for (const el of current) {
      const m = el.getScreenCTM();
      const visible = !!m && !!el.getClientRects().length;
      if(animate && visible){
        row.push(m);
        const voice=el.querySelector("[data-voice-id]");
        if(voice)sources.push({el,m,local:voice.dataset.voiceId==="__microphone"});
        if(!voice && el.querySelector("svg > .reception"))
          targets.push({el,m,self:!!el.closest(".seat").querySelector(".myDevice")});
      }
      // Animated SVG accessories keep their original renderer.
      if (el.querySelector(".teaSteam,.melonHelmet,.jackpotChain,.playCrown,.solePrint")) {
        if (seats.has(el)) remove(el);
        continue;
      }
      if (!seats.has(el)) void prepare(el);
      const sprite = seats.get(el)?.sprite;
      if (!sprite) continue;
      sprite.visible = visible;
      el.classList.toggle("pixi-actor", sprite.visible);
      const bars = el.querySelectorAll("[data-voice-id] .bar");
      seats.get(el).meters.forEach((meter, i) => {
        const bar = bars[i];
        meter.visible =
          sprite.visible && !!bar && !bar.closest('g[style*="display: none"]');
        if (!meter.visible) return;
        const b = bar.getBBox();
        position(meter, m, b.x, b.y + b.height / 2, 3, b.height);
      });
      const actor=seats.get(el);
      if(actor.receiver)actor.receiver.root.visible=sprite.visible;
      if(actor.listener)actor.listener.root.visible=sprite.visible;
      if (!sprite.visible) continue;
      position(sprite, m, 62, 49, 132, 106);
      sprite.alpha = Number(getComputedStyle(el.closest(".seat")).opacity);
      if(actor.receiver && (!animate || actor.meters.length))listenPose(actor,m);
      if (
        [el, el.closest(".seat")].some((node) =>
          node.getAnimations().some((a) => a.playState === "running"),
        )
      )
        redraw();
    }
    radioSignals(sources,targets,row.sort((a,b)=>a.e-b.e));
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
    radioSignals([],[]);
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
      clearTimeout(signalTimer);
      if (window.cabinActors === api) delete window.cabinActors;
      changes.disconnect();
      for (const el of seats.keys()) remove(el);
      impact?.destroy({ texture: true, textureSource: true });
      for (const t of icons.values()) t.destroy(true);
    },
  };
};
