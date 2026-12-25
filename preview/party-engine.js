const gameList = [
  ["Крестики-нолики", "Собери три в ряд", 2],
  ["Кости", "У кого больше очков за один бросок?", 15],
  ["Камень, ножницы, бумага", "Выбери жест втайне от соперника", 2],
  ["Сапёры", "Режьте по одному проводу. Один опасный!", 15],
  ["Рыбалка", "Жди поклёвку. Кто первым подсечёт?", 15],
  ["Конфеты", "Найди конфету с золотой начинкой", 15],
  ["Поймай крота", "Нажми на крота, пока он не спрятался", 15],
  ["Воздушный шар", "По очереди надувайте шар. У кого лопнет?", 15],
  ["Найди пару", "Открывай по две карточки", 2],
  ["Лягушачьи бега", "Пять прыжков до финиша", 4],
  ["Деревенский арбуз", "Бейте по очереди. Кто расколет, тому шлем!", 15],
  ["Почини экран", "Подбери пять деталей за 30 секунд", 1],
];
// Each 3×3 cutout has a different outline, with no rotations required.
const patches = [
  "111101101",
  "010111010",
  "100110111",
  "001011111",
  "110010011",
  "111010010",
  "110011001",
  "101111010",
  "010110011",
];
function nextPatch(g) {
  g.options = shuffled(patches.length)
    .filter((i) => i !== g.order[g.fixed])
    .slice(0, 3);
  g.options[randomInt(3)] = g.order[g.fixed];
  g.miss = -1;
}
const melonId = 999;
function isParty(id) {
  return Number.isInteger(id) && ((id >= 700 && id < 828) || id === 999);
}
function gameType(id) {
  if (id === melonId) return 10;
  if (lab && id === 700) return labType;
  // A daily shuffle shared by all rooms in the same village.
  let seed = dayNumber();
  for (const c of scope()) seed = Math.imul(seed ^ c.charCodeAt(0), 16777619);
  const deck = gameList.map((_, i) => i).filter((i) => i !== 10);
  for (let i = deck.length - 1; i > 0; i--) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const j = seed % (i + 1);
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck[(id - 700) % deck.length];
}
const randomInt = (n) => Math.floor(Math.random() * n);
function shuffled(n) {
  const a = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
// games() rotates the whole set at the village day boundary.
const dayRound = Number.MAX_SAFE_INTEGER;
const takesTurns = type => [0, 3, 5, 7, 8].includes(type);
function makeParty(type, first, now) {
  return {
    type,
    players: [first],
    phase: "wait",
    until: dayRound,
    turn: 0,
    rev: 0,
    field: [],
    scores: {},
    next: now + 1600,
  };
}
function beginRound(g, t) {
  g.phase = "play";
  delete g.start;
  g.until = dayRound;
  // The host can close the panel. The arriving player need not wait for them.
  if (takesTurns(g.type) && g.players.length > 1)
    [g.players[0],g.players[1]] = [g.players[1],g.players[0]];
  g.next = t + 950;
  const n = g.players.length;
  if (g.type === 11) {
    g.until = t + 30000;
    g.next = g.until;
    g.fixed = 0;
    g.errors = 0;
    g.order = shuffled(patches.length).slice(0, 5);
    nextPatch(g);
  }
  if (g.type === 0) g.field = Array(9).fill("");
  if (g.type === 3 || g.type === 5) {
    g.field = Array(Math.max(6, n)).fill("");
    g.prize = randomInt(g.field.length);
  }
  if (g.type === 4) g.bite = t + 2000 + randomInt(4200);
  if (g.type === 6) {
    g.hole = randomInt(9);
    g.shift = t + 1050;
  }
  if (g.type === 7) g.limit = 4 + randomInt(7);
  if (g.type === 8) {
    g.cards = shuffled(12).map((x) => x % 6);
    g.field = Array(12).fill("");
    g.open = [];
  }
}
function endParty(g, t, message, winners = []) {
  g.phase = "done";
  g.until = t + 3400;
  g.message = message;
  g.winners = winners;
}
function topScore(g, t) {
  const best = Math.max(...Object.values(g.scores), 0);
  const wins = g.players.filter((p) => g.scores[p] === best);
  endParty(
    g,
    t,
    wins.length === 1 ? "Победа!" : "Ничья",
    wins.length === 1 ? wins : [],
  );
}
function partyMove(g, who, x, t) {
  const k = g.type,
    ps = g.players,
    idx = ps.indexOf(who),
    f = g.field,
    s = g.scores;
  if (
    g.phase !== "play" ||
    t >= g.until ||
    idx < 0 ||
    g.flip ||
    !Number.isInteger(x)
  )
    return false;
  if (takesTurns(k) && idx !== g.turn % ps.length) return false;
  const advance = () => {
    g.turn++;
    g.next = t + 1050;
  };
  const win = (msg) => endParty(g, t, msg, [who]);
  switch (k) {
    case 11:
      if (x < 0 || x >= 3 || x === g.miss) return false;
      if (g.options[x] === g.order[g.fixed]) {
        g.fixed++;
        if (g.fixed === 5) win("Экран снова работает!");
        else nextPatch(g);
      } else {
        g.miss = x;
        if (++g.errors === 2) endParty(g, t, "Ремонт до завтра");
      }
      break;
    case 0:
      if (f[x] !== "") return false;
      f[x] = idx ? "O" : "X";
      if (
        [
          [0, 1, 2],
          [3, 4, 5],
          [6, 7, 8],
          [0, 3, 6],
          [1, 4, 7],
          [2, 5, 8],
          [0, 4, 8],
          [2, 4, 6],
        ].some((line) => line.every((i) => f[i] === f[x]))
      )
        win("Три в ряд!");
      else if (!f.includes("")) endParty(g, t, "Ничья");
      advance();
      break;
    case 1:
      if (who in s) return false;
      s[who] = 1 + randomInt(6);
      if (ps.every((p) => p in s)) topScore(g, t);
      break;
    case 2:
      if (who in s || x < 0 || x > 2) return false;
      s[who] = x;
      if (ps.every((p) => p in s)) {
        const diff = (s[ps[0]] - s[ps[1]] + 3) % 3;
        endParty(
          g,
          t,
          diff ? "Победа!" : "Ничья",
          diff ? [ps[diff === 1 ? 0 : 1]] : [],
        );
      }
      break;
    case 3:
    case 5:
      if (f[x] !== "") return false;
      f[x] = x === g.prize ? "★" : "·";
      if (x === g.prize) {
        if (k === 5) win("Золотая начинка!");
        else
          endParty(
            g,
            t,
            who + " · Бабах!",
            ps.filter((p) => p !== who),
          );
      }
      advance();
      break;
    case 4:
      if (t < g.bite) return false;
      win("Есть улов!");
      break;
    case 6:
      if (x !== molePosition(g,t)) return false;
      win("Пойман!");
      break;
    case 7:
      advance();
      if (g.turn >= g.limit)
        endParty(
          g,
          t,
          who + " · Хлоп!",
          ps.filter((p) => p !== who),
        );
      break;
    case 8:
      if (f[x] !== "" || g.open.includes(x)) return false;
      g.open.push(x);
      if (g.open.length === 2) {
        const [a, b] = g.open;
        if (g.cards[a] === g.cards[b]) {
          f[a] = f[b] = who;
          g.open = [];
          s[who] = (s[who] || 0) + 1;
          if (!f.includes("")) topScore(g, t);
          g.next = t + 920;
        } else g.flip = t + 850;
      } else g.next = t + 770;
      break;
    case 9:
      if (t - (g.last?.[who] ?? 0) < 240) return false;
      (g.last ??= {})[who] = t;
      s[who] = (s[who] || 0) + 1;
      if (s[who] >= 5) win("Финиш!");
      break;
    default:
      return false;
  }
  return true;
}
function molePosition(g,t) {
  const steps = Math.max(0, 1 + Math.floor((t - g.shift) / 1050));
  return (g.hole + steps * 5) % 9;
}
function partyTick(g, t, bots) {
  if (t >= g.until) {
    if (g.phase === "wait") g.phase = "return";
    else if (g.phase === "done") g.phase = "spent";
    else if (g.type === 8 || g.type === 9) topScore(g, t);
    else endParty(g, t, "Время вышло");
    return true;
  }
  if (g.phase === "wait") {
    if (g.start && t >= g.start) {
      beginRound(g, t);
      return true;
    }
    const bot = bots.find((b) => !g.players.includes(b));
    if (
      bot &&
      t >= g.next &&
      g.players.length < Math.min(4, gameList[g.type][2])
    ) {
      g.players.push(bot);
      g.start ??= t + 2700;
      g.next = t + 1000;
      if (g.players.length === gameList[g.type][2]) beginRound(g, t);
      return true;
    }
    return false;
  }
  if (g.phase !== "play") return false;
  if (g.flip && t >= g.flip) {
    g.open = [];
    g.turn++;
    delete g.flip;
    g.next = t + 850;
    return true;
  }
  if (!bots.length || t < g.next) return false;
  g.next = t + 350;
  for (const b of bots) {
    let x = 0;
    if ([0, 3, 5, 8].includes(g.type)) {
      const choices = g.field.flatMap((v, i) =>
        !v && !g.open?.includes(i) ? [i] : [],
      );
      x = choices[randomInt(choices.length)];
    } else if (g.type === 2) x = randomInt(3);
    else if (g.type === 4 && t < g.bite + 1200) return false;
    else if (g.type === 6) {
      if (t < g.shift + 4950) return false;
      x = molePosition(g,t);
    }
    if (partyMove(g, b, x, t)) {
      g.next = t + (g.type === 9 ? 520 : 930);
      return true;
    }
  }
  return false;
}
