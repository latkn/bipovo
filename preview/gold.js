const goldId = 600;
const royalDuck = [
  "Золотая утка",
  "Крякнуть на всю деревню",
  [
    "...r..r..r......",
    "...yywyyyy......",
    "...ooooooo...w..",
    "..########..www.",
    ".#ywwwyyyy#..w..",
    ".#ywy#yyyy#.....",
    "##oyyyyyyo#...##",
    "#rrooyyyy#####y#",
    ".##ooyyywwyyyyo#",
    "..#yyyyywoooyyo#",
    "..#oyyoyyyyyyo#.",
    "...#ooyyyyyoo#..",
    "....#ooooooo#...",
    ".....#######....",
  ],
];
function goldHome() {
  if (!rooms.length) return -1;
  if (showcase) return 0;
  if (goldDemo) return Math.min(1, rooms.length - 1);
  const day = dayNumber(),
    monday = day - ((day + 3) % 7);
  let seed = monday;
  for (const ch of scope()) seed = Math.imul(seed ^ ch.charCodeAt(0), 16777619);
  seed = Math.imul(seed ^ (seed >>> 16), 0x45d9f3b) >>> 0;
  return day === monday + (seed % 7) ? Math.floor(seed / 7) % rooms.length : -1;
}
let lastRoyal = -Infinity;
function royalCall(room, local = false) {
  if (performance.now() - lastRoyal < 3800) return;
  lastRoyal = performance.now();
  if (local) emit("royal");
  if (
    silent(me) ||
    me.mode !== "open" ||
    me.away ||
    $("popup").classList.contains("restFull")
  )
    return;
  const el = me.room === room && document.querySelector('[data-prop="600"]');
  if (el && !matchMedia("(prefers-reduced-motion: reduce)").matches)
    el.querySelector("svg").animate(
      [
        { transform: "translateY(0)" },
        { transform: "translateY(-13px) rotate(12deg)" },
        { transform: "translateY(0)" },
      ],
      { duration: 285, iterations: 3 },
    );
  const tag = document.createElement("div");
  tag.className = "royalCall";
  tag.setAttribute("role", "status");
  tag.innerHTML = art(goldId) + "<span>Кря-кря-КРЯ!<small></small></span>";
  tag.querySelector("small").textContent = rooms[room] || "Бипово";
  document.body.append(tag);
  setTimeout(() => tag.remove(), 2300);
  toySound("royal");
}
window.presentGold = () => {
  if (!goldDemo) return;
  const owner = allocations()[goldId] ?? goldHome();
  if (!rooms[owner]) return;
  const d = ensure(layout(owner));
  if (!d.objects.some((o) => o.id === goldId))
    d.objects.push(placed(goldId, 52, 55));
  if (me.room !== owner) run("room:" + owner);
  else renderDecor();
};
