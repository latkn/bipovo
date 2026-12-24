/* Preview-only walking layer. Feet and cap scale locally, the route stays in table coordinates. */
function stepNoise(index, land = false) {
  if (tx || silent(me) || me.away || me.mode !== "open" || document.hidden)
    return;
  try {
    const prefs = JSON.parse(localStorage.getItem("bipovo.sounds.v1") || "{}");
    if (prefs.toys === false || prefs.level === 0) return;
    const ctx = (fx ??= window.villageAudio());
    if (ctx.state === "suspended") void ctx.resume();
    const t = ctx.currentTime + 0.006;
    const base = land ? 166 : index % 2 ? 217 : 248;
    for (const [hz, amp, delay, length] of [
      [base, 1, 0, 0.148],
      [base * 1.78, 0.42, 0.009, 0.093],
      [685, 0.16, 0, 0.04],
    ]) {
      const o = ctx.createOscillator(),
        gain = ctx.createGain();
      const at = t + delay;
      o.type = "sine";
      o.frequency.setValueAtTime(hz, at);
      o.frequency.exponentialRampToValueAtTime(hz * 0.56, at + length * 0.8);
      gain.gain.setValueAtTime(0.0001, at);
      gain.gain.linearRampToValueAtTime(
        (land ? 1.23 : 1) * amp * Math.min(100, prefs.level ?? 35) * 0.0023,
        at + 0.008,
      );
      gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
      o.connect(gain).connect(ctx.destination);
      o.start(at);
      o.stop(at + length + 0.01);
    }
  } catch {}
}
function walkMushroom(m, incoming, area, track) {
  const target = incoming || m.roundTrip
    ? document.querySelector('.placed[data-prop="101"]')
    : null;
  const room = me.room;
  const r = track.getBoundingClientRect();
  const rect = target?.querySelector("svg")?.getBoundingClientRect();
  const tray = track.querySelector(".playmat").getBoundingClientRect();
  const direction = m.x <= 0.5 ? 1 : -1;
  const origin = m.origin;
  const width =
    rect?.width ||
    Math.min(72, Math.max(42, (origin?.width || 56) * 1.12));
  const height = width * 0.8;
  const y = rect
    ? rect.bottom - r.top
    : (origin?.bottom ?? m.y * r.height + 20);
  const startX = incoming
    ? direction === 1
      ? -width * 0.5
      : r.width + width * 0.5
    : (origin?.x ?? m.x * r.width);
  const endX = m.roundTrip ? startX+direction*Math.min(140,r.width*.23) : rect
    ? rect.left - r.left + rect.width / 2
    : direction === 1
      ? r.width + width * 0.5
      : -width * 0.5;
  const floor = Math.min(r.height - 13, Math.max(tray.top - r.top + 16, y));
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const actor = document.createElement("span");
  actor.className = "walker bootWalk";
  actor.style.width = width + "px";
  actor.innerHTML =
    '<i class="cap">' +
    art(101) +
    '<i class="shoe"></i><i class="shoe"></i></i>';
  const cap = actor.firstElementChild;
  const shoes = cap.querySelectorAll(".shoe");
  area.append(actor);
  if (target) target.style.visibility = "hidden";
  const grow = incoming ? 0 : 430,
    count = incoming ? 11 : 10,
    beat = 188;
  const duration = reduced ? 420 : grow + count * beat + (incoming ? 310 : 0);
  const started = performance.now();
  let last = 0,
    finished = false;
  function end() {
    if (finished) return;
    finished = true;
    area.remove();
    if ((incoming || m.roundTrip) && me.room === room) {
      const mushroom = layout(room).objects.find((o) => o.id === 101);
      if (mushroom) delete mushroom.arrives;
      document
        .querySelector('.placed[data-prop="101"]')
        ?.style.removeProperty("visibility");
    }
  }
  function frame() {
    if (me.room !== room || !$("town").hidden || !area.isConnected) {
      end();
      return;
    }
    const elapsed = performance.now() - started;
    if (elapsed >= duration) {
      end();
      return;
    }
    const f = Math.min(1, Math.max(0, (elapsed - grow) / (count * beat)));
    const hop = Math.sin(Math.PI * ((f * count) % 1));
    const stride = Math.sin(Math.PI * f * count);
    const progress = grow ? Math.min(elapsed / grow, 1) : 1;
    const shrink = incoming ? Math.max(0, (elapsed - count * beat) / 310) : 0;
    const bounce = Math.sin(shrink * Math.PI);
    const scale =
      1 +
      ((origin?.width || width) / width - 1) * (1 - progress) ** 2 +
      0.22 * Math.sin(progress * Math.PI) + (incoming?0:.18*Math.sin(f*Math.PI));
    const x = reduced
      ? incoming
        ? endX
        : startX
      : startX + (endX - startX) * (m.roundTrip?Math.sin(f*Math.PI):f);
    const footY = incoming
      ? floor + (y - floor) * f
      : y + (floor - y) * Math.min(1, f * 4);
    actor.style.transform =
      "translate(" +
      Math.round(x - width / 2) +
      "px," +
      Math.round(footY - height - (reduced ? 0 : hop * 6)) +
      "px)";
    cap.style.transform = reduced
      ? "none"
      : "rotate(" +
        stride * 5 +
        "deg) scale(" +
        scale * (1 + 0.1 * bounce) +
        "," +
        scale * (1 - 0.18 * bounce) +
        ")";
    for (let i = 0; i < 2; i++) {
      const leg = i === 0 ? stride : -stride;
      shoes[i].style.transform =
        "translate(" +
        Math.round(leg * 9) +
        "px," +
        Math.round(-Math.max(0, leg) * 10) +
        "px)";
      shoes[i].style.opacity = reduced
        ? 0
        : Math.min(1, progress * 3, (1 - shrink) * 3);
    }
    const step = Math.floor(f * count);
    if (step > last) {
      last = step;
      stepNoise(step, incoming && step === count);
    }
    if (reduced)
      actor.style.opacity = incoming
        ? elapsed / duration
        : 1 - elapsed / duration;
    requestAnimationFrame(frame);
  }
  frame();
  setTimeout(end, duration + 100);
}
window.prepareVisit = () => {
  if (!new URLSearchParams(location.search).has("visits")) return;
  for (let i = 0; i < rooms.length; i++) {
    const d = ensure(layout(i));
    d.objects = d.objects.filter((o) => o.id !== 101);
    d.slots = d.slots?.map((v) => (v === 101 ? null : v));
  }
  layout(me.room).objects.push(placed(101, 38, 72));
  renderDecor();
};
