const partyParams = new URLSearchParams(location.search);
const lab = partyParams.has("games");
let labType = 0,
  role = Number(partyParams.get("player") || 0),
  autoBots = !partyParams.has("manual");
const partyKey = () => "bipovo.party.v1." + scope();
let partyCache,
  shown = null,
  lastPanel = "",
  lastRoom = -1;
function games() {
  if (!partyCache) {
    try {
      partyCache = JSON.parse(localStorage.getItem(partyKey()));
    } catch {}
  }
  if (!partyCache || partyCache.day !== dayKey()) {
    partyCache = { day: dayKey(), rounds: {} };
    try {
      localStorage.removeItem(partyKey());
    } catch {}
  }
  return partyCache;
}
function partyStock() {
  const result = [],
    all = games().rounds,
    moves = allocations();
  for (let i = 0; i < rooms.length; i++) {
    const id = 700 + i;
    const round = all[id];
    if (round ? round.room === me.room && !["spent","done"].includes(round.phase)
              : (moves[id] ?? i) === me.room) result.push(id);
  }
  if ((new Date().getDay() === 5 || (lab && labType === 10)) && !all[melonId])
    result.unshift(melonId);
  return result;
}
const actor = () => (role < 0 ? null : team[role]?.name);
const whereGame = (id) =>
  document.querySelector('.placed[data-prop="' + id + '"]');
const gameLocked = (id) =>
  isParty(id) && (id === melonId || ["done","spent"].includes(games().rounds[id]?.phase));
function partySave() {
  try {
    localStorage.setItem(partyKey(), JSON.stringify(games()));
  } catch {}
  lastPanel = "";
  paintParty();
}
function partyLock(fn) {
  const go = () => {
    partyCache = null;
    fn();
  };
  if (navigator.locks) return navigator.locks.request(partyKey(), go);
  go();
}
function availableBots(room) {
  return autoBots
    ? team
        .filter(
          (p, i) =>
            i > 0 &&
            i !== role &&
            p.room === room &&
            !p.away &&
            !p.offline &&
            !stopped(p),
        )
        .map((p) => p.name)
    : [];
}
function seatName(g) {
  const name = actor(), key = team[role]?.id;
  if (!name || !key || !g?.seats) return name;
  if (g.seats["id_"+key]) return g.seats["id_"+key];
  let label = name;
  for (let i=2; g.players.includes(label); i++) label = name+" ("+i+")";
  return label;
}
function melonWaiting(g) {
  if (!g?.hits?.length) return false;
  return g.lastId != null ? g.lastId === team[role]?.id : g.hits.at(-1) === actor();
}
function participate(id, action, x, expected) {
  const room = me.room, key = team[role]?.id;
  partyLock(() => {
    const state = games(),
      all = state.rounds,
      t = Date.now();
    let g = all[id];
    const who = seatName(g);
    if (!who || !whereGame(id) || g?.phase === "spent" || g?.phase === "done")
      return;
    if (id === melonId) {
      if (melonWaiting(g) || (expected != null && expected !== (g?.rev ?? 0))) return;
      g ??= all[id] = {
        type: 10,
        phase: "fruit",
        hits: [],
        limit: team.some((p,i)=>i!==role && p.room===room && !p.offline) ? 2 + randomInt(3) : 1,
        rev: 0,
      };
      g.lastId = key ?? null;
      g.hits.push(who);
      g.next = t + 1450;
      if (g.hits.length >= g.limit) {
        state.crown = who;
        state.crownId = key ?? null;
        endParty(g, t, "Арбузный шлем!", [who]);
      }
    } else if (!g) {
      if (action !== "join" || !whereGame(id)) return;
      g = all[id] = makeParty(gameType(id), who, t);
      g.room = room;
      if (key) g.seats = { ["id_"+key]: who };
      if (gameList[g.type][2] === 1) beginRound(g, t);
    } else if (g.room !== room) return;
    else if (action === "join") {
      if (
        g.phase !== "wait" ||
        g.players.includes(who) ||
        g.players.length >= gameList[g.type][2] ||
        t >= g.until
      )
        return;
      g.players.push(who);
      if (key && g.seats) g.seats["id_"+key] = who;
      g.start ??= t + 2700;
      if (g.players.length === gameList[g.type][2]) beginRound(g, t);
    } else if (
      (g.rev !== expected && [0, 3, 5, 6, 7, 8, 11].includes(g.type)) ||
      !partyMove(g, who, x, t)
    )
      return;
    g.rev++;
    partySave();
  });
}
function partyDrop(id, room) {
  const d = ensure(layout(room));
  d.objects = d.objects.filter((o) => o.id !== id);
  d.slots = d.slots?.map((i) => (i === id ? null : i));
  if (room === me.room) {
    hideChest();
    renderDecor();
  }
  saveRooms();
}
function partyUpdate() {
  const now = Date.now(),
    state = games();
  if (
    !state.crown &&
    !shown &&
    !Object.keys(state.rounds).length &&
    !$("partyPanel") &&
    !document.querySelector(".melonHelmet")
  )
    return;
  for (const [key, g] of Object.entries(state.rounds)) {
    const id = Number(key);
    if (g.phase === "spent") continue;
    if (g.phase === "fruit") {
      if (now >= g.next && autoBots)
        partyLock(() => {
          const h = games().rounds[id];
          if (h?.phase !== "fruit" || now < h.next) return;
          const bot = team.find(
            (p, i) =>
              i !== role &&
              i > 0 &&
              !p.offline &&
              !p.away &&
              !stopped(p) &&
              p.name !== h.hits.at(-1),
          );
          if (!bot) {
            h.next = now + 4000;
            partySave();
            return;
          }
          h.lastId = bot.id ?? null;
          h.hits.push(bot.name);
          h.rev++;
          h.next = now + 1450;
          if (h.hits.length >= h.limit) {
            games().crown = bot.name;
            games().crownId = bot.id ?? null;
            endParty(h, now, "Арбузный шлем!", [bot.name]);
          }
          partySave();
        });
      continue;
    }
    if (g.phase === "done" && now < g.until) continue;
    if (
      g.phase !== "done" &&
      now <
        Math.min(
          g.until,
          g.start || Infinity,
          autoBots ? g.next : Infinity,
          g.flip || Infinity,
        )
    )
      continue;
    partyLock(() => {
      const records = games().rounds,
        round = records[id];
      if (!round || ["spent", "fruit"].includes(round.phase)) return;
      if (!partyTick(round, Date.now(), availableBots(round.room))) return;
      round.rev++;
      if (["return", "spent"].includes(round.phase)) {
        if (round.phase === "return") delete records[id];
        else records[id] = { phase: "spent" };
        if (id === melonId) rooms.forEach((_, i) => partyDrop(id, i));
        else partyDrop(id, round.room);
        shown = shown === id ? null : shown;
      }
      partySave();
    });
  }
  paintParty();
}
function armGame(el, id) {
  const g = games().rounds[id];
  el.classList.add("partyPiece");
  el.classList.toggle("fruitPiece", id === melonId);
  el.ariaLabel = gameList[gameType(id)][0];
  el.onclick = () => {
    lastRoom = me.room;
    if (
      id === melonId &&
      !melonWaiting(games().rounds[id]) &&
      actor()
    ) {
      shown = id;
      participate(id, "move", 0);
      return;
    }
    if (
      shown === id &&
      games().rounds[id] &&
      games().rounds[id].phase !== "wait"
    ) {
      shown = null;
      paintParty();
      return;
    }
    shown = id;
    lastPanel = "";
    paintParty();
    if (
      id !== melonId &&
      (!games().rounds[id] || games().rounds[id].phase === "wait") &&
      actor()
    )
      participate(id, "join");
  };
  if (g?.phase === "spent") el.hidden = true;
}
function gameButton(x, html, disabled = false, extra = "") {
  return (
    '<button type="button" class="' +
    extra +
    '" data-move="' +
    x +
    '" ' +
    (disabled ? "disabled" : "") +
    ">" +
    html +
    "</button>"
  );
}
const faces = ["Камень", "Ножницы", "Бумага"];
function boardGame(g, can, t) {
  const k = g.type,
    who = seatName(g),
    s = g.scores,
    done = g.phase === "done";
  const btn = (x, v, off = false, c = "") => gameButton(x, v, !can || off, c);
  const grid = (n, items) =>
    '<div class="gameGrid" style="--cols:' +
    n +
    '">' +
    items.join("") +
    "</div>";
  const action = (title, off = false) => btn(0, title, off, "gameKey");
  if (k === 11) {
    const mask = patches[g.order[Math.min(g.fixed, 4)]];
    let pixels = "";
    for (let y = 0; y < 5; y++)
      for (let x = 0; x < 7; x++) {
        const cut =
          x >= 2 &&
          x <= 4 &&
          y >= 1 &&
          y <= 3 &&
          mask[(y - 1) * 3 + x - 2] === "1";
        const smile =
          (y === 1 && (x === 1 || x === 5)) ||
          (y === 3 && x >= 2 && x <= 4) ||
          (y === 2 && (x === 1 || x === 5));
        pixels +=
          '<i class="' +
          (g.fixed === 5 ? (smile ? "bright" : "") : cut ? "" : "bright") +
          '"></i>';
      }
    const parts = g.options
      .map((v, i) =>
        btn(
          i,
          '<span class="patch">' +
            [...patches[v]]
              .map(
                (bit) =>
                  '<i class="' + (bit === "1" ? "bright" : "") + '"></i>',
              )
              .join("") +
            "</span>",
          g.miss === i,
          g.miss === i ? "wrong" : "",
        ),
      )
      .join("");
    return (
      '<div class="repairScreen">' +
      pixels +
      '</div><div class="repairInfo"><b>' +
      g.fixed +
      " / 5</b><span>Ошибки · " +
      g.errors +
      ' / 2</span></div><div class="patchKeys">' +
      parts +
      "</div>"
    );
  }
  if (k === 0)
    return grid(
      3,
      g.field.map((v, i) => btn(i, v, !!v, v === "X" ? "cross" : "circle")),
    );
  if (k === 1)
    return (
      '<div class="gameCenter">' +
      gameArt(1, s[who] ?? Object.values(s).at(-1) ?? 5) +
      "</div>" +
      action(who in s ? "Кости брошены" : "Бросить кубик", who in s)
    );
  if (k === 2)
    return grid(
      3,
      faces.map((v, i) =>
        btn(i, v, who in s, "gesture " + (s[who] === i ? "picked" : "")),
      ),
    );
  if (k === 3 || k === 5)
    return grid(
      g.field.length > 9 ? 5 : 3,
      g.field.map((v, i) =>
        btn(
          i,
          (v === "★" && k === 3 ? "✹" : v) ||
            (k === 5
              ? gameArt(5)
              : '<i class="wire" style="background:' +
                ["#ff727b", "#ffca64", "#60f4c2", "#bda4ff", "#5ccffa"][i % 5] +
                '"></i>'),
          !!v,
        ),
      ),
    );
  if (k === 4)
    return (
      '<div class="gameCenter pond ' +
      (t >= g.bite ? "bite" : "") +
      '">' +
      gameArt(4) +
      "</div>" +
      action(done ? "Улов!" : t < g.bite ? "Ждём…" : "Подсекай!", t < g.bite)
    );
  if (k === 6)
    return grid(
      3,
      Array.from({ length: 9 }, (_, i) =>
        btn(i, i === molePosition(g, t) ? gameArt(6) : "·", i !== molePosition(g, t)),
      ),
    );
  if (k === 7)
    return (
      '<div class="gameCenter balloon" style="--size:' +
      (42 + g.turn * 5) +
      'px">' +
      (done ? "✦" : gameArt(7)) +
      "</div>" +
      action("Надуть")
    );
  if (k === 8)
    return grid(
      4,
      g.field.map((v, i) =>
        btn(
          i,
          v || g.open.includes(i)
            ? gameArt([1, 4, 5, 6, 7, 9][g.cards[i]])
            : "?",
          !!v || !!g.flip || g.open.includes(i),
          v ? "matched" : "",
        ),
      ),
    );
  if (k === 9)
    return (
      g.players
        .map(
          (p) =>
            '<div class="frogLane"><b>' +
            esc(p) +
            '</b><div class="frogPath"><span style="left:' +
            (s[p] || 0) * 17 +
            '%">' +
            gameArt(9) +
            "</span></div></div>",
        )
        .join("") + action("Прыг!")
    );
  if (k === 10)
    return (
      '<div class="gameCenter melon">' +
      gameArt(10) +
      "</div>" +
      action(
        melonWaiting(g) ? "Ход соседа" : "Ударить!",
        melonWaiting(g),
      )
    );
}
function partyMarkup(g, t) {
  const k = g.type,
    who = seatName(g),
    players = g.players || [],
    turn = players[g.turn % players.length],
    done = g.phase === "done";
  const sequential = g.phase === "play" && takesTurns(k),
    joined = players.includes(who);
  const can =
    !done && who && (k === 10 || (joined && (!sequential || turn === who)));
  const names = players
    .map((p, i) => {
      let points = g.scores[p];
      if (points !== undefined && k === 2)
        points = done || p === who ? faces[points] : "✓";
      return (
        '<span class="' +
        (sequential && turn === p ? "current" : "") +
        '">' +
        (k === 0 && g.phase !== "wait" ? (i ? "O " : "X ") : "") +
        esc(p) +
        (points === undefined ? "" : " · " + points) +
        "</span>"
      );
    })
    .join("");
  if (done && k === 10)
    return (
      '<strong class="partyWin">' +
      esc(g.winners[0]) +
      " · Арбузный шлем!</strong>"
    );
  const head =
    '<div class="gameHead"><b>' +
    gameList[k][0] +
    '</b><time></time><button type="button" data-fold aria-label="Свернуть игру">×</button></div>';
  const desc = done
    ? g.message
    : k === 10
      ? melonWaiting(g) ? "Передай ход" : g.hits.length ? "Твой ход" : gameList[k][1]
      : g.phase === "wait"
        ? joined ? "Место за тобой до конца дня. Игру можно свернуть." : gameList[k][1]
        : !joined
          ? "Ты наблюдаешь"
          : sequential
            ? turn === who
              ? "Твой ход"
              : "Ходит " + turn
            : gameList[k][1];
  let body =
    '<div class="gameNames">' +
    names +
    '</div><div class="gameHint">' +
    esc(desc) +
    "</div>";
  if (g.phase === "wait") {
    if (g.start) body += "<small>Скоро начинаем</small>";
    if (!joined && who)
      body += gameButton(
        -1,
        players.length ? "Присоединиться" : "Сыграть",
        false,
        "gameKey",
      );
    else
      body +=
        '<div class="emptyPlayer">' +
        (g.start ? "Ещё можно присоединиться" : "+ Ждём второго игрока") +
        "</div>";
  } else {
    if (k === 10 && !done)
      body +=
        "<small>" +
        (g.hits.length
          ? "Ударили · " + g.hits.map(esc).join(", ")
          : "Пятничная забава") +
        "</small>";
    if (done)
      body +=
        '<strong class="partyWin">' +
        g.winners.map(esc).join(" · ") +
        "</strong>";
    body += boardGame(g, can, t);
  }
  return head + body;
}
function jackpotArt(){
      const links=Array.from({length:17},(_,i)=>{
        const x=22+5*i,y=71-Math.round(15*((i-8)/8)**2);
        const ring=i%2===0;
        return '<g transform="translate('+x+' '+y+')">'+
          (ring
            ? '<path fill="#482630" d="M-3-4h6v1h1v6H3v1h-6V3h-1v-6h1z"/><path fill="#ffb629" fill-rule="evenodd" d="M-3-3h6v6h-6zM-1-1v2h2v-2z"/><path fill="#fff5a2" d="M-3-3h5v1h-4v2h-1z"/>'
            : '<path fill="#482630" d="M-4-2h8v5h-8z"/><path fill="#ed8a12" d="M-4-1h8v3h-8z"/><path fill="#ffe661" d="M-4-1h8v2h-8z"/>')+'</g>';
      }).join("");
      return (
        '<g class="jackpotChain" stroke="none" pointer-events="none"><title>777</title>'+links+
        '<path fill="#472333" d="M59 73h6v2h4v11H55V75h4z"/>'+
        '<path fill="#ef8e11" d="M56 76h12v9H56z"/><path fill="#ffe45e" d="M57 76h10v7H57z"/>'+
        '<path fill="#a14a26" d="M59 77h6v2h-2v3h-2v-3h-2z"/></g>');
}
function flyJackpot(id,winner,award){
  const seat=team.filter(p=>p.room===me.room).findIndex(p=>(p.id??p.name)===winner);
  const target=document.querySelectorAll("#desks .seat")[seat]?.querySelector(".machine");
  const source=document.querySelector('.placed[data-prop="'+id+'"]');
  if(!source||!target)return false;
  const a=source.getBoundingClientRect(),b=target.getBoundingClientRect();
  if(!b.width)return false;
  const prize=document.createElement("div");
  prize.className="flyingJackpot";
  prize.setAttribute("aria-hidden","true");
  const size=b.width/124;
  const x=b.left+b.width/2,y=b.top+size*69;
  Object.assign(prize.style,{position:"fixed",pointerEvents:"none",zIndex:4000,
    left:(x-b.width/2)+"px",top:(y-size*24)+"px",width:b.width+"px",height:(48*size)+"px"});
  prize.innerHTML='<svg viewBox="0 45 124 48" width="100%" height="100%">'+jackpotArt()+'</svg>';
  document.body.append(prize);
  const dx=a.left+a.width/2-x,dy=a.top+a.height/2-y;
  const pose=(x,y,s,r)=>"translate("+x+"px,"+y+"px) scale("+s+") rotate("+r+"deg)";
  const flight=prize.animate([
    {transform:pose(dx,dy,.16,-32)},
    {transform:pose(dx*.85,dy*.54-52,.96,16),offset:.26},
    {transform:pose(dx*.34,-90,1.42,-9),offset:.54},
    {transform:pose(0,0,1.03,0),offset:.86},
    {transform:pose(0,-6,1,0),offset:.93},
    {transform:"none"}
  ],{duration:940,easing:"ease-in-out"});
  for(let i=0;i<10;i++){
    const star=document.createElement("i");
    Object.assign(star.style,{position:"absolute",background:i%2?"#ffcd32":"#fff7b2",
      left:(12+i*8)+"%",top:"50%",width:"12px",height:"12px",
      clipPath:"polygon(33% 0,67% 0,67% 33%,100% 33%,100% 67%,67% 67%,67% 100%,33% 100%,33% 67%,0 67%,0 33%,33% 33%)"});
    prize.append(star);
    star.animate([{transform:"scale(0)"},{transform:"translateY("+(i%2?25:-30)+"px)"},{transform:"translateY("+(i%2?37:-45)+"px) scale(0)"}],
      {delay:140+i*36,duration:450,fill:"both"});
  }
  // Finishing the prize cannot depend on a visible browser animation.
  flight.onfinish=flight.oncancel=()=>prize.remove();
  setTimeout(award,940);
  return true;
}
function awardJackpot(winner,day) {
  partyLock(()=>{
    const state=games();
    if(day!==dayKey() || state.jackpots?.includes(winner))return;
    (state.jackpots??=[]).push(winner);
    partySave();
  });
}
// The table and the seats can both be redrawn while the rind is in the air.
function launchRind(origin, helmet) {
  const target = helmet.getBoundingClientRect();
  if (!target.width || !origin.width) return;
  const layer = document.createElement("div");
  layer.className = "rindFlight";
  layer.setAttribute("aria-hidden", "true");
  document.body.append(layer);
  const x = origin.left + origin.width / 2, y = origin.top + origin.height * .57;
  const tx = target.left + target.width / 2, ty = target.top + target.height / 2;
  const side = tx < x ? -1 : 1;
  const size = origin.width;
  function place(node, cx, cy, w, h) {
    Object.assign(node.style, {position:"absolute",left:cx-w/2+"px",top:cy-h/2+"px",width:w+"px",height:h+"px"});
    layer.append(node);
    return node;
  }
  function burst(cx,cy,count,radius,delay) {
    for(let i=0;i<count;i++){
      const angle = i*2*Math.PI/count;
      const r = radius*(.65+(i%3)*.17);
      const bit = place(document.createElement("i"),cx,cy,i%2?5:7,i%2?7:5);
      bit.style.background = (delay ? ["#fff4a8","#9af368","#fffadb"] : ["#ff405e","#ff9c8b","#36203d","#94e45e"])[i%(delay?3:4)];
      const dx = Math.round(r*Math.cos(angle)), dy = Math.round(.7*r*Math.sin(angle));
      bit.animate([
        {opacity:0,transform:"scale(.2)"},
        {opacity:1,offset:.12},
        {opacity:1,transform:"translate("+dx+"px,"+(dy-18)+"px) rotate(90deg)",offset:.65},
        {opacity:0,transform:"translate("+Math.round(dx*1.25)+"px,"+(dy+12)+"px) scale(.3)"}
      ],{delay,duration:410+i%3*45,fill:"both"});
    }
  }
  for(const sign of [-1,1]){
    const slice=place(document.createElement("div"),x,y,size*.75,size*.75);
    slice.innerHTML=gameArt(12);
    slice.animate([0,.33,.72,1].map((p,i)=>({
      offset:p,opacity:i===3?0:1,
      transform:"translate("+sign*size*p+"px,"+[-4,-26,5,10][i]+"px) rotate("+sign*p*85+"deg) scaleX("+sign+") scale("+[.65,1,.75,.1][i]+")"
    })),{duration:480,fill:"both"});
  }
  burst(x,y,16,size,0);
  const cap=document.createElementNS("http://www.w3.org/2000/svg","svg");
  const box=helmet.getBBox();
  cap.setAttribute("viewBox",[box.x,box.y,box.width,box.height].join(" "));
  cap.setAttribute("shape-rendering","crispEdges");
  const art=helmet.cloneNode(true);
  art.removeAttribute("class");
  cap.append(art);
  place(cap,tx,ty,target.width,target.height);
  const apex = Math.max(target.height*.65,Math.min(y,ty)-Math.min(132,innerHeight*.19));
  const frames = Array.from({length:31},(_,i)=>{
    const p=i/30, q=1-p;
    const dx=(x-tx)*q+side*36*Math.sin(Math.PI*p);
    const dy=(y-ty)*q-4*p*q*((y+ty)/2-apex);
    const scale=1+(size/target.width*.7-1)*q*q+.14*Math.sin(Math.PI*p);
    return {transform:"translate("+dx+"px,"+dy+"px) rotate("+side*(p-1)*360+"deg) scale("+scale+")"};
  });
  const flight=cap.animate(frames,{delay:65,duration:740,fill:"both"});
  burst(tx,ty,12,target.width*.64,805);
  flight.onfinish=()=>{
    layer.classList.add("landed");
    cap.remove();
    const worn=document.querySelector("#desks .melonHelmet");
    worn?.animate([{translate:"0 0"},{translate:"0 5px"},{translate:"0 -4px"},{translate:"0 0"}],{duration:230});
  };
  setTimeout(()=>layer.remove(),1400);
}

let helmetAward;
function fitHelmet(origin) {
  const name = games().crown;
  const award = name && JSON.stringify([scope(),games().day,games().crownId ?? name]);
  const seats = [
    ...document.querySelectorAll("#desks .seat"),
    ...document.querySelectorAll("#mini .miniMe"),
  ];
  const members = team.filter((p) => p.room === me.room);
  seats.forEach((seat, i) => {
    const svg = seat.querySelector(".machine"),
      old = svg?.querySelector(".melonHelmet");
    const member=seat.matches(".miniMe")?me:members[i];
    const prize=svg?.querySelector(".jackpotChain");
    if(!member || !games().jackpots?.includes(member.id??member.name))prize?.remove();
    else if(svg&&!prize){
      svg.insertAdjacentHTML("beforeend",jackpotArt());

    }
    if (
      !name ||
      (games().crownId != null ? member?.id !== games().crownId : member?.name !== name)
    ) {
      old?.remove();
      return;
    }
    if (!svg || old) return;
    const animate = origin && helmetAward !== award && !seat.matches(".miniMe");
    if (!seat.matches(".miniMe")) helmetAward = award;
    svg.insertAdjacentHTML(
      "beforeend",
      '<g class="melonHelmet" stroke="none">' +
        '<path fill="#252036" d="M17 53V17h5v-6h7V6h9V1h12v-4h25v4h12v5h9v5h7v6h5v36H94V27H31v26z"/>' +
        '<path fill="#288557" d="M20 50V19h5v-6h7V8h9V3h12v-4h19v4h12v5h9v5h7v6h5v31h-8V24H28v26z"/>' +
        '<path fill="#8fda5c" d="M24 20v-6h9V9h9V5h6v5h-5v5h-6v5zm24 0v-6h4V6h4V1h5v7h-3v12zm20 0V9h-3V1h6v5h3v7h3v7zm17 0v-6h-5V8h5v3h7v4h5v5zM21 27h4v15h-4zm79 1h4v15h-4z"/>' +
        '<path fill="#fff5c3" d="M20 20h85v4H20z"/><path fill="#fc6462" d="M24 24h77v5H24z"/>' +
        '<path fill="#301e37" d="M30 25h3v3h-3zm16 0h3v3h-3zm15 0h3v3h-3zm15 0h3v3h-3zm15 0h3v3h-3zM28 29h69v2H28z"/>' +
        '<path fill="#d7fcb0" d="M34 10h6v3h-6zm8-5h7v3h-7z"/></g>',
    );
    if (animate) launchRind(origin,svg.querySelector(".melonHelmet"));
  });
}
// Compare visible state so one move sounds only once, including in spectator tabs.
const heardRounds = new Map();
function partyAudio(id, g) {
  if (!g || g.phase === "spent") {
    heardRounds.delete(id);
    return;
  }
  const signal = g.phase==="wait" ? "wait" : [g.phase, g.rev, g.type === 4 && Date.now() >= g.bite].join(
    "/",
  );
  if (heardRounds.get(id) === signal) return;
  heardRounds.set(id, signal);
  if (document.hidden || !$("town")?.hidden || tx || me.onBreak) return;
  if (g.phase === "fruit" && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
    for(const art of document.querySelectorAll(".fruitPiece .gameArt, #partyPanel .melon .gameArt")){
      art.animate([
        {rotate:"0deg",translate:"0 0"},{rotate:"-13deg",translate:"0 4px"},
        {rotate:"11deg",translate:"0 -5px"},{rotate:"-7deg",translate:"0 0"},
        {rotate:"4deg"},{rotate:"-2deg"},{rotate:"0deg",translate:"0 0"}
      ],{duration:620,easing:"ease-out"});
    }
  }
  if (g.phase === "done")
    toySound(
      g.type === 10
        ? "melonSplit"
        : g.type === 7
          ? "balloonPop"
          : g.type === 3
            ? "fusePop"
            : "roundWin",
    );
  else if (g.phase === "fruit") toySound("melonHit");
  else if (g.phase === "play")
    toySound(g.type === 11 && g.miss >= 0 ? "patchMiss" : "play" + g.type);
  else if (g.phase === "wait" && g.type!==10) toySound("play"+g.type);
}
function paintParty() {
  const records = games().rounds,
    t = Date.now();
  if (lastRoom !== me.room) {
    shown = null;
    lastRoom = me.room;
  }
  let origin;
  let el = whereGame(shown);
  for (const item of document.querySelectorAll(".partyPiece")) {
    const id = +item.dataset.prop,
      g = records[id];
    partyAudio(id, g);
    if (id !== melonId || g?.phase !== "done") item.hidden = g?.phase === "spent";
    if(id===melonId){
      const turn=g?.phase==="fruit" ? (melonWaiting(g)?"pass":"hit") : "";
      if(item.dataset.turn!==turn){
        item.dataset.turn=turn;
        item.ariaLabel=turn==="pass"?"Ход соседа":turn==="hit"?"Твой ход":gameList[10][0];
      }
    }
    if (id === melonId && g?.phase === "done") {
      if (!item.classList.contains("splitFruit") && !document.hidden && $("town")?.hidden &&
          g.until > t && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
        origin = item.querySelector(".gameArt")?.getBoundingClientRect();
      }
      item.classList.add("splitFruit");
      item.hidden = true;
      if (shown === id) shown = null;
    }
    item.classList.toggle("inGame", !!g && g.phase !== "spent");
    item.classList.toggle("myMove", g?.phase === "play" && takesTurns(g.type) && g.players[g.turn % g.players.length] === seatName(g));
    item.classList.toggle("openSeat", g?.phase === "wait" && !g.players.includes(seatName(g)));
  }
  el = whereGame(shown);
  if (!el) shown = null;
  fitHelmet(origin);
  let panel = $("partyPanel");
  const active = records[shown],
    type = isParty(shown) ? gameType(shown) : 0;
  if (!el || el.hidden || !$("town")?.hidden) {
    panel?.remove();
    lastPanel = "";
    return;
  }
  const g =
    active ||
    (type === 10
      ? { type, phase: "fruit", hits: [], rev: 0 }
      : { type, phase: "wait", players: [], scores: {}, rev: 0 });
  const token = [shown, g.phase, g.rev, role, t >= g.bite, g.type === 6 && g.phase === "play" && molePosition(g,t)].join("/");
  if (!panel) {
    panel = document.createElement("section");
    panel.id = "partyPanel";
    panel.setAttribute("aria-label", "Игра на столе");
    document.body.append(panel);
    lastPanel = "";
  }
  if (lastPanel !== token) {
    panel.classList.toggle("fruitResult", type === 10 && g.phase === "done");
    panel.dataset.game = String(g.type);
    panel.innerHTML = partyMarkup(g, t);
    panel.onclick = (e) => {
      const b = e.target.closest("button");
      if (!b) return;
      if (b.hasAttribute("data-fold")) {
        shown = null;
        paintParty();
        return;
      }
      participate(
        shown,
        +b.dataset.move === -1 ? "join" : "move",
        +b.dataset.move,
        g.rev,
      );
    };
    if (
      g.phase === "done" &&
      !matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      for (let i = 0; i < 18; i++) {
        const bit = document.createElement("i");
        bit.className = "partySpark";
        bit.style.background = ["#7ceac3", "#ffc269", "#fc858a"][i % 3];
        panel.append(bit);
        bit.animate(
          [
            { transform: "translate(0,0)" },
            {
              transform:
                "translate(" +
                (randomInt(230) - 115) +
                "px,-" +
                (50 + randomInt(75)) +
                "px)",
              opacity: 0,
            },
          ],
          { duration: 760 + randomInt(520) },
        ).onfinish = () => bit.remove();
      }
    }
    lastPanel = token;
  }
  const timer = panel.querySelector("time"),
    end = g.phase === "wait" && g.start ? g.start : g.until;
  const label =
    end && end !== dayRound && g.phase !== "done"
      ? Math.max(0, Math.ceil((end - t) / 1000)) + " с"
      : "";
  if (timer && timer.textContent !== label) timer.textContent = label;
  const r = el.getBoundingClientRect();
  panel.style.left =
    Math.max(
      6,
      Math.min(
        innerWidth - panel.offsetWidth - 6,
        r.x + r.width / 2 - panel.offsetWidth / 2,
      ),
    ) + "px";
  panel.style.top =
    Math.max(
      6,
      type === 10 && g.phase === "done"
        ? Math.min(innerHeight - panel.offsetHeight - 6, r.bottom + 6)
        : r.top - panel.offsetHeight - 9,
    ) + "px";
}
function gameSetup() {
  const prizes = new MutationObserver(()=>{
    if(games().crown || games().jackpots?.length)fitHelmet();
  });
  for(const id of ["desks","mini"])if($(id))prizes.observe($(id),{childList:true,subtree:true});
  fitHelmet();
  window.addEventListener("storage", (e) => {
    if (e.key !== partyKey()) return;
    partyCache = null;
    if (lab && games().sample !== undefined && games().sample !== labType) {
      labType = games().sample;
      document.querySelector("#partyLab select").value = String(labType);
      shown = labType === 10 ? melonId : 700;
      const d = ensure(layout(me.room));
      d.objects = d.objects.filter((o) => o.id === 110);
      d.objects.push(placed(shown, 50, 68));
      lastPanel = "";
      renderDecor();
    }
    paintParty();
  });
  for (const type of ["pointerdown", "keydown"])
    document.addEventListener(
      type,
      (e) => {
        const item = e.target.closest(".partyPiece");
        if (
          item &&
          gameLocked(+item.dataset.prop) &&
          (type === "pointerdown" || ["Delete", "Backspace"].includes(e.key))
        )
          e.stopImmediatePropagation();
      },
      true,
    );
  document.addEventListener(
    "pointerdown",
    (e) => {
      if (
        shown !== null &&
        !e.target.closest("#partyPanel,.partyPiece,#partyLab")
      ) {
        shown = null;
        paintParty();
      }
    },
    true,
  );
  setInterval(() => {
    partyUpdate();
  }, 200);
  if (!lab) return;
  const dock = document.createElement("section");
  dock.id = "partyLab";
  dock.innerHTML =
    '<select aria-label="Игра">' +
    gameList
      .map(([n], i) => '<option value="' + i + '">' + n + "</option>")
      .join("") +
    '</select><select aria-label="Роль"><option value="0">Миша</option><option value="1">Лера</option><option value="2">Саша</option><option value="-1">Зритель</option></select><label><input type="checkbox" checked> Автоигроки</label><button type="button">Заново</button>';
  document.body.append(dock);
  const [type, player] = dock.querySelectorAll("select"),
    bots = dock.querySelector("input");
  player.value = String(role);
  bots.checked = autoBots;
  player.onchange = () => {
    role = +player.value;
    paintParty();
  };
  bots.onchange = () => {
    autoBots = bots.checked;
  };
  const reset = () => {
    heardRounds.clear();
    labType = +type.value;
    const id = labType === 10 ? melonId : 700;
    const d = ensure(layout(me.room));
    partyCache = { day: dayKey(), rounds: {}, sample: labType };
    d.objects = d.objects.filter((o) => o.id === 110);
    d.slots = [];
    d.objects.push(placed(id, 50, 68));
    hideChest();
    renderDecor();
    shown = id;
    lastRoom = me.room;
    partySave();
  };
  if (partyParams.has("repair")) type.value = "11";
  if (partyParams.has("melon")) type.value = "10";
  type.onchange = reset;
  dock.querySelector("button").onclick = reset;
  if (partyParams.has("player") && localStorage.getItem(partyKey())) {
    type.value = String(games().sample || 0);
    labType = +type.value;
    const d = ensure(layout(me.room));
    shown = labType === 10 ? melonId : 700;
    d.objects = d.objects.filter((o) => o.id === 110);
    d.objects.push(placed(shown, 50, 68));
    lastRoom = me.room;
    renderDecor();
    paintParty();
  } else reset();
}
window.addEventListener("DOMContentLoaded", gameSetup, { once: true });
