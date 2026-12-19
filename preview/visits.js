/* Preview only. Seat movements use the same path for a simulated guest and a second tab. */
(() => {
  const params = new URLSearchParams(location.search);
  const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
  const desks = $("desks");
  const seat = (i) =>
    desks
      .querySelector('[data-act="' + (i ? "read:" + i : "person:0") + '"]')
      ?.closest(".seat");
  const inside = () => $("town").hidden && !$("popup").open;
  let moving = false,
    direction = 0;
  function puff(node, entering) {
    if (!node || reduced()) return;
    const rect =
      node.querySelector(".machine")?.getBoundingClientRect() ||
      node.getBoundingClientRect();
    for (let i = 0; i < 8; i++) {
      const side = i % 2 ? 1 : -1;
      const spark = document.createElement("i");
      spark.className = "visitSpark";
      spark.style.left =
        rect.left + rect.width / 2 + side * (16 + i * 3) + "px";
      spark.style.top = rect.bottom - 8 + "px";
      document.body.append(spark);
      const dx = side * (21 + i * 3);
      spark.animate(
        [
          { opacity: 0 },
          { opacity: 1, offset: 0.12 },
          {
            opacity: 0,
            transform:
              "translate(" + dx + "px," + (-9 - (i % 3) * 9) + "px) scale(.4)",
          },
        ],
        {
          duration: 380,
          delay: entering ? 340 : 60,
          easing: "steps(9,end)",
          fill: "both",
        },
      ).onfinish = () => spark.remove();
    }
  }
  function arrive(node, side) {
    if (!node || !inside()) return;
    if (reduced()) {
      node.animate([{ opacity: 0.3 }, { opacity: 1 }], 160);
      return;
    }
    puff(node, true);
    node.animate(
      [
        {
          transform: "translate(" + side * 47 + "px,-27px) scale(.42)",
          opacity: 0,
        },
        {
          transform:
            "translate(" +
            side * 19 +
            "px,-32px) scale(.95) rotate(" +
            side * 6 +
            "deg)",
          opacity: 1,
          offset: 0.3,
        },
        { transform: "scale(1.09,.86)", offset: 0.55 },
        { transform: "translateY(-9px) scale(.96,1.05)", offset: 0.72 },
        { transform: "scale(1.03,.96)", offset: 0.88 },
        { transform: "none", opacity: 1 },
      ],
      { duration: 660, easing: "steps(24,end)", fill: "backwards" },
    );
    node.querySelector(".mood")?.animate(
      [
        { opacity: 0, scale: ".5" },
        { opacity: 1, scale: "1" },
      ],
      { duration: 210, delay: 370, fill: "backwards" },
    );
  }
  async function depart(node, side) {
    if (!node || reduced() || !inside()) return;
    puff(node, false);
    const a = node.animate(
      [
        { transform: "none", opacity: 1 },
        { transform: "scale(1.08,.82)", offset: 0.25 },
        {
          transform:
            "translate(" +
            side * 21 +
            "px,-26px) rotate(" +
            side * 8 +
            "deg) scale(.95)",
          offset: 0.6,
          opacity: 1,
        },
        {
          transform: "translate(" + side * 55 + "px,-16px) scale(.25)",
          opacity: 0,
        },
      ],
      { duration: 360, easing: "steps(15,end)", fill: "forwards" },
    );
    await a.finished.catch(() => {});
    if (node.isConnected) setTimeout(() => a.cancel(), 120);
  }
  function positions() {
    return new Map(
      [...desks.querySelectorAll(".seat")].map((s) => [
        s.querySelector("b")?.textContent,
        s.getBoundingClientRect().left,
      ]),
    );
  }
  function slide(old) {
    if (reduced()) return;
    for (const node of desks.querySelectorAll(".seat")) {
      const x = old.get(node.querySelector("b")?.textContent);
      if (x != null)
        node.animate(
          [
            { translate: x - node.getBoundingClientRect().left + "px 0" },
            { translate: "0 0" },
          ],
          { duration: 320, easing: "cubic-bezier(.2,.8,.25,1)" },
        );
    }
  }
  const guestRevision = new Map();
  async function guest(i, to) {
    const peer = team[i];
    if (!i || !peer || !rooms[to] || peer.room === to) return;
    const ticket = Symbol();
    guestRevision.set(i, ticket);
    const from = peer.room,
      side = to > from ? 1 : -1;
    if (me.room === from) await depart(seat(i), side);
    if (guestRevision.get(i) !== ticket) return;
    const old = positions();
    peer.room = to;
    if (![from, to].includes(me.room)) return;
    draw();
    slide(old);
    if (me.room === to) {
      arrive(seat(i), -side);
      if (inside() && !tx && !silent(me)) window.playVillageCue?.("room");
    }
  }
  window.addEventListener(
    "DOMContentLoaded",
    () => {
      const pair = params.get("pair");
      const bus =
        ["misha", "lera"].includes(pair) && window.BroadcastChannel
          ? new BroadcastChannel("bipovo.preview.visits")
          : null;
      if (bus) {
        if (pair === "lera") {
          const { name, emoji, text, color } = team[1];
          Object.assign(team[1], {
            name: me.name,
            emoji: me.emoji,
            text: me.text,
            color: me.color,
            room: 1,
          });
          Object.assign(me, { name, emoji, text, color, room: 0 });
          draw();
        }
        bus.onmessage = ({ data }) => {
          if (data?.pair === pair) return;
          if (data?.hello) bus.postMessage({ pair, room: me.room });
          if (Number.isInteger(data?.room)) guest(1, data.room);
        };
        bus.postMessage({ pair, room: me.room, hello: true });
      }
      let previous = me.room;
      new MutationObserver(() => {
        if (previous === me.room) return;
        const side = direction ? -direction : previous < me.room ? -1 : 1;
        direction = 0;
        previous = me.room;
        bus?.postMessage({ pair, room: me.room });
        if (!inside()) return;
        const track = desks.closest(".tableTrack");
        if (track) track.scrollLeft = 0;
        arrive(seat(0), side);
      }).observe(desks, { childList: true });
      document.addEventListener(
        "click",
        async (event) => {
          const button = event.target.closest(
            '#prevHouse,#nextHouse,#rooms [data-act^="room:"]',
          );
          if (!button || !inside() || tx) return;
          const dir =
            button.id === "prevHouse" ? -1 : button.id === "nextHouse" ? 1 : 0;
          const to = dir
            ? (me.room + dir + rooms.length) % rooms.length
            : Number(button.dataset.act.split(":")[1]);
          const op = "room:" + to;
          if (!moving && to === me.room) return;
          event.stopImmediatePropagation();
          if (moving) return;
          moving = true;
          const from = me.room;
          try {
            await depart(seat(0), dir || (to > from ? 1 : -1));
            if (me.room === from && inside() && !tx) {
              direction = dir;
              run(op);
            }
          } finally {
            moving = false;
          }
        },
        true,
      );
      if (params.has("visits") && !bus) {
        const room = me.room,
          home = team[1].room;
        if (room !== home) {
          setTimeout(() => guest(1, room), 1400);
          setTimeout(() => guest(1, home), 8300);
        }
      }
    },
    { once: true },
  );
})();
