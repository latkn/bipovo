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
function parcelArt(kind, flying=false) {
  if(kind===3)return art(101);
  if (kind === 1) return art(100);
  if(kind===0){
    // The bisector points along +X in flight. Tilt the folded dart on the desk.
    return '<svg class="toy paperDart" viewBox="0 0 32 26" shape-rendering="crispEdges" aria-hidden="true">'+
      '<g transform="rotate('+(flying?0:-26)+' 16 13)">'+
      '<path fill="#30243f" d="M1 2L31 12V14L1 24L6 15H3V11H6Z"/>'+
      '<path fill="#effaff" d="M4 5L28 13H10Z"/>'+
      '<path fill="#96cbe8" d="M4 5L10 13H14Z"/>'+
      '<path fill="#45628e" d="M6 12L27 13L6 14Z"/>'+
      '<path fill="#fffdf2" d="M4 21L11 14L28 13Z"/>'+
      '<path fill="#aed6ec" d="M4 21L28 13L10 17Z"/>'+
      '<path fill="#e56154" d="M8 7L11 8L14 12H12ZM8 18L11 15H14L11 17Z"/>'+
      '</g></svg>';
  }
  const star =
    '<path fill="#482339" d="M10 1h4v4h2v3h7v4h-3v3h-2v7h-5v-2h-2v2H6v-7H4v-3H1V8h7V5h2z"/><path fill="#ffce55" d="M11 3h2v4h2v3h6v1h-3v2h-2v6h-2v-2h-4v2H8v-6H6v-2H3v-1h6V7h2z"/><path fill="#fffbd0" d="M11 8h2v3h-3v-1h1z"/>';
  return (
    '<svg class="toy" shape-rendering="crispEdges" viewBox="0 0 24 24" aria-hidden="true">' +
    star +
    "</svg>"
  );
}
function launchParcel(el, id) {
  if (!el.isConnected) return;
  if (rooms.length < 2) {
    if(id!==101||el.style.visibility==="hidden")return;
    const table=document.querySelector(".tableTrack").getBoundingClientRect();
    const r=el.getBoundingClientRect();
    el.style.visibility="hidden";
    parade({parcel:3,roundTrip:true,x:(r.left+r.width/2-table.left)/table.width,
      y:(r.top+r.height/2-table.top)/table.height},false);
    return;
  }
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
    delete mushroom.magic;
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
  if (!$("town")?.hidden || document.hidden || document.documentElement.classList.contains("scene-paused") || $("popup").classList.contains("restFull"))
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
  const count = reduced ? 1 : [1, 5, 16, 1][k];
  const travel = incoming ? 3800 : 1950;
  for (let i = 0; i < count; i++) {
    const bit = document.createElement("span");
    bit.innerHTML = parcelArt(k,true);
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
    }
    if (k === 2) bit.style.width = 14 + randomInt(20) + "px";
    area.append(bit);
    if(k===0){flyPlane(bit,area,m,incoming,right,reduced||!gameMotion());continue}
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
        easing: "linear",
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

function storeCrater(room){
  const day=dayKey();
  setTimeout(()=>{
    if(day!==dayKey())return;
    const x=.5;
    localStorage.setItem("bipovo.crater."+roomKey(room),JSON.stringify({day,x}));
    if(me.room===room)paintCrater();
  },5900);
}
function sinkIntoCrater(id,node){
  if(isPrint(library[id-8])&&!ownsPrint(id))return false;
  const hole=document.querySelector(".playmat .crater");
  if(!hole)return false;
  const h=hole.getBoundingClientRect(), r=node.getBoundingClientRect();
  const dx=h.left+h.width/2-r.left-r.width/2;
  const dy=h.top+h.height/2-r.top-r.height/2;
  if(!h.width||!h.height||Math.hypot(dx/(h.width*.4),dy/(h.height*.44))>1)return false;
  return discardToy(id,node,h,"tumble");
}
function discardToy(id,node,target,cue="discard"){
  const r=node.getBoundingClientRect();
  const dx=target.left+target.width/2-r.left-r.width/2;
  const dy=target.top+target.height/2-r.top-r.height/2;
  if(roomTools.includes(id)||node.matches(".inGame")){
    window.racks?.clear();
    renderDecor();
    const restored=id===6?document.querySelector(".tape"):document.querySelector('.placed[data-prop="'+id+'"]');
    if(gameMotion())restored?.animate([{translate:"0 0"},{translate:"0 -7px"},{translate:"0 0"}],220);
    notice("Не пролезает!");
    return true;
  }
  const d=layout(me.room);
  const item=d.objects.find(o=>o.id===id);
  if(!item&&!stock().includes(id))return false;
  window.playCabinEffect?.(cue);
  const art=node.querySelector("svg,img");
  if(art&&gameMotion()){
    const ghost=art.cloneNode(true);
    ghost.classList.add("sinkingToy");
    ghost.style.cssText="position:fixed;pointer-events:none;z-index:7801;left:"+r.left+"px;top:"+r.top+"px;width:"+r.width+"px;height:"+r.height+"px";
    document.body.append(ghost);
    ghost.animate([
      {transform:"translate(0,0) scale(1)"},
      {transform:"translate("+dx+"px,"+(dy-6)+"px) scale(.8) rotate(-12deg)",offset:.35},
      {transform:"translate("+dx+"px,"+(dy+6)+"px) scale(.12) rotate(35deg)",opacity:0}
    ],{duration:420,easing:"ease-in"}).onfinish=()=>ghost.remove();
  }
  // Only the placed copy is consumed. Prints are already single-use.
  if(!isPrint(library[id-8])&&!(d.spent??=[]).includes(id))d.spent.push(id);
  if(item)returnToChest(d.objects.indexOf(item));
  else {saveRooms();renderDecor()}
  return true;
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
  hole.style.top="65%";
  hole.innerHTML='<svg viewBox="0 0 36 14" shape-rendering="crispEdges"><path fill="#da915d" d="M1 6h4V4h6V2h15v2h5v2h4v4h-5v2h-6v2H11v-2H5v-2H1z"/><path fill="#482339" d="M1 5h5V3h5V1h14v2h6v2h4v4h-6v2h-7v1H11v-2H6V8H1z"/><path fill="#1e162b" d="M6 7h3V5h5V4h10v2h5v3h-7v2H12V9H6z"/></svg>';
  table.querySelector(".playmat")?.prepend(hole);
}
// The SVG points along +X. Motion Path rotates that axis onto the tangent,
// including through the final dive, independently of the playback speed.
function flyPlane(bit,area,m,incoming,right,reduced){
  const w=area.clientWidth,h=area.clientHeight;
  const mat=document.querySelector(".playmat").getBoundingClientRect();
  const r=area.getBoundingClientRect();
  const sign=right?1:-1;
  const x=incoming?(right?-32:w+32):m.x*w;
  const y=incoming?h*.22:m.y*h;
  const targetX=incoming?mat.left-r.left+mat.width*.5:(right?w+32:-32);
  const targetY=incoming?mat.top-r.top+mat.height*.65:h*.19;
  const dx=targetX-x;
  const curve=incoming
    ? [x+dx*.42,h*.08,targetX-sign*42,h*.25]
    : [x+dx*.2,Math.max(28,y-230),x+dx*.65,h*.38];
  bit.className="paperPlane";
  bit.style.offsetPath='path("M '+x+' '+y+' C '+curve.join(" ")+' '+targetX+' '+targetY+'")';
  bit.style.offsetRotate="auto";
  if(!right)bit.firstElementChild.style.scale="1 -1";
  if(reduced)bit.hidden=true;
  const motion=bit.animate([{offsetDistance:"0%"},{offsetDistance:"100%"}],{
    duration:incoming?2600:1950,easing:incoming?"cubic-bezier(.27,.34,.64,.41)":"ease-out",fill:"both"
  });
  const room=me.room;
  motion.onfinish=()=>{
    bit.remove();
    if(!incoming||!area.isConnected||room!==me.room||!$("town").hidden)return;
    const hole=document.querySelector(".crater");
    const box=hole?.getBoundingClientRect();
    const burst=document.createElement("span");
    burst.className="planeImpact";
    burst.style.left=(box?box.left+box.width/2-r.left:targetX)+"px";
    burst.style.top=(box?box.top+box.height/2-r.top:targetY)+"px";
    burst.style.translate="-50% -50%";
    area.append(burst);
    if(!tx)toySound("thud");
    burst.innerHTML='<svg viewBox="0 0 24 24" shape-rendering="crispEdges"><path fill="#9e373a" d="M2 5h6V2h7v4h7v7h-3v7h-6v3H8v-4H3v-6H0V8h2z"/><path fill="#ff8638" d="M4 6h6V3h3v5h7v4h-3v6h-6v2H9v-4H5v-5H3V8h1z"/><path fill="#fff5a8" d="M10 7h3v3h4v3h-4v3h-3v-3H7v-3h3z"/></svg>';
    burst.animate(reduced?[{opacity:1},{opacity:0}]:[
      {scale:.5},{scale:2.6,offset:.34},{scale:2.1,opacity:0}
    ],450).onfinish=()=>burst.remove();
  };
}
