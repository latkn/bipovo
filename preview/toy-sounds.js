const soundTimes = new Map();
// The desktop CSP permits local media blobs, but not data: media URLs.
const clipUrls=new Map();
function clipUrl(name,encoded){
  if(!window.__TAURI_INTERNALS__)return "data:audio/mpeg;base64,"+encoded;
  if(!clipUrls.has(name)){
    const bytes=Uint8Array.from(atob(encoded),c=>c.charCodeAt(0));
    clipUrls.set(name,URL.createObjectURL(new Blob([bytes],{type:"audio/mpeg"})));
  }
  return clipUrls.get(name);
}
const clipsByToy="__TOY_CLIPS__";
const toyEffects={
  bite:["crunch",1],
  daily9:["tom",1],
  tumble:["tumble",1],
  lampOn:["pull",1.04],lampOff:["pull",.91],
  garlandOn:["switch",1.08],garlandOff:["switch",.89],
  printerFeed:["feed",1],discard:["bin",1],read:["page",1],bonsai:["leaf",1],
  daily6:["potion",1],play4:["float",1],flipchart:["board",1],windClock:["clock",1],
  cassette:["deck",1],chest:["chest",1],pine:["pine",1],steam:["steam",1],
  photo:["paper",1],grow:["sprout",1],jump:["bounce",1],hide:["hide",1]
};
window.playCabinEffect=kind=>{if(Object.hasOwn(toyEffects,kind))toySound(kind)};
let lastToySound = -Infinity;
function toySound(kind) {
  if (silent(me) || me.away || me.mode !== "open") return;
  const now = performance.now();
  if (
    now - (soundTimes.get(kind) ?? -Infinity) <
    (kind === "bite" ? 730 : kind === "daily3" ? 850 : kind === "daily9" ? 240 : 360)
  )
    return;
  if (now - lastToySound < 240) return;
  lastToySound = now;
  soundTimes.set(kind, now);
  try {
    const prefs = JSON.parse(localStorage.getItem("bipovo.sounds.v1") || "{}");
    if (prefs?.toys === false) return;
    const recorded = Object.hasOwn(toyEffects,kind) || kind==="frog";
    const level = Math.min(100, Math.max(0, prefs?.level ?? 35)) * (recorded ? 0.58 : 0.42);
    if (!level) return;
    if(Object.hasOwn(toyEffects,kind)){
      const [name,rate]=toyEffects[kind];
      const sound=new Audio(clipUrl(name,clipsByToy[name]));
      sound.preservesPitch=false;
      sound.playbackRate=rate+(Math.random()-.5)*.045;
      sound.volume=level/100*.65;
      void window.playVillageClip(sound).catch(()=>{});
      return;
    }
    if(kind==="frog"){
      const croak=new Audio(clipUrl("frog","__FROG_MP3__"));
      croak.volume=level/100;
      void window.playVillageClip(croak).catch(()=>{});
      return;
    }
    fx ??= window.villageAudio();
    if (fx.state === "suspended") void fx.resume();
    const t = fx.currentTime + 0.012;
    function tone(f, start, duration, v, end = f, wave = "sine") {
      const osc = fx.createOscillator(),
        gain = fx.createGain(),
        at = t + start;
      osc.type = wave;
      osc.frequency.setValueAtTime(f, at);
      osc.frequency.exponentialRampToValueAtTime(end, at + duration * 0.8);
      gain.gain.setValueAtTime(0.00001, at);
      gain.gain.linearRampToValueAtTime(
        (v * level) / 100,
        at + Math.min(0.018, duration * 0.12),
      );
      gain.gain.exponentialRampToValueAtTime(0.00001, at + duration);
      osc.connect(gain).connect(fx.destination);
      osc.start(at);
      osc.stop(at + duration + 0.01);
    }
    function air(start, duration, center, vol) {
      const buffer = fx.createBuffer(
        1,
        Math.ceil(fx.sampleRate * duration),
        fx.sampleRate,
      );
      const samples = buffer.getChannelData(0);
      for (let i = 0; i < samples.length; i++)
        samples[i] =
          (Math.random() * 2 - 1) *
          Math.sin((Math.PI * i) / samples.length) ** 2;
      const source = fx.createBufferSource(),
        filter = fx.createBiquadFilter(),
        gain = fx.createGain();
      source.buffer = buffer;
      filter.type = "bandpass";
      filter.frequency.value = center;
      filter.Q.value = 1.5;
      gain.gain.value = (vol * level) / 100;
      source.connect(filter).connect(gain).connect(fx.destination);
      source.start(t + start);
    }
    function pluck(f, s, d = 0.55, v = 0.105) {
      tone(f, s, d, v);
      tone(f * 2.005, s, d * 0.47, v * 0.18);
      tone(f * 0.997, s + 0.058, d, v * 0.26);
    }
    function reed(s, f, d) {
      for (const [h, a] of [
        [1, 0.125],
        [2, 0.065],
        [3, 0.028],
        [4, 0.01],
      ])
        tone(h * f, s, d, a, h * f * 0.6);
      air(s, 0.13, 790, 0.055);
    }
    // Short, quiet cues. The fruit gets a hollow knock followed by a wet crack.
    if (kind === "melonHit" || kind === "melonSplit") {
      tone(158, 0, 0.29, 0.12, 72);
      tone(91, 0.012, 0.23, 0.065, 58);
      tone(296, 0.014, 0.1, 0.036, 213);
      if (kind === "melonSplit") {
        air(0.06, 0.12, 1240, 0.14);
        air(0.12, 0.32, 530, 0.11);
        [310, 246, 405, 294].forEach((f, i) =>
          tone(f, 0.11 + i * 0.05, 0.14, 0.042, f * 0.58),
        );
        [392, 494, 587].forEach((f, i) =>
          pluck(f, 0.35 + i * 0.09, 0.48, 0.034),
        );
      }
      return;
    }
    const cues = {
      roundWin: [330, 415, 494],
      play0: [330],
      play1: [220, 294, 247],
      play2: [392, 330],
      play3: [246],
      play5: [523, 392],
      play6: [294, 220],
      play7: [220],
      play8: [440, 554],
      play9: [262],
      play11: [330, 494],
      patchMiss: [247, 196],
      balloonPop: [180],
      fusePop: [140],
      postPlane: [392, 494],

      postStars: [494, 587, 740],
    };
    if (Object.hasOwn(cues, kind)) {
      if (["play1", "play3", "play8", "postPlane"].includes(kind))
        air(0, 0.1, 860, 0.052);
      if (kind.endsWith("Pop")) air(0, 0.2, 540, 0.12);
      cues[kind].forEach((f, i) =>
        tone(
          f,
          0.085 * i,
          kind === "roundWin" ? 0.42 : 0.21,
          0.045,
          kind === "play9" || kind === "play7"
            ? f * 1.6
            : kind.endsWith("Pop")
              ? 75
              : f,
        ),
      );
      return;
    }
    if (kind === "boo") {
      tone(310, 0, 0.64, 0.105, 575);
      tone(575, 0.42, 0.86, 0.08, 223);
      tone(581, 0.43, 0.78, 0.045, 227);
      air(0.28, 0.92, 610, 0.012);
      return;
    }
    if (kind === "lights") {
      tone(330, 0, 0.42, 0.033);
      tone(494, 0.105, 0.52, 0.021);
      return;
    }
    const tunes = {
      bloom: [349, 440, 523],
      flower: [392, 587],

      lava: [196, 277],
      bubble: [370, 523, 659],
    };
    if (Object.hasOwn(tunes, kind)) {
      tunes[kind].forEach((f, i) =>
          tone(f, i * 0.083, 0.32, 0.052, kind === "bubble" ? f * 1.5 : f),
      );
      return;
    }
    if (kind === "royal") {
      reed(0, 355, 0.28);
      reed(0.21, 410, 0.25);
      reed(0.43, 490, 0.42);
      pluck(659, 0.62, 0.56, 0.052);
      pluck(880, 0.78, 0.74, 0.042);
      return;
    }
    if(kind==="thud"){
      air(0, .28, 380, .12);
      tone(156,0,.4,.19,45);
      tone(335,.12,.17,.052,135);
      return;
    }
    if(kind==="march"){
      for(let i=0;i<8;i++)tone(i%2?145:185,i*.215,.15,.105,76);
      return;
    }
    if(kind==="duckVisit"){
      // A low call, three squeaky replies and a late straggler.
      for(const [at,f] of [[.08,222],[.48,361],[.66,389],[.85,323],[1.38,238],[1.86,432]]){
        tone(f*.69,at,.09,.075,f,"triangle");
        tone(f,at+.035,.21,.091,f*.56,"triangle");
        tone(f*2,at+.032,.16,.041,f*1.14);
        air(at,.09,940,.032);
      }
      return;
    }
    if (kind === "postDucks") {
      [
        [0, 286],
        [0.26, 335],
        [0.52, 310],
        [0.65, 380],
        [1.02, 278],
        [1.28, 337],
        [1.41, 303],
        [1.78, 353],
      ].forEach(([at, f], i) => {
        const d = i % 3 === 0 ? 0.19 : 0.14;
        tone(f, at, d, 0.069, f * 0.64);
        tone(f * 2, at, d, 0.033, f * 1.3);
        tone(f * 3, at, d, 0.013, f * 1.85);
        air(at, 0.075, 750, 0.02);
      });
      return;
    }
    if (kind === "duck") {
      reed(0, 320, 0.29);
      reed(0.19, 282, 0.23);
      return;
    }
    if (kind === "print") {
      air(0, 0.06, 1100, 0.22);
      tone(440, 0.05, 0.12, 0.08, 230);
      air(0.11, 0.35, 620, 0.1);
      return;
    }
    const n = +kind.slice(5);
    switch (n) {
      case 0:
        [0, 0.105, 0.2, 0.29, 0.357].forEach((s, i) => {
          tone(450 - i * 39, s, 0.085, 0.12 - i * 0.011, 169);
          air(s, 0.043, 1280, 0.13);
        });
        break;
      case 1:
        pluck(784, 0, 0.4);
        pluck(1046, 0.12, 0.5, 0.065);
        break;
      case 2:
        [293.66, 440, 554.36].forEach((f, i) =>
          pluck(f, 0.09 * i, 0.93, 0.062),
        );
        break;
      case 3:
        [330, 415, 494].forEach((f, i) => {
          air(i * 0.24, 0.08, 680, 0.08);
          pluck(f, 0.33 + i * 0.26, 0.4, 0.075);
        });
        break;
      case 4:
        reed(0, 216, 0.27);
        reed(0.13, 184, 0.25);
        break;
      case 5:
        air(0, 1.3, 370, 0.26);
        tone(138, 0.12, 0.88, 0.08, 671, "triangle");
        air(1.43, 1, 680, 0.12);
        tone(490, 1.46, 0.86, 0.053, 220);
        air(3.21, 1, 480, 0.11);
        tone(280, 3.38, 0.75, 0.05, 705);
        break;
      case 10:
        [290, 392, 520, 660].forEach((f, i) =>
          tone(f, 0.11 * i, 0.16, 0.098, f * 1.52),
        );
        break;
      case 7:
        [440, 392, 294, 220, 330].forEach((f, i) =>
          pluck(f, 0.14 * i, 0.41, 0.068),
        );
        break;
      case 8:
        pluck(523.25, 0, 1.35, 0.098);
        tone(785, 0.05, 1, 0.034);
        break;
      case 11:
        air(0, 0.15, 740, 0.25);
        [523, 659, 784, 1046].forEach((f, i) =>
          pluck(f, 0.06 * i, 0.54, 0.055),
        );
        break;
    }
  } catch {}
}
