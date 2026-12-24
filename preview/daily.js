// Daily toys have a stable home and a different design each morning.
const dailyToys = [
  [
    "Кубик",
    "Бросить кубик",
    [
      "..#########..",
      ".#wwwwwwwws#.",
      "#wwwwwwwwwss#",
      "#ww#wwww#wsb#",
      "#wwwwwwwwwsb#",
      "#wwww#wwwwss#",
      "#wwwwwwwwwsb#",
      "#ww#wwww#wsb#",
      "#wwwwwwwwwss#",
      "#ssssssssss#.",
      ".##########..",
    ],
  ],
  [
    "Монетка",
    "Орёл или решка",
    [
      "....#####....",
      "..##yyyyy##..",
      ".#ywwyyyyoo#.",
      ".#wyoooooyo#.",
      "#yyooyyyooyo#",
      "#yyooyoyooyo#",
      "#yyooyyyooyo#",
      "#yyoooyoooyo#",
      ".#yyoooooyb#.",
      ".#yyyyyyobb#.",
      "..##ooobb##..",
      "....#####....",
    ],
  ],
  [
    "Восьмёрка",
    "Задать вопрос",
    [
      "....#####....",
      "..##ssbbb##..",
      ".#wsbbb#####.",
      ".#sbbwwwbb##.",
      "#bbbwwwwwbb##",
      "#bbww###wwb##",
      "#bbwww#wwwb##",
      "#bbww###wwb##",
      ".#bbwwwwwb##.",
      ".###bbbbb###.",
      "..#########..",
      "....#####....",
    ],
  ],
  [
    "Автомат",
    "Испытать удачу",
    [
      "..#########..",
      ".#rrrrrrrrr#.",
      ".#ryyyyyyyr#.",
      ".###########.",
      "#wwwwwwwwwww#",
      "#wrwwywwrwwr#",
      "#wrwwywwrwwr#",
      "#wwwwwwwwwww#",
      ".###########.",
      ".#r###rryrr#.",
      ".#bbbbbbbbb#.",
      ".###########.",
    ],
  ],
  [
    "Лягушка",
    "Отправить лягушку в соседнюю избу",
    [
      "........####....",
      ".......#lwww#...",
      ".....###lw#w#...",
      "...##llltw#w###.",
      "..#lglllllllgl#.",
      ".#lllgllp#lllll#",
      ".#llgglll######.",
      "#l###ggllwwww#..",
      "#lgll#gllgww#...",
      ".#ggl#ggll#g#...",
      "##llll###ll#ll#.",
      "#######.#######.",
    ],
  ],
  [
    "Ракета",
    "Запустить ракету",
    [
      "......#......",
      ".....#r#.....",
      "....#rrr#....",
      "...#wwwww#...",
      "...#w###w#...",
      "...#w#t#w#...",
      "...#w###w#...",
      "..#swwwwws#..",
      ".#rswwwwwsr#.",
      ".#r#######r#.",
      ".##.#oyo#.##.",
      "....#yyy#....",
      ".....#o#.....",
      "......#......",
    ],
  ],
  [
    "Зелье",
    "Выпить зелье",
    [
      "....#####....",
      "....#bob#....",
      "...#wwwww#...",
      "....#wsw#....",
      "...#wwsww#...",
      "..#wwwwwss#..",
      ".#wwpppprrs#.",
      "#wwppwpppprs#",
      "#wppppppwprs#",
      "#wppwpppprrs#",
      ".#srrrrrrrs#.",
      "..#########..",
    ],
  ],
  [
    "НЛО",
    "Вызвать гостей",
    [
      ".....###.....",
      "...##ttt##...",
      "..#twwtttg#..",
      "..#tt#tt#t#..",
      ".##ggggggg##.",
      "#sssssssssss#",
      "#yyrryyrryyr#",
      ".##bbbbbbb##.",
      "...#######...",
      "..#...#...#..",
    ],
  ],
  [
    "Колокол",
    "Позвонить",
    [
      ".....###.....",
      "....#yoy#....",
      "...##yyy##...",
      "..#ywyyyyo#..",
      "..#wyyyyyo#..",
      "..#wyyyyyo#..",
      "..#yyyyyoo#..",
      ".#yyyyyoooo#.",
      "#yyyyyyyyyyy#",
      "#############",
      ".....#o#.....",
      "......#......",
    ],
  ],
  [
    "Барабан",
    "Отбить ритм",
    [
      ".............",
      ".............",
      ".............",
      "..#########..",
      ".#wwwwwwwww#.",
      "#sssssssssss#",
      "#############",
      "#yrrryrrryrr#",
      "#ryryryryryr#",
      "#rryrrryrrry#",
      "#sssssssssss#",
      ".###########.",
    ],
  ],
  [
    "Пузыри",
    "Пустить пузыри",
    [
      "........###..",
      "..##...#wtg#.",
      ".#wt#..#ttg#.",
      "..##....###..",
      "....#####....",
      "...#ppppp#...",
      "....#####....",
      "...#wwttt#...",
      "...#wtttg#...",
      "...#tyyyt#...",
      "...#tyryt#...",
      "...#tyyyt#...",
      "...#ggggg#...",
      "....#####....",
    ],
  ],
  [
    "Хлопушка",
    "Устроить салют",
    [
      "........y..p.",
      ".....r..y....",
      "..t...r...tt.",
      "...##...p....",
      "..#yy##...y..",
      "..#yryy##....",
      ".#yrrryyy##..",
      ".#yrrryyy#...",
      ".#yyryy##....",
      "#rryy##......",
      "#rr##........",
      "###..........",
    ],
  ],
];
const dailyStart = 200;
const isDaily = (id) => isParcel(id)||isParty(id)||
  (id >= 600 && id <= 605) ||
  (Number.isInteger(id) && id >= dailyStart && id < dailyStart + 128 * 3);
function dayNumber() {
  const d = new Date();
  return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000;
}
function dailyType(id) {
  if (id > 600) return examples[id - 601];
  const slot = (id - dailyStart) % 3,
    home = Math.floor((id - dailyStart) / 3);
  let seed = 0;
  for (const c of scope()) seed = (Math.imul(seed, 31) + c.charCodeAt(0)) >>> 0;
  const day = dayNumber();
  return (
    slot * 4 +
    (((home % 4) +
      Math.floor(home / 4 ** (slot + 1)) +
      ((seed >>> (slot * 4)) % 4) +
      day * (slot === 1 ? 3 : 1) +
      Math.floor(day / (5 + slot)) * 2) %
      4)
  );
}
function dailyToy(id) {
  if(isParcel(id))return [postTypes[parcelKind(id)]];
  if(isParty(id))return gameList[gameType(id)];
  if (id === goldId) return royalDuck;
  return dailyToys[dailyType(id)];
}
const transfersKey = () => "bipovo.daily." + scope();
function allocations() {
  try {
    const data = JSON.parse(localStorage.getItem(transfersKey()));
    if (data?.day === dayKey()) return data.moves || {};
  } catch {}
  return {};
}
function dailyStock() {
  const moves = allocations(),
    ids = partyStock();
  for (let i = 0; i < rooms.length * 3; i++) {
    const parcel = 1100+i;
    if(rooms.length>1&&(moves[parcel]??Math.floor(i/3))===me.room)ids.push(parcel);
    const id = dailyStart + i;
    const owner = moves[id] ?? Math.floor(i / 3);
    if (owner === me.room) ids.push(id);
  }

  return ids;
}
function giveToy(id, to) {
  const moves = allocations();
  moves[id] = to;
  localStorage.setItem(
    transfersKey(),
    JSON.stringify({ day: dayKey(), moves }),
  );
}
function arrangeChest(box) {
  const toys = box.querySelector(".toys");
  // Keep the tools easy to find. Rank everything else once per house and day.
  const tools = roomTools;
  const seed = dayNumber() * 131 + me.room;
  function rank(id) {
    const fixed = tools.indexOf(id);
    if(postLab&&id===101)return -0.5;
    if(postLab&&isParcel(id))return -3+parcelKind(id);
    if (fixed >= 0) return fixed;
    if (id === goldId || id === melonId) return tools.length;
    if (isParty(id)) return tools.length+1;
    let n = Math.imul(seed ^ (id * 16381), 0x45d9f3b);
    n = Math.imul(n ^ (n >>> 16), 0x45d9f3b);
    return tools.length + 2 + ((n ^ (n >>> 16)) >>> 0);
  }
  const slots = Array.from(toys.children, button => {
    const id = Number(button.dataset.act.split(":")[1]);
    if (isParty(id)) button.classList.add("partyItem");
    if (id === goldId) button.classList.add("royalItem");
    button.removeAttribute("title");
    return {button, rank:rank(id)};
  });
  slots.sort((a,b)=>a.rank-b.rank);
  toys.replaceChildren(...slots.map(s=>s.button));
}
function takeReelTurn(el,id,result,play) {
  const player=me.id??me.name, room=me.room;
  partyLock(()=>{
    if(!el.isConnected||room!==me.room||el.dataset.won||el.classList.contains("spinning"))return;
    const state=games(), now=Date.now();
    const last=state.reelTurns?.[id];
    // The 30 s cooldown compares the player's own timestamps. For a peer
    // use local receipt time so a fast remote clock cannot steal the turn.
    const age=last?.player===player ? now-last.at :
      (window.reelAge?.(id,last) ?? now-last?.at);
    const remaining=30000-age;
    if(last && remaining>0 && (last.player===player||last.won||age<reelTimes[2])){
      const message=last.won?"Джекпот!":last.player===player?
        "Ход коллеги · "+Math.ceil(remaining/1000)+" с":"Барабаны крутятся";
      labelToy(el,id,message,now+Math.min(1400,remaining));
      return;
    }
    const turn={player,at:now,won:new Set(reels(result)).size===1};
    const start=()=>{
      if(room===me.room&&document.querySelector('[data-prop="'+id+'"]'))play();
    };
    if(window.reserveReelTurn?.(id,turn,start))return;
    (state.reelTurns??={})[id]=turn;
    partySave();
    start();
  });
}
function dailyAction(id, result, local = false, player) {
  const el = document.querySelector('[data-prop="' + id + '"]');
  if (!el) return;
  const type = dailyType(id);
  if(type===9){
    if(performance.now()-(el.lastDrum??-Infinity)<240)return;
    el.lastDrum=performance.now();
    playTableEffect(el,"drum");
    ding("daily9");
    return;
  }
  const obj = layout(me.room).objects[+el.dataset.object];
  if (type === 0 || type === 3) {
    obj.roll = result;
    if(type===3 && new Set(reels(result)).size===1)el.dataset.won="true";
    paintGame(el, type, result, true);
    ding("daily" + type);
    if (type === 0 || new Set(reels(result)).size > 1) return;
    const day = dayKey(), room = me.room, winner = local ? (me.id ?? me.name) : player;
    const celebrate = () => {
      if(day !== dayKey())return;
      const award=()=>{if(local)awardJackpot(winner,day)};
      if(room===me.room && !document.hidden && $("town").hidden && gameMotion() && flyJackpot(id,winner,award))return;
      award();
      if(room !== me.room || document.hidden || !$("town").hidden)return;
      const machine = document.querySelector('[data-prop="'+id+'"]');
      if(!machine || machine.dataset.result !== reels(result).join(" "))return;
      labelToy(machine,id,"Джекпот! "+reels(result).join(""),Date.now()+2000);
      if(gameMotion())dailyBurst(machine.getBoundingClientRect(),type);
    };
    const stop=gameMotion()?reelTimes[2]:0;
    setTimeout(celebrate,stop);
    if(local)setTimeout(()=>{
      if(day!==dayKey())return;
      const desk=layout(room);
      const index=desk.objects.findIndex(o=>o.id===id&&o.roll===result);
      if(index<0)return;
      desk.objects.splice(index,1);
      desk.slots=desk.slots?.map(i=>i===id?null:i);
      (desk.spent??=[]).push(id);
      giveToy(id,-1);
      saveRooms();
      if(me.room===room)renderDecor();
    },stop+1050);
    return;
  }
  const rect = el.getBoundingClientRect();
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const arc = type === 5 ? -136 : type === 4 ? -50 : -12;
  if (!reduced && type !== 3)
    animateToy(el,
      [
        { transform: "translateY(0)" },
        {
          transform:
            "translateY(" +
            arc +
            "px) rotate(" +
            (type < 4 ? 180 : -10) +
            "deg)",
        },
        { transform: "translateY(0) rotate(" + (type < 4 ? 360 : 0) + "deg)" },
      ],
      { duration: type === 5 ? 1050 : 480, easing: "ease-in-out" },
    );
  const text = [
    ["1", "2", "3", "4", "5", "6"][result % 6],
    result % 2 ? "Орёл" : "Решка",
    [
      "Точно да",
      "Вряд ли",
      "Спроси кота",
      "Без сомнений",
      "Завтра",
      "Шансы равны",
    ][result % 6],
    ["7 · 7 · 7", "7 · 3 · 1", "1 · 2 · 3", "3 · 7 · 7"][result % 4],
    "Ква!",
    "Пуск!",
    ["+5 к удаче", "+10 к бодрости", "Мана полна", "+1 к терпению"][result % 4],
    "",
    "Дзынь!",
    "",
    "",
    "",
  ][type];
  document.getElementById("dailyResult" + id)?.remove();
  if (text && type !== 3) labelToy(el, id, text, Date.now() + 2000);
  if (!reduced && [6, 7, 10, 11].includes(type)) dailyBurst(rect,type);
  ding("daily" + type);
}
function dailyBurst(rect,type) {
    const x = Math.max(68, Math.min(innerWidth - 68, rect.left + rect.width / 2)),
      y = Math.max(70, rect.top);
    for (let i = 0; i < 16; i++) {
      const pixel = document.createElement("i");
      pixel.className = type === 10 ? "partyBit bubbleBit" : "partyBit";
      pixel.style.left = x + "px";
      pixel.style.top = y + 20 + "px";
      pixel.style.color = ["#ffc763", "#ff8094", "#83ffe3", "#cdb4ff"][i % 4];
      document.body.append(pixel);
      const shift = Math.round(Math.random() * 150 - 75);
      pixel
        .animate(
          [
            { transform: "translate(0,0)" },
            {
              transform:
                "translate(" +
                shift +
                "px,-" +
                (50 + Math.random() * 110) +
                "px) rotate(250deg)",
              opacity: 0,
            },
          ],
          { duration: 900 + Math.random() * 650, easing: "ease-out" },
        )
        .finished.then(() => pixel.remove());
    }
}
function announceToy(id, remove = false) {
  if (!isDaily(id)) return;
  const d = layout(me.room);
  const obj = d.objects.find((o) => o.id === id);
  emit("toyPosition", {
    id,
    point: remove
      ? null
      : { x: obj.x, y: obj.y, rackX:obj.rackX, slot: d.slots?.indexOf(id) ?? -1 },
  });
}
function updateToy(m) {
  if (!rooms[m.room] || !isDaily(m.id)) return;
  const d = ensure(layout(m.room));
  d.objects = d.objects.filter((o) => o.id !== m.id);
  d.slots = (d.slots || []).map((id) => (id === m.id ? null : id));
  if (m.point) {
    d.objects.push(placed(m.id, m.point.x, m.point.y));
    if (Number.isInteger(m.point.slot) && m.point.slot >= 0 && m.point.slot < 12) {
      window.racks.insert(d,m.id,m.point.slot);
      if(Number.isFinite(m.point.rackX))d.objects.at(-1).rackX=m.point.rackX;
    }
  }
  if (me.room === m.room) {
    const open = !!$("chestBox");
    renderDecor();
    if (open) furnish();
  }
}

function launchSaucer(el,id){
  const from=me.room,to=(from+1)%rooms.length;
  const pos=freeSpot(ensure(layout(to)),to);
  const event={id,from,to,pos,saucer:true};
  if(el.dataset.flying)return;
  emit("carry",event);
  receiveSaucer(event);
  if(to!==from)saveRooms();
}
function receiveSaucer(m,visualOnly=false){
  const {id,from,to,pos}=m;
  if(!Number.isInteger(id)||!isDaily(id)||dailyType(id)!==7||
     !Number.isInteger(from)||!rooms[from]||to!==(from+1)%rooms.length||
     ![pos?.x,pos?.y].every(n=>Number.isFinite(n)&&n>=0&&n<=100))return;
  const el=document.querySelector('.placed[data-prop="'+id+'"]');
  if(me.room===from&&el&&gameMotion()&&!document.hidden){
    const svg=el.querySelector("svg"),box=svg.getBoundingClientRect();
    const ship=document.createElement("div");
    ship.className="saucerFlight";
    ship.style.cssText="position:fixed;pointer-events:none;z-index:3000;left:"+box.left+"px;top:"+box.top+"px;width:"+box.width+"px;height:"+box.height+"px";
    const body=svg.cloneNode(true);
    body.style.cssText="width:100%;height:100%;display:block;opacity:1;clip-path:inset(0 0 0 0)";
    ship.append(body);document.body.append(ship);
    el.dataset.flying="true";el.style.visibility="hidden";
    ding("daily7");
    const back=to===from;
    body.animate([{clipPath:"inset(0 0 0 0)"},{clipPath:"inset(0 0 10% 0)"}],{duration:220,fill:"forwards"});
    // The hull stays level while the rim lights chase one another.
    // Animate the original rim pixels so the lights follow the hull at any scale.
    const lamps=body.querySelectorAll('rect[y="11"]:not([fill="#262b41"])');
    lamps.forEach((lamp,i)=>lamp.animate([
      {fill:"#fff5aa"},{fill:"#ff9a45"},{fill:"#dd484c"},{fill:"#fff5aa"}
    ],{duration:420,delay:-i*70,iterations:6,easing:"steps(1)"}));
    body.animate([{rotate:"-6deg"},{rotate:"6deg"},{rotate:"-6deg"}],{duration:440,iterations:3,delay:260});
    const flight=ship.animate([
      {transform:"translate(0,0)"},{transform:"translate(0,0)",offset:.12},
      {transform:"translate(0,-95px)",offset:.42},
      {transform:"translate(10px,-86px)",offset:.61},
      {transform:"translate(0,-98px)",offset:.75},
      {transform:back?"translate(0,0)":"translate("+innerWidth+"px,-175px)"}
    ],{duration:1850,easing:"ease-in-out"});
    flight.onfinish=()=>{ship.remove();el.style.visibility="";delete el.dataset.flying};
  }
  if(from!==to&&!visualOnly){
    moveAcross(from,to,id,pos);
    if(me.room===from||me.room===to)renderDecor();
  }
}
