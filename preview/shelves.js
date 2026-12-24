(() => {
  const root = $("cabin"),
    studio = root.querySelector(".studio"),
    wall = studio.querySelector(".timber");
  const track = document.createElement("div");
  track.className = "tableTrack";
  track.tabIndex = 0;
  track.setAttribute("role", "region");
  track.setAttribute("aria-label", "Общий стол. Листай влево и вправо");
  studio.before(track);
  track.append(studio);
  const guides = document.createElement("div");
  guides.className = "rackGuides";
  guides.setAttribute("aria-hidden", "true");
  // Slots 0..7 retain the original outer positions. 8..11 are the centres.
  const rowOf = i => i < 8 ? Math.floor(i / 2) : i - 8;
  const rowSlots = row => [2*row,8+row,2*row+1];
  for(let i=0;i<12;i++){
    const row=rowOf(i),column=rowSlots(row).indexOf(i);
    const cell=document.createElement("i");
    cell.style.left="calc("+(row<2?"0px":"100% - var(--edgeWidth)")+" + var(--edgeWidth) * "+column+" / 3)";
    cell.style.bottom=100-((row%2?77:40)/92)*100+"%";
    guides.append(cell);
  }
  studio.append(guides);
  const cells = [...guides.children];
  function slots() {
    const d = layout(me.room);
    return (d.slots ??= []);
  }
  let landing;
  function put(id, index, plan) {
    if(index!=null){
      const held=studio.querySelector(".movingProp")||document.getElementById("toyGhost");
      if(held) landing={id,room:me.room,box:held.getBoundingClientRect(),at:performance.now()};
    }
    const a = slots();
    for (let i = 0; i < a.length; i++) if (a[i] === id) a[i] = null;
    if(id===110){layout(me.room).boardTable=index==null;if(index!=null)index=rowOf(index)*2;}
    const d=layout(me.room);
    const obj=d.objects.find(o=>o.id===id);
    if(obj)delete obj.rackX;
    if(index==null)return;
    insert(d,id,index);
    if(plan?.held===id&&id!==110){
      for(const o of d.objects){
        const j=plan.ids.indexOf(o.id);
        if(j>=0&&rowSlots(plan.row).some(i=>a[i]===o.id))o.rackX=plan.anchors[j];
      }
    }
  }
  function reserved(index,id){
    const row=rowOf(index), a=slots(), d=layout(me.room);
    if(window.breakClockOccupies?.(row*2))return true;
    const board=a.indexOf(110);
    if(id===110)return rowSlots(row).some(i=>a[i]!=null&&a[i]!==110);
    if(board>=0 ? rowOf(board)===row : row===1&&!d.boardTable&&d.objects.some(o=>o.id===110))return true;
    return a[index]!=null&&a[index]!==id;
  }
  let preview;
  // Resolve contacts along the shelf, keeping the held item under the pointer
  // until the chain of neighbours reaches an end stop.
  function arrange(row, d, scale, held, x) {
    const keys=rowSlots(row), r=cells[keys[0]].getBoundingClientRect();
    const length=r.width*3;
    const ids=keys.map(i=>d.slots[i]).filter(id=>id!=null&&id!==held);
    const n=ids.length+(held!=null?1:0);
    const width=Math.min(length*.97/n,r.height*1.35,(held===110||ids.includes(110)?110:62)*scale);
    const gap=Math.min(length/n,width+2*scale);
    const clamp=(v,l,h)=>Math.max(l,Math.min(h,v));
    const centers=ids.map((id,k)=>{
      const anchor=d.objects.find(o=>o.id===id)?.rackX;
      const fallback=id===110 ? .5:ids.length===1?[.25,.5,.75][keys.indexOf(d.slots.indexOf(id))]:(k+.5)/ids.length;
      return length*(Number.isFinite(anchor)?anchor/100:fallback);
    });
    let index;
    if(held!=null){
      const offset=x-r.left;
      const rank=centers.filter(c=>c<offset).length;
      index=keys[clamp(Math.floor(offset/r.width),rank,3-n+rank)];
      if(n===2){
        const other=keys.indexOf(d.slots.indexOf(ids[0]));
        if(rank?keys.indexOf(index)<=other:keys.indexOf(index)>=other)index=keys[rank?2:0];
      }
      ids.splice(rank,0,held);
      centers.splice(rank,0,held===110?length/2:offset);
      centers[rank]=clamp(centers[rank],width/2+rank*gap,length-width/2-(n-1-rank)*gap);
      for(let j=rank-1;j>=0;j--)centers[j]=Math.min(centers[j],centers[j+1]-gap);
    }
    for(let j=0;j<n;j++){
      centers[j]=clamp(centers[j],j?centers[j-1]+gap:width/2,length-width/2-(n-1-j)*gap);
    }
    return {row,index,width,held,ids,anchors:centers.map(c=>100*c/length),centers:centers.map(c=>c+r.left)};
  }
  function insert(d,id,index){
    const keys=rowSlots(rowOf(index)), a=d.slots;
    if(a[index]!=null&&a[index]!==id){
      const k=keys.indexOf(index),free=keys.findIndex(i=>a[i]==null);
      if(free<0)return;
      const step=Math.sign(k-free);
      for(let j=free;j!==k;j+=step)a[keys[j]]=a[keys[j+step]];
    }
    a[index]=id;
  }
  function hover(e,id){
    const d=layout(me.room);
    slots();
    for(let row=0;row<4;row++){
      const r=cells[row*2].getBoundingClientRect();
      if(!r.width||e.clientX<r.left-4||e.clientX>r.left+3*r.width+4||e.clientY<r.top-8||e.clientY>r.bottom+10)continue;
      if(!rowSlots(row).some(i=>!reserved(i,id)))continue;
      const scale=guides.getBoundingClientRect().width/guides.offsetWidth;
      preview=arrange(row,d,scale,id,e.clientX);
      place();
      return preview.index;
    }
    clear();return null;
  }
  function clear(){
    if(!preview)return;
    preview=null;place();
  }
  window.racks={put,hover,clear,insert,plan:()=>preview,freePair:i=>rowSlots(rowOf(i)).every(j=>!reserved(j,-1))};
  // Match the pixel wire in cabin.js, including mirrored repeats on wide desks.
  const hook=document.createElement("span");
  hook.className="printPeg";
  hook.hidden=true;
  guides.append(hook);
  function wirePoint(percent){
    const units=wall.viewBox.baseVal.width;
    const m=wall.getScreenCTM();
    if(!m||!units||!m.a)return;
    const x=units*percent/100;
    const y=Math.round(3+8*Math.abs(Math.sin(Math.floor(x)*Math.PI/80)))+.5;
    return {x:m.e+x*m.a,y:m.f+y*m.d};
  }
  function locate(el,point){
    const area=el.parentElement, r=area.getBoundingClientRect();
    if(!r.width||!r.height)return;
    el.style.setProperty("--peg-x",(point.x-r.left)*100/r.width+"%");
    el.style.setProperty("--peg-y",(point.y-r.top)*100/r.height+"%");
  }
  // Keep the saved anchor. On smaller screens nudge only the displayed
  // positions so returning to the original width restores the arrangement.
  function hangingPositions(skip){
    const photos=layout(me.room).objects.filter(o=>o.id!==skip&&Number.isFinite(o.wireX))
      .sort((a,b)=>a.wireX-b.wireX);
    const gap=Math.min(5800/studio.offsetWidth,100/Math.max(1,photos.length));
    const positions=new Map();
    let left=gap/2;
    photos.forEach((o,i)=>{
      const right=100-gap*(photos.length-i-.5);
      const x=Math.min(right,Math.max(left,o.wireX));
      positions.set(o.id,x);
      left=x+gap;
    });
    return positions;
  }
  let landingPrint;
  function clearWire(){hook.hidden=true}
  window.photoWire={target:()=>hook.target,land(id){landingPrint={id,room:me.room}},hover(e,id){
    clearWire();
    const r=wall.getBoundingClientRect();
    if(!r.width||e.clientX<r.left||e.clientX>r.right)return null;
    const at=(e.clientX-r.left)*100/r.width;
    const point=wirePoint(at);
    if(!point||Math.abs(e.clientY-point.y)>30)return null;
    const gap=58*100/studio.offsetWidth, edge=gap/2;
    const occupied=[...hangingPositions(id).values()];
    const candidates=[Math.max(edge,Math.min(100-edge,at)),...occupied.flatMap(x=>[x-gap,x+gap])];
    const x=candidates.filter(x=>x>=edge&&x<=100-edge&&occupied.every(v=>Math.abs(x-v)>=gap-.001))
      .sort((a,b)=>Math.abs(a-at)-Math.abs(b-at))[0];
    if(x==null||Math.abs(x-at)>gap*1.25)return null;
    const target=wirePoint(x);
    locate(hook,target);
    hook.target=target;
    hook.hidden=false;
    return x;
  }};
  for(const name of ["pointerup","pointercancel","blur"])window.addEventListener(name,clearWire,true);
  function place() {
    const tray = studio.querySelector(".deskTray");
    if (!tray) return;
    const a = slots(),
      d = layout(me.room);
    const rows = [];
    const hanging=hangingPositions();
    for (const el of tray.querySelectorAll(".placed,.tape")) {
      const id = el.matches(".tape")
        ? 6
        : d.objects[Number(el.dataset.object)]?.id;
      const obj=d.objects[Number(el.dataset.object)];
      if(Number.isFinite(obj?.wireX)&&el.matches(".printPhoto:not(.movingProp)")){
        const point=wirePoint(hanging.get(id));
        if(point)locate(el,point);
        if(landingPrint?.id===id&&landingPrint.room===me.room){el.classList.add("wireLanding");landingPrint=null}
        continue;
      }
      const i = a.indexOf(id);
      if(id===110)el.classList.toggle("onTable",i<0 && !!d.boardTable);
      if(i<0)el.classList.remove("onRack");
      if (i < 0 || i >= cells.length || el.matches(".movingProp")) continue;
      const r = cells[i].getBoundingClientRect(),
        area = el.parentNode.getBoundingClientRect();
      const scale = area.width / el.parentNode.offsetWidth;
      el.classList.add("onRack");
      const row=rowOf(i);
      const positions=rows[row]??=(preview?.row===row?preview:arrange(row,d,scale));
      const center=positions.centers[positions.ids.indexOf(id)];
      if(preview?.row===row)el.classList.add("rackShift");
      el.style.setProperty(
        "--rack-x",
        (center-area.left)/scale + "px",
      );
      el.style.setProperty("--rack-y", (r.bottom - area.top) / scale + "px");
      el.style.setProperty(
        "--rack-w",
        positions.width / scale + "px",
      );
      if(landing?.id===id&&landing.room===me.room){
        const {box,at}=landing;landing=null;
        if(performance.now()-at<300&&!matchMedia("(prefers-reduced-motion: reduce)").matches&&!document.documentElement.classList.contains("visuals-off")){
          const end=el.getBoundingClientRect();
          const dx=(box.left+box.width/2-end.left-end.width/2)/scale;
          const dy=(box.top+box.height/2-end.top-end.height/2)/scale;
          el.animate([{translate:dx+"px "+dy+"px"},{translate:"0px 0px"}],{duration:135,easing:"ease-out"});
        }
      }
    }
  }
  const brush =
    '<svg viewBox="0 0 18 16" aria-hidden="true" shape-rendering="crispEdges"><path fill="#412438" d="M0 0h18v16H0z"/><path fill="#ffce78" d="M1 1h16v13H1z"/><path fill="#6c78ac" d="M3 3h12v9H3z"/><path fill="#ffed96" d="M11 4h3v3h-3z"/><path fill="#3c6357" d="M3 10h2V8h2V6h2v2h2v2h1V9h3v3H3z"/><path fill="#89dfa7" d="M3 10h2V8h2V6h2v2H8v1H6v2H3z"/></svg>';
  const positions = new Map(),
    desks = $("desks"),
    sky = studio.querySelector(".nightView");
  const skyline = document.createElementNS(sky.namespaceURI, "g");
  skyline.id = "skyline";
  while (sky.firstChild) skyline.append(sky.firstChild);
  sky.append(skyline, $("moon") || skyline.querySelector("#moon"));
  let currentRoom = -1,
    previousWidth = 0;
  function repeat(target, id, units) {
    target.setAttribute("viewBox", "0 0 " + units + " 92");
    target.querySelectorAll("use").forEach((el) => el.remove());
    for (let i = 1; i < Math.ceil(units / 320); i++) {
      const part = document.createElementNS(target.namespaceURI, "use");
      part.setAttribute("href", "#" + id);
      part.setAttribute(
        "transform",
        i % 2
          ? "translate(" + (i + 1) * 320 + " 0) scale(-1 1)"
          : "translate(" + i * 320 + " 0)",
      );
      target.append(part);
    }
  }
  function resizeTable(n) {
    const viewport = track.clientWidth;
    if (!viewport) return;
    const edge = Math.min(146, Math.max(76, viewport * 0.1375));
    const stride =
      n > 4
        ? Math.max(155, Math.min(206, (viewport - edge) / 4.3))
        : viewport < 610
          ? 147
          : Math.max(158, Math.min(201, (viewport - edge * 2) / 4));
    const width = Math.max(viewport, Math.ceil(n * stride + edge * 2));
    const wide = width > viewport + 2;
    track.classList.toggle("long", wide);
    studio.style.width = width + "px";
    studio.style.setProperty("--edgeWidth", edge + "px");
    studio.style.setProperty("--stride", stride + "px");
    if (previousWidth !== width || studio.dataset.edge !== String(edge)) {
      const units = (44 * width) / edge;
      repeat(wall, "lights", units);
      // Shape the hit area around the wire, leaving the status bubbles free.
      const upper=[], lower=[];
      for(let x=0;x<units+4;x+=4){
        const y=3+8*Math.abs(Math.sin(x*Math.PI/80));
        const left=(x*100/units).toFixed(3)+"% ";
        upper.push(left+Math.max(0,(y-3)*5)+"%");
        lower.push(left+((y+8)*5)+"%");
      }
      studio.querySelector(".garlandSwitch").style.clipPath="polygon("+upper.concat(lower.reverse()).join(",")+")";
      repeat(sky, "skyline", units);
      $("wallRight").setAttribute(
        "transform",
        "translate(" + (units - 320) + " 0)",
      );
      previousWidth = width;
      studio.dataset.edge = edge;
    }
    if (currentRoom !== me.room) {
      currentRoom = me.room;
      track.scrollLeft = positions.get(me.room) || 0;
    }
    track.setAttribute("aria-label", "Общий стол · " + n + " чел.");
  }
  new ResizeObserver(() => {
    resizeTable(desks.children.length);
    place();
  }).observe(track);
  track.addEventListener(
    "scroll",
    () => {
      positions.set(currentRoom, track.scrollLeft);
      studio.querySelector(".view")?.style.setProperty("--vistaScroll",track.scrollLeft+"px");

      if ($("chestBox") && !$("toyGhost"))
        document.querySelector(".foldChest")?.click();
    },
    { passive: true },
  );
  let pan = null,
    skip = false;
  track.addEventListener("pointerdown", (e) => {
    if (
      !track.classList.contains("long") ||
      e.button !== 0 ||
      e.pointerType === "touch" ||
      e.target.closest(".placed,.tape")
    )
      return;
    skip = false;
    pan = { id: e.pointerId, x: e.clientX, at: track.scrollLeft };
  });
  window.addEventListener("pointermove", (e) => {
    if (!pan || pan.id !== e.pointerId) return;
    const offset = pan.x - e.clientX;
    if (!pan.active && Math.abs(offset) < 5) return;
    if (!pan.active) {
      track.setPointerCapture(e.pointerId);
      track.classList.add("panning");
      pan.active = true;
    }
    track.scrollLeft = pan.at + offset;
  });
  function end(e) {
    if (!pan || e.pointerId !== pan.id) return;
    skip = pan.active;
    pan = null;
    track.classList.remove("panning");
    setTimeout(() => (skip = false), 0);
  }
  window.addEventListener("pointerup", end, true);
  window.addEventListener("pointercancel", end, true);
  track.addEventListener(
    "click",
    (e) => {
      if (skip) {
        e.preventDefault();
        e.stopImmediatePropagation();
      }
    },
    true,
  );
  track.addEventListener(
    "wheel",
    (e) => {
      if (
        e.ctrlKey ||
        !track.classList.contains("long") ||
        Math.abs(e.deltaX) > Math.abs(e.deltaY)
      )
        return;
      const before = track.scrollLeft;
      track.scrollLeft += e.deltaY * (e.deltaMode === 1 ? 20 : 1);
      if (before !== track.scrollLeft) e.preventDefault();
    },
    { passive: false },
  );
  let frame = 0;
  const cancelSlide = () => {
    cancelAnimationFrame(frame);
    frame = 0;
  };
  window.slideProp = (e) => {
    if (!e.isTrusted || !track.classList.contains("long")) return;
    cancelSlide();
    const rect = track.getBoundingClientRect(),
      x = e.clientX;
    const speed = x < rect.left + 40 ? -12 : x > rect.right - 40 ? 12 : 0;
    if (!speed) return;
    function tick() {
      if (!e.target.isConnected) return;
      const before = track.scrollLeft;
      track.scrollLeft += speed;
      if (before === track.scrollLeft) return;
      e.target.dispatchEvent(
        new PointerEvent("pointermove", {
          pointerId: e.pointerId,
          clientX: e.clientX,
          clientY: e.clientY,
          bubbles: true,
          buttons: 1,
        }),
      );
      frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
  };
  for (const name of ["pointerup", "pointercancel", "blur"])
    window.addEventListener(name, cancelSlide, true);

  function refresh() {
    const n = $("desks").children.length;
    for (const text of $("desks").querySelectorAll("small")) {
      text.classList.toggle("ordinary", text.textContent === "За компьютером");
      text.parentElement.querySelector("b").title = text.textContent;
    }
    resizeTable(n);
    const btn = studio.querySelector(".skyEdit");
    if (btn && !btn.dataset.pixel) {
      btn.dataset.pixel = "1";
      btn.innerHTML = brush;
    }
    place();
  }
  new MutationObserver(refresh).observe(studio, { childList: true });
  new MutationObserver(refresh).observe($("desks"), { childList: true });
  new ResizeObserver(place).observe(wall);
  window.addEventListener("resize", place);
  document.addEventListener("pointercancel", clear);
  refresh();
  const map = window.bipMap;
  const switcher = document.createElement("button");
  switcher.className = "bareKey";
  switcher.id = "fullHouse";
  switcher.textContent = "Комната на 15 человек";
  $("townExtras").append(switcher);
  let saved = null;
  const names = [
    "Лера",
    "Саша",
    "Аня",
    "Егор",
    "Даша",
    "Кирилл",
    "Юля",
    "Матвей",
    "Марат",
    "Вера",
    "Илья",
    "Александра",
    "Рома",
    "Женя",
  ];
  const states = [
    "open",
    "focus",
    "meeting",
    "open",
    "open",
    "dnd",
    "open",
    "open",
    "open",
    "meeting",
    "focus",
    "open",
    "open",
    "open",
  ];
  const labels = [
    "Рисую",
    "Пишу код",
    "Созвон",
    "Кофе",
    "Слушаю",
    "Перерыв",
    "На волне",
    "Релиз",
    "Обедаю",
    "На встрече",
    "Думаю",
    "Есть идея",
    "Рисую",
    "В потоке",
  ];
  const marks = [
    "✨",
    "💻",
    "📞",
    "☕",
    "🎧",
    "☕",
    "🎧",
    "🚀",
    "🍕",
    "📞",
    "💻",
    "💡",
    "✨",
    "🎧",
  ];
  function toggle() {
    if (!saved) {
      saved = map.members.slice();
      const group = names.map((name, i) => ({
        name,
        emoji: marks[i],
        text: labels[i],
        room: 0,
        color: [
          "#c7b4ee",
          "#98d5ca",
          "#ef997b",
          "#9dbdf3",
          "#f7a9c5",
          "#ead490",
        ][i % 6],
        mode: states[i],
        away: [3, 8, 12].includes(i),
        onBreak: i === 8,
        receiveAway: i === 3,
      }));
      map.members.splice(0, map.members.length, ...group);
      switcher.textContent = "Вернуть обычную избу";
    } else {
      map.members.splice(0, map.members.length, ...saved);
      saved = null;
      switcher.textContent = "Комната на 15 человек";
    }
    map.home();
    map.select(0);
    map.enter(false);
  }
  switcher.onclick = toggle;
  window.openLongTable = () => {
    $("prologue").hidden = true;
    $("town").inert = false;
    if (saved) {
      map.home();
      map.select(0);
      map.enter(false);
    } else toggle();
  };
  $("menuMap").addEventListener("click", () => {
    saved = null;
    switcher.textContent = "Попробовать 15 человек";
  });
  if (
    location.hash === "#crowd" ||
    document.documentElement.hasAttribute("data-crowd")
  ) {
    $("prologue").hidden = true;
    $("town").inert = false;
    toggle();
  }
})();
