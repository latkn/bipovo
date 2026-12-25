(() => {
  if (widgetOnly || restOnly || !window.AudioContext) return;
  const settings = {
    arrive: true,
    room: true,
    back: true,
    wave: true,
    "meow": true,
    prepare: true,
    overrun: true,
    breakStart: true,
    breakEnd: true,
    level: 35,
  };
  const labels = {
    arrive: "Кто-то вошёл в деревню",
    room: "Кто-то вошёл в мой домик",
    back: "Кто-то вернулся с перерыва",
    wave: "Мне помахали",
    "meow": "Мяуканье кота",
    prepare: "Обратный отсчёт перед перерывом",
    overrun: "Напоминание о перерыве каждые две минуты",
    breakStart: "Начало перерыва",
    breakEnd: "Конец перерыва",
  };
  if (document.querySelector("meta[name=bipovo-toys]")) {
    settings.toys = true;
    labels.toys = "Звуки предметов";
  }
  const store = "bipovo.sounds.v1";
  try {
    const saved = JSON.parse(localStorage.getItem(store));
    for (const id of Object.keys(labels))
      if (typeof saved?.[id] === "boolean") settings[id] = saved[id];
    if (Number.isFinite(saved?.level))
      settings.level = Math.max(0, Math.min(100, saved.level));
  } catch {}
  let ctx,
    lastCue = -Infinity,
    lastWave = -Infinity,
    lastCat = -Infinity;
  function play(kind, preview = false) {
    if (!settings[kind] || !settings.level || !Object.hasOwn(labels, kind))
      return;
    if (
      !preview &&
      (performance.now() - lastCue < 1600 || me.away || me.mode !== "open")
    )
      return;
    if (kind === "wave" && !preview) {
      if (performance.now() - lastWave < 5000) return;
      lastWave = performance.now();
    }
    lastCue = performance.now();
    ctx ??= window.villageAudio?.() ?? new AudioContext();
    if (ctx.state === "suspended") {
      // Never replay stale notifications on a later interaction.
      const triggered = lastCue;
      ctx
        .resume()
        .then(() => {
          if (triggered === lastCue && performance.now() - triggered < 450)
            synth(kind);
        })
        .catch(() => {});
    } else synth(kind);
  }
  window.cabinKnock = beat => {
    if(!settings.level || settings.toys===false || document.hidden || me.mode!=="open")return;
    ctx ??= window.villageAudio?.() ?? new AudioContext();
    if(ctx.state==="suspended")ctx.resume().catch(()=>{});
    synth(beat);
  };
  function synth(kind) {
    const t = ctx.currentTime + 0.01;
    function tone(hz, at, length, level, voice = "triangle", contour) {
      const o = ctx.createOscillator(),
        amp = ctx.createGain(),
        start = t + at;
      o.type = voice;
      o.frequency.setValueAtTime(hz, start);
      for (const [offset, freq] of contour || [])
        o.frequency.exponentialRampToValueAtTime(freq, start + offset);
      amp.gain.setValueAtTime(0, start);
      amp.gain.linearRampToValueAtTime(
        level * settings.level * 0.001,
        start + (typeof kind==="number"?0.003:0.025),
      );
      amp.gain.exponentialRampToValueAtTime(0.0001, start + length);
      o.connect(amp).connect(ctx.destination);
      o.start(start);
      o.stop(start + length);
    }
    if(typeof kind==="number"){
      if(kind===7){
        tone(186,0,.24,.92,"triangle",[[.095,62]]);
        tone(460,0,.065,.42,"triangle",[[.033,160]]);
        tone(658,.11,.21,.32,"sine");
        tone(988,.20,.32,.23,"sine");
      }else{
        const f=[196,220,247,261,294,330,392][kind];
        tone(f*1.35,0,.115,.56,"sine",[[.028,f]]);
        tone(f*3,0,.046,.16,"triangle",[[.018,f*2]]);
      }
      return;
    }
    if (kind === "wave") {
      tone(368, 0, 0.19, 0.46, "sine", [[0.048, 440], [0.15, 421]]);
      tone(494, 0.112, 0.27, 0.42, "sine", [[0.054, 659], [0.21, 623]]);
      return;
    }
    if (kind === "meow") {
      for (const k of [1, 2, 3])
        tone(395 * k, 0, 0.68, 1.15 / k, "sine", [
          [0.085, 655 * k],
          [0.18, 702 * k],
          [0.32, 506 * k],
          [0.54, 322 * k],
        ]);
      return;
    }
    if (kind === "toys") { tone(330, 0, 0.4, 0.22, "sine"); return; }
    if (kind === "prepare") { tone(784, 0, 0.12, 0.48, "sine"); return; }
    if (kind === "overrun") {
      for (let i=0;i<3;i++) tone(740, i*0.21, 0.135, 0.45, "sine");
      return;
    }
    const notesByCue = {
      breakStart: [784, 659, 523, 392],
      breakEnd: [523, 659, 784, 1047],
      arrive: [523, 659, 784],
      room: [587, 880],
      back: [784, 659, 988],
    }[kind];
    const rest = kind.startsWith("break");
    notesByCue.forEach((f, i) => tone(f, (rest ? 0.19 : 0.11) * i, rest ? 0.55 : 0.4, 0.65));
  }
  window.playVillageCue = (kind, force = false) => play(kind, force);
  $("kitty")?.addEventListener("click", () => {
    if (!settings.meow || performance.now() - lastCat < 4000) return;
    lastCat = performance.now();
    bridge("meow");
  });
  function addSettings() {
    const anchor = $("toneAnchor");
    if (!anchor || $("villageTones")) return;
    const block = document.createElement("details");
    block.id = "villageTones";
    block.open = true;
    block.className = "promptBox";
    block.innerHTML =
      '<summary>Звуки деревни</summary><label class="field">Громкость звуков<input type="range" min="0" max="100" data-cue="level" value="' +
      settings.level +
      '"></label>' +
      Object.entries(labels)
        .map(
          ([k, label]) =>
            '<label class="awayOption"><span>' +
            label +
            '</span><input type="checkbox" role="switch" data-cue="' +
            k +
            '" ' +
            (settings[k] ? "checked" : "") +
            "></label>",
        )
        .join("");
    block.addEventListener("change", (e) => {
      const key = e.target.dataset.cue;
      if (!Object.hasOwn(settings, key)) return;
      settings[key] = key === "level" ? +e.target.value : e.target.checked;
      try {
        localStorage.setItem(store, JSON.stringify(settings));
      } catch {}
      if (!tx)
        play(
          key === "level" ? Object.keys(labels).find((k) => settings[k]) : key,
          true,
        );
    });
    anchor.after(block);
  }
  new MutationObserver(addSettings).observe($("content"), { childList: true });
  addSettings();
})();
