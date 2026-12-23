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
    "Позвать лягушку",
    [
      "..###...###..",
      ".#lll###lll#.",
      "#lwwwlllwwwl#",
      "#lw#wlllw#wl#",
      "#lllllllllll#",
      ".#lp#lll#pl#.",
      ".#lll###lll#.",
      "#gglwwwwwlgg#",
      "#llgwwwwwgll#",
      ".#ggggggggg#.",
      "##ll##.##ll##",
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
      ".##.......##.",
      "..#o#...#o#..",
      "....#o#o#....",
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
  const home = goldHome();
  if (home >= 0 && (moves[goldId] ?? home) === me.room) ids.unshift(goldId);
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
  const tools = [110, 6, 106, 109];
  const seed = dayNumber() * 131 + me.room;
  function rank(id) {
    const fixed = tools.indexOf(id);
    if(postLab&&id===101)return -0.5;
    if(postLab&&isParcel(id))return -3+parcelKind(id);
    if (fixed >= 0) return fixed;
    if (id === goldId || id === melonId) return 4;
    if (isParty(id)) return 5;
    let n = Math.imul(seed ^ (id * 16381), 0x45d9f3b);
    n = Math.imul(n ^ (n >>> 16), 0x45d9f3b);
    return 6 + ((n ^ (n >>> 16)) >>> 0);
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
function dailyAction(id, result) {
  const el = document.querySelector('[data-prop="' + id + '"]');
  if (!el) return;
  const type = dailyType(id);
  const obj = layout(me.room).objects[+el.dataset.object];
  if (type === 0 || type === 3) {
    obj.roll = result;
    paintGame(el, type, result, true);
    ding("daily" + type);
    if (type === 0 || new Set(reels(result)).size > 1) return;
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
    "Земляне, приём!",
    "Дзынь!",
    "Ту-дум!",
    "",
    "",
  ][type];
  const x = Math.max(68, Math.min(innerWidth - 68, rect.left + rect.width / 2)),
    y = Math.max(70, rect.top);
  document.getElementById("dailyResult" + id)?.remove();
  if (text && type !== 3) labelToy(el, id, text, Date.now() + 2000);
  if (!reduced && [3, 6, 7, 10, 11].includes(type)) {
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
  ding("daily" + type);
}
function announceToy(id, remove = false) {
  if (!isDaily(id)) return;
  const d = layout(me.room);
  const obj = d.objects.find((o) => o.id === id);
  emit("toyPosition", {
    id,
    point: remove
      ? null
      : { x: obj.x, y: obj.y, slot: d.slots?.indexOf(id) ?? -1 },
  });
}
function updateToy(m) {
  if (!rooms[m.room] || !isDaily(m.id)) return;
  const d = ensure(layout(m.room));
  d.objects = d.objects.filter((o) => o.id !== m.id);
  d.slots = (d.slots || []).map((id) => (id === m.id ? null : id));
  if (m.point) {
    d.objects.push(placed(m.id, m.point.x, m.point.y));
    if (Number.isInteger(m.point.slot) && m.point.slot >= 0 && m.point.slot < 12) d.slots[m.point.slot] = m.id;
  }
  if (me.room === m.room) {
    const open = !!$("chestBox");
    renderDecor();
    if (open) furnish();
  }
}
