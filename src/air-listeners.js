// Listener presence is ephemeral and scoped to the current room and DJ.
(() => {
  const listeners = new Map();
  const ttl = 12000;
  let published = null;
  let localPlaying = false;
  const phones = '<svg viewBox="0 0 16 16" aria-hidden="true" shape-rendering="crispEdges"><path fill="currentColor" d="M5 1h6v2H5zM3 3h2v2H3zm8 0h2v2h-2zM1 5h3v7h2v3H2v-2H1zm12 0h2v8h-1v2h-4V8h3z"/></svg>';
  const room = () => window.airRoom?.() || "";
  const dj = () => window.dj?.id || "";
  const member = id => typeof team !== "undefined" && team.find(p =>
    p.id === id && p.room === me.room && !p.offline);
  function publish(force = false) {
    const r = room(), d = dj();
    const active = !!(r && d && d !== me.id && member(d) && localPlaying);
    if (published && (!active || published.room !== r || published.dj !== d)) {
      // The transport scopes messages to the current room. Never send an old
      // room's state into a new room.
      if (published.room === r) window.airSend?.("listener", { dj: published.dj, playing: false });
      published = null;
    }
    if (active && (!published || force)) {
      window.airSend?.("listener", { dj: d, playing: true });
      published = { room: r, dj: d };
    }
  }
  function render() {
    const r = room(), d = dj(), now = Date.now();
    for (const [id, entry] of listeners) {
      if (entry.room !== r || entry.dj !== d || now - entry.at > ttl || !member(id))
        listeners.delete(id);
    }
    if (!r || !me || d !== me.id || me.offline) {
      document.querySelectorAll(".airCount").forEach(el => el.remove());
      return;
    }
    const people = Array.from(listeners.keys(), member).filter(Boolean);
    const n = people.length;
    const word = window.airEnglish ? (n === 1 ? "listener" : "listeners") :
      n % 100 >= 11 && n % 100 <= 14 ? "слушателей" :
      n % 10 === 1 ? "слушатель" : n % 10 >= 2 && n % 10 <= 4 ? "слушателя" : "слушателей";
    for (const el of document.querySelectorAll(".deskTray .tape,#deckPanel .lcd")) {
      let badge = el.querySelector(".airCount");
      if (!badge) {
        badge = document.createElement("span");
        badge.className = "airCount";
        badge.tabIndex = 0;
        el.append(badge);
      }
      const signature = JSON.stringify([window.airEnglish, people.map(p => [p.id, p.name, p.color])]);
      if (badge.dataset.signature === signature) continue;
      badge.dataset.signature = signature;
      badge.dataset.count = n;
      badge.setAttribute("aria-label", n + " " + word + (n ? ": " + people.map(p => p.name).join(", ") : ""));
      badge.innerHTML = phones + n + (el.matches(".lcd") ? " " + word : "");
      const tip = document.createElement("div");
      tip.className = "earList";
      const title = document.createElement("b");
      title.textContent = n ? (window.airEnglish ? "Listening" : "Слушают") : (window.airEnglish ? "No listeners yet" : "Пока тихо");
      tip.append(title);
      for (const p of people) {
        const row = document.createElement("div"), dot = document.createElement("i");
        if (typeof p.color === "string" && /^#[0-9a-f]{6}$/i.test(p.color)) dot.style.backgroundColor = p.color;
        row.append(dot, document.createTextNode(p.name));
        tip.append(row);
      }
      badge.append(tip);
      badge.onpointerenter = () => {
        const r = badge.getBoundingClientRect();
        const area = badge.closest(".studio")?.getBoundingClientRect();
        const half = tip.offsetWidth / 2;
        const left = Math.max((area?.left ?? 0) + half + 10, Math.min((area?.right ?? innerWidth) - half - 10, r.left + r.width / 2));
        tip.style.left = left - r.left + "px";
      };
    }
  }
  window.airListener = m => {
    if (!m || m.type !== "listener" || !room() || m.room !== room() ||
      m.dj !== me.id || dj() !== me.id || m.from === me.id || !member(m.from) ||
      typeof m.playing !== "boolean") return;
    if (m.playing) listeners.set(m.from, { room: m.room, dj: m.dj, at: Date.now() });
    else listeners.delete(m.from);
    render();
  };
  window.airAudienceUpdate = (playing, heartbeat = false) => {
    localPlaying = !!playing;
    publish(heartbeat);
    render();
  };
  setInterval(() => {
    publish();
    if (published === null && (!room() || dj() !== me.id)) listeners.clear();
    render();
  }, 4000);
  window.addEventListener("pagehide", () => { localPlaying = false; publish(); listeners.clear(); });
})();
