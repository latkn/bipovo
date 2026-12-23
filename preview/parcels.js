const postParams = new URLSearchParams(location.search);
const postLab = postParams.has("post");
const postTypes = ["Самолётик", "Парад утят", "Звездопад"];
const postCues = ["postPlane", "postDucks", "postStars"];
function isParcel(id) {
  return Number.isInteger(id) && id >= 1100 && id < 1484;
}
function parcelKind(id) {
  return (id - 1100) % 3;
}
function flockArt() {
  const duck = art(100).replace(/^<svg[^>]*>|<\/svg>$/g, "");
  return (
    '<svg class="toy" shape-rendering="crispEdges" viewBox="0 0 34 25" aria-hidden="true"><g transform="translate(6 -1) scale(.93)">' +
    duck +
    '</g><g transform="translate(18 9) scale(.82)">' +
    duck +
    '</g><g transform="translate(0 8)">' +
    duck +
    "</g></svg>"
  );
}
function parcelArt(kind) {
  if(kind===3)return art(101);
  if (kind === 1) return art(100);
  const plane =
    '<path fill="#35213e" d="M0 5h8V4h8V3h8v3h-2v3h-2v3h-2v3h-2v3h-3v-2h-3v2H8v2H6v-8H4v-2H2V8H0z"/><path fill="#fff3cf" d="M2 6h7V5h8V4h4v1h-3v1h-3v1h-3v1H9v1H6V8H4V7H2zM9 11h3V9h3V8h3V6h2v2h-2v3h-2v3h-2v2h-1v-2h-2v-2H9z"/><path fill="#88cddd" d="M7 11h2v2H8v3H7z"/>';
  const star =
    '<path fill="#482339" d="M10 1h4v4h2v3h7v4h-3v3h-2v7h-5v-2h-2v2H6v-7H4v-3H1V8h7V5h2z"/><path fill="#ffce55" d="M11 3h2v4h2v3h6v1h-3v2h-2v6h-2v-2h-4v2H8v-6H6v-2H3v-1h6V7h2z"/><path fill="#fffbd0" d="M11 8h2v3h-3v-1h1z"/>';
  return (
    '<svg class="toy" shape-rendering="crispEdges" viewBox="0 0 24 24" aria-hidden="true">' +
    (kind === 0 ? plane + bombPixels : star) +
    "</svg>"
  );
}
function launchParcel(el, id) {
  if (!el.isConnected || rooms.length < 2) return;
  const from = me.room;
  const others = rooms.map((_, i) => i).filter((i) => i !== from);
  const busy = others.filter((i) =>
    team.some((p) => p.room === i && !p.offline && !p.away && !stopped(p)),
  );
  const pool = busy.length ? busy : others;
  const to = pool[randomInt(pool.length)];
  const table = document.querySelector(".tableTrack").getBoundingClientRect();
  const r = el.getBoundingClientRect(),
    x = (r.left + r.width / 2 - table.left) / table.width;
  const m = {
    from,
    to,
    parcel: id===101 ? 3 : parcelKind(id),
    author: me.name,
    right: el.dataset.facing==="right",
    id,
    x,
    y: (r.top + r.height / 2 - table.top) / table.height,
  };
  if(id===101) m.pos=freeSpot(ensure(layout(to)),to);
  else if (!postLab) giveToy(id, -1);
  announceToy(id, true);
  const d = layout(from);
  d.objects = d.objects.filter((o) => o.id !== id);
  d.slots = d.slots?.map((i) => (i === id ? null : i));
  saveRooms();
  renderDecor();
  emit("parcel", m);
  deliverParcel(m);
  // Only the isolated preview camera follows the procession.
  if (postLab)
    setTimeout(() => {
      if (me.room === from && $("town")?.hidden && !$("popup").open)
        run("room:" + to);
    }, 3000);
}

function deliverParcel(m) {
  if (
    (m.id===101 ? m.parcel!==3 || !Number.isFinite(m.pos?.x) || !Number.isFinite(m.pos?.y) : !isParcel(m.id) || parcelKind(m.id)!==m.parcel) ||
    !rooms[m.from] ||
    !rooms[m.to] ||
    m.from === m.to ||
    !Number.isFinite(m.x) ||
    !Number.isFinite(m.y)
  )
    return;
  if(m.id===101){
    moveAcross(m.from,m.to,101,m.pos);
    const mushroom=layout(m.to).objects.find(o=>o.id===101);
    mushroom.magic=true;
    mushroom.arrives=Date.now()+3300;
    saveRooms();
    if(me.room===m.from) renderDecor();
    if(me.room===m.to)renderDecor();
  }
  if(m.parcel===0) storeCrater(m.to);
  if (me.room === m.from) parade(m, false);
  setTimeout(() => {
    if (me.room !== m.to) return;

    if(m.id===101) document.querySelector('.placed[data-prop="101"]')?.style.removeProperty("visibility");
    parade(m, true);
  }, 3300);
}
function parade(m, incoming) {
  if (!$("town")?.hidden || me.away || me.mode !== "open" || $("popup").open)
    return;
  const track = document.querySelector(".tableTrack"),
    chest = document.querySelector(".chest");
  if (!track || !chest) return;
  const r = track.getBoundingClientRect(),
    k = m.parcel;
  const area = document.createElement("div");
  area.className = incoming ? "parcelVisit" : "parcelDeparture";
  area.style.cssText =
    "left:" +
    r.left +
    "px;top:" +
    r.top +
    "px;width:" +
    r.width +
    "px;height:" +
    r.height +
    "px";
  if(k===1){
    const box=chest.getBoundingClientRect();
    // The procession passes behind the chest, including the lid.
    area.style.clipPath="inset(0 0 0 "+Math.max(0,box.right-r.left+2)+"px)";
  }
  document.body.append(area);
  if (!tx) toySound(k===3 ? "march" : incoming && k===1 ? "duckVisit" : postCues[k]);
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const w = r.width,
    h = r.height,
    base = chest.getBoundingClientRect().top - r.y + 12;
  const right = k===1 && typeof m.right==="boolean" ? m.right : m.x <= 0.5;
  const start = incoming ? (right ? -56 : w + 8) : m.x * w - 24;
  let end = right ? w + 10 : -56;
  let landing=base;
  if(incoming && k===3){
    const target=document.querySelector('.placed[data-prop="101"]');
    if(target){
      const box=target.getBoundingClientRect();
      end=box.left-r.left+box.width/2-41;
      landing=box.bottom-r.top-80;
      target.animate([{opacity:0},{opacity:0}],{duration:reduced?1500:3800});
    }
  }
  if(incoming && k===0)dropBomb(area,base,reduced);
  const count = reduced ? 1 : [1, 5, 16, 1][k];
  const travel = incoming ? 3800 : 1950;
  for (let i = 0; i < count; i++) {
    const bit = document.createElement("span");
    bit.innerHTML = parcelArt(k);
    if(k===0 && incoming)setTimeout(()=>{bit.innerHTML=parcelArt(0).replace(bombPixels,"")},1900);
    if(k===3){
      bit.className="walker";
      bit.style.width="82px";
      if(!incoming&&!reduced)bit.animate([{scale:".5"},{scale:"1"}],450);
    }
    if (k === 1) {
      bit.className = "waddler";
      bit.style.width = i ? "39px" : "49px";
      bit.firstElementChild.style.scale = right ? "-1 1" : "1";
      bit.style.animationDelay = -i * 0.067 + "s";
    } else if (!right && k === 0) bit.firstElementChild.style.scale = "-1 1";
    if (k === 2) bit.style.width = 14 + randomInt(20) + "px";
    area.append(bit);
    const x = randomInt(Math.max(1, w - 48));
    const top = incoming ? (k===3?landing:base) : m.y * h - 18;
    const pts =
      k === 1 || k===3
        ? Array.from({ length: incoming ? 41 : 23 }, (_, j) => {
            const f = j / (incoming ? 40 : 22);
            return [
              start + (end - start) * f,
              top +
                (landing - top) * Math.min(1, f * 3) - (k===3&&!incoming?42:0) +
                (i ? 7 : 0) -
                6 * (j % 2),
              j % 2 ? 7 : -6,
            ];
          })
        : k === 0
          ? [
              [start, top, -15],
              [start + (end - start) * 0.35, 50, -10],
              [start + (end - start) * 0.65, base * 0.67, 18],
              [end, 65, -25],
            ]
          : incoming
            ? [
                [x + 45, -40, 0],
                [x - 75, h, 180],
              ]
            : [
                [start, top, 0],
                [x, -50, 180],
              ];
    const frames = reduced
      ? [
          [w / 2 - 24, base, 0],
          [w / 2 - 24, base, 0],
        ]
      : pts;
    const motion=bit.animate(
      frames.map(([a, b, angle]) => ({
        transform:
          "translate(" + a + "px," + b + "px) rotate(" + angle + "deg)",
      })),
      {
        duration: reduced ? 1500 : k === 2 ? (incoming ? 2150 : 1250) : travel,
        delay: i * [0, 225, incoming ? 110 : 90, 0][k],
        fill: "forwards",
        easing: k === 0 ? "ease-in-out" : "linear",
      },
    );
    if(k===3&&incoming)motion.onfinish=()=>bit.remove();
  }
  const room = me.room;
  const watch = setInterval(() => {
    if (me.room !== room || !$("town")?.hidden || $("popup").open) {
      area.remove();
      clearInterval(watch);
    }
  }, 120);
  if (incoming)
    setTimeout(
      () => {
        if (!area.isConnected) return;
        const name = document.createElement("b");
        name.textContent = "Из «" + rooms[m.from] + "» · " + m.author;
        area.append(name);
      },
      reduced ? 650 : 2950,
    );
  setTimeout(
    () => {
      clearInterval(watch);
      area.remove();
    },
    incoming ? 5100 : 2950,
  );
}

const bombPixels='<path fill="#291c36" d="M12 17h2v-2h3v2h2v2h1v3h-2v2h-6v-2h-2v-3h2z"/><path fill="#697297" d="M12 19h2v-1h2v2h-2v2h-2z"/><path fill="#ff9940" d="M16 14h2v-2h2v2h2v2h-4v1h-2z"/>';
function storeCrater(room){
  const day=dayKey();
  setTimeout(()=>{
    if(day!==dayKey())return;
    const track=document.querySelector(".tableTrack");
    const table=track?.querySelector(".studio");
    const x=me.room===room&&table?.offsetWidth ? (track.scrollLeft+track.clientWidth/2)/table.offsetWidth : .5;
    localStorage.setItem("bipovo.crater."+roomKey(room),JSON.stringify({day,x}));
    if(me.room===room)paintCrater();
  },5900);
}
function paintCrater(){
  const table=document.querySelector(".tableTrack .studio");
  if(!table)return;
  table.querySelector(".crater")?.remove();
  const key="bipovo.crater."+roomKey(me.room);
  const mark=JSON.parse(localStorage.getItem(key)||"null");
  if(!mark)return;
  if(mark.day!==dayKey()){localStorage.removeItem(key);return}
  const hole=document.createElement("div");
  hole.className="crater";
  hole.style.left=mark.x*100+"%";
  const chest=document.querySelector(".chest");
  if(chest)hole.style.top=chest.getBoundingClientRect().top-table.getBoundingClientRect().top+27+"px";
  hole.innerHTML='<svg viewBox="0 0 36 14" shape-rendering="crispEdges"><path fill="#da915d" d="M1 6h4V4h6V2h15v2h5v2h4v4h-5v2h-6v2H11v-2H5v-2H1z"/><path fill="#482339" d="M1 5h5V3h5V1h14v2h6v2h4v4h-6v2h-7v1H11v-2H6V8H1z"/><path fill="#1e162b" d="M6 7h3V5h5V4h10v2h5v3h-7v2H12V9H6z"/></svg>';
  table.append(hole);
}
function dropBomb(area,base,reduced){
  const b=document.createElement("span");
  b.innerHTML='<svg viewBox="9 11 14 14" shape-rendering="crispEdges">'+bombPixels+'</svg>';
  b.style.cssText="width:31px;left:calc(50% - 15px);top:"+base+"px";
  area.append(b);
  b.animate([{transform:"translateY("+ (reduced?0:50-base*.66)+"px)"},{transform:"translateY(0)"}],{delay:1900,duration:700,fill:"backwards",easing:"ease-in"}).onfinish=()=>{
    if(!area.isConnected)return;
    if(!tx)toySound("thud");
    b.innerHTML='<svg viewBox="0 0 20 20"><path fill="#ff883c" d="M0 4l7 2 3-6 3 6 7-2-4 7 4 5-7-1-3 5-3-5-7 1 4-5z"/><path fill="#fff5a8" d="M5 10l5-5 5 5-5 5z"/></svg>';
    b.animate([{scale:"1",opacity:1},{scale:reduced?"1":"3",opacity:0}],400).onfinish=()=>b.remove();
  }
}
