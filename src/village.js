import { lang, t } from "./locale";
import latin from "./latin.json";
// Local SVG assets and original music, shared art from preview/bipovo.js and preview/start.js
const retroUI=true;const esc=s=>s;
const glyphs = {
  Ё: [10,0,31,16,30,16,31],
  0: [14, 17, 17, 17, 17, 17, 14],
  1: [4, 12, 4, 4, 4, 4, 14],
  2: [14, 17, 1, 2, 4, 8, 31],
  3: [30, 1, 1, 14, 1, 1, 30],
  4: [2, 6, 10, 18, 31, 2, 2],
  5: [31, 16, 16, 30, 1, 1, 30],
  6: [14, 16, 16, 30, 17, 17, 14],
  7: [31, 1, 2, 4, 8, 8, 8],
  8: [14, 17, 17, 14, 17, 17, 14],
  9: [14, 17, 17, 15, 1, 1, 14],
  ":": [0, 4, 4, 0, 4, 4, 0],
  А: [14, 17, 17, 31, 17, 17, 17],
  Б: [31, 16, 16, 30, 17, 17, 30],
  В: [30, 17, 17, 30, 17, 17, 30],
  Г: [31, 16, 16, 16, 16, 16, 16],
  Д: [6, 10, 10, 10, 10, 31, 17],
  Е: [31, 16, 16, 30, 16, 16, 31],
  З: [14, 17, 1, 6, 1, 17, 14],
  И: [17, 17, 19, 21, 25, 17, 17],
  Й: [10, 4, 17, 19, 21, 25, 17],
  К: [17, 18, 20, 24, 20, 18, 17],
  Л: [7, 9, 9, 9, 9, 9, 17],
  М: [17, 27, 21, 21, 17, 17, 17],
  Н: [17, 17, 17, 31, 17, 17, 17],
  О: [14, 17, 17, 17, 17, 17, 14],
  П: [31, 17, 17, 17, 17, 17, 17],
  Р: [30, 17, 17, 30, 16, 16, 16],
  С: [15, 16, 16, 16, 16, 16, 15],
  Т: [31, 4, 4, 4, 4, 4, 4],
  У: [17, 17, 17, 15, 1, 1, 14],
  Ф: [4, 14, 21, 21, 21, 14, 4],
  Ц: [18, 18, 18, 18, 18, 31, 1],
  Ч: [17, 17, 17, 15, 1, 1, 1],
  Ш: [21, 21, 21, 21, 21, 21, 31],
  Ы: [17, 17, 17, 25, 21, 21, 25],
  Ь: [16, 16, 16, 30, 17, 17, 30],
  Я: [15, 17, 17, 15, 5, 9, 17],
  " ": [],
};
Object.assign(glyphs,latin);
function heading(title) {
  const letters = [...title.toUpperCase()];
  if (!retroUI || (letters.length > 19 && title !== "Деревня удалёнщиков") || letters.some((c) => !glyphs[c]))
    return esc(title);
  let path = "",
    width = 0;
  for (const c of letters) {
    glyphs[c].forEach((row, y) => {
      for (let x = 0; x < 5; x++)
        if (row & (16 >> x)) path += "M" + (width + x) + " " + y + "h1v1h-1z";
    });
    width += c === " " ? 4 : 6;
  }
  return (
    '<svg class="bitmap" role="img" aria-label="' +
    esc(title) +
    '" viewBox="0 0 ' +
    width +
    ' 7" width="' +
    width * 2 +
    '" fill="currentColor" shape-rendering="crispEdges"><path d="' +
    path +
    '"/></svg>'
  );
}

 glyphs.Щ=[21,21,21,21,21,31,1];
const ink = "#171831",
    gold = "#ffd485",
    mint = "#7de3c0";
  let seed = 48;
  const rnd = (n) =>
    Math.floor(((seed = (seed * 16807) % 2147483647) / 2147483647) * n);
  const r = (x, y, w, h, c, extra = "") =>
    '<rect x="' +
    x +
    '" y="' +
    y +
    '" width="' +
    w +
    '" height="' +
    h +
    '" fill="' +
    c +
    '" ' +
    extra +
    "/>";
  const g = (x, y, s, k = 1) =>
    '<g transform="translate(' +
    x +
    " " +
    y +
    ") scale(" +
    k +
    ')">' +
    s +
    "</g>";
  const svg = (body, cl, v, attr = "") =>
    '<svg aria-hidden="true" class="' +
    cl +
    '" viewBox="0 0 ' +
    v +
    '" shape-rendering="crispEdges" ' +
    attr +
    ">" +
    body +
    "</svg>";
  let stars = "";
  for (let i = 0; i < 165; i++) {
    let x = rnd(450),
      y = rnd(220);
    stars += r(
      x,
      y,
      1,
      1,
      ["#7772ae", "#ffdfab", "#b4c3fa"][i % 3],
      'class="star" style="animation-delay:-' + rnd(30) / 10 + 's"',
    );
    if (i % 14 === 0)
      stars += r(x - 1, y, 3, 1, gold) + r(x, y - 1, 1, 3, gold);
  }
  stars += g(
    369,
    32,
    r(3, 0, 9, 15, "#ffecb1") +
      r(0, 3, 15, 9, "#ffecb1") +
      r(1, 1, 13, 13, "#ffecb1") +
      r(6, -1, 10, 11, "#232046") +
      r(4, 1, 9, 7, "#232046"),
  );

  const season = Math.floor(((new Date().getMonth() + 1) % 12) / 3);
  const winter = season === 0;
  const needles = [
    ["#7192bb", "#accdec", "#f1fbff"],
    ["#286760", "#57a575", "#aad981"],
    ["#23505c", "#30676a", "#39847b"],
    ["#944359", "#ce6246", "#ffb456"],
  ][season];
  let land = "";
  for (let layer = 0; layer < 3; layer++) {
    const color = ["#474674", "#30365e", "#1a2446"][layer];
    for (let x = -100; x < 510; x += 3) {
      const y = Math.round(
        68 +
          layer * 11 +
          6 * Math.sin(x / 22 + layer) +
          4 * Math.cos(x / 13) +
          rnd(3),
      );
      land += r(x, y, 3, 110 - y, color);
    }
  }
  function pine(x, y, k) {
    let s = r(-1, -10, 3, 10, "#38243c");
    for (let i = 0; i < 3; i++)
      for (let j = 0; j < 5; j++) {
        const w = j + 3 - i;
        s +=
          r(-w, -15 - i * 5 + j * 2, w * 2 + 1, 2, ink) +
          r(1 - w, -15 - i * 5 + j * 2, w, 2, needles[i]);
      }
    land += g(x, y, s, k);
  }
  for (let i = 0; i < 55; i++)
    pine(rnd(425) - 12, 100 + rnd(8), [1, 1, 1.5, 2][rnd(4)]);
  for (let y = 0; y < 40; y += 2) {
    const edge = 5 + Math.round((y * y) / 20);
    land += r(
      edge,
      104 + y,
      400 - edge * 2,
      2,
      y < 16
        ? ["#c2d5fa", "#559775", "#30605e", "#a76148"][season]
        : y < 21
          ? "#204051"
          : y < 24
            ? "#141c38"
            : "#20203e",
    );
  }
  for (let i = 0; i < 220; i++) {
    let x = 12 + rnd(375),
      y = 105 + rnd(13);
    land += r(
      x,
      y,
      rnd(4) + 1,
      1,
      [
        ["#fffaff", "#97b4e3", "#aec8ed"],
        ["#ffafcc", "#bddd79", "#fcf6bf"],
        ["#418875", "#224552", "#3d716d"],
        ["#faad5c", "#d87743", "#ffdd78"],
      ][season][i % 3],
    );
  }
  land += r(33, 112, 334, 6, "#a96769") + r(33, 112, 334, 2, "#d49578");
  for (let i = 0; i < 70; i++)
    land += r(35 + rnd(325), 113 + rnd(4), 3, 1, "#e2a982");
  for (let i = 0; i < 46; i++)
    land += r(
      60 + rnd(280),
      129 + rnd(14),
      rnd(13) + 2,
      1,
      ["#373661", "#464679", "#26305b"][i % 3],
    );
  for (let x of [126, 274]) {
    land +=
      r(x - 1, 87, 3, 27, ink) +
      r(x - 3, 85, 7, 9, ink) +
      r(x - 2, 86, 5, 6, gold) +
      r(x - 1, 87, 3, 4, "#fffada") +
      r(x - 2, 112, 5, 2, ink);
  }
  function building(x, i) {
    const roof = ["#df7655", "#5ba8a5", "#aa77ba"][i],
      bright = ["#ffaf67", "#8bddc4", "#e0a1e5"][i];
    let s =
      r(-42, 105, 84, 4, "#203748") +
      r(-36, 70, 72, 37, ink) +
      r(-34, 73, 68, 31, "#633f52");
    for (let j = 0; j < 7; j++) s += r(-33, 77 + j * 4, 66, 3, "#905461");
    s +=
      r(19, 46, 9, 24, ink) +
      r(21, 46, 5, 16, "#bd6e58") +
      r(17, 45, 13, 4, ink) +
      r(18, 45, 11, 2, "#de9270");
    for (let j = 0; j < 3; j++)
      s += r(
        21 + j * 3,
        40 - j * 4,
        4 + j * 2,
        3,
        "#a9a4c4",
        'class="puff" style="animation-delay:-' + j + 's"',
      );
    if (i === 1) {
      s +=
        r(-2, 39, 4, 21, ink) +
        r(-7, 43, 14, 2, ink) +
        r(-2, 38, 4, 4, "#ff8072", 'class="fire"');
    }
    for (let j = 0; j < 11; j++) {
      const w = i === 1 ? 32 + Math.floor(j / 3) * 3 : 10 + j * 3;
      s +=
        r(-w - 2, 52 + j * 2, 2 * w + 4, 5, ink) +
        r(-w, 52 + j * 2, w * 2, 2, j % 3 ? roof : bright);
      if (j > 2) s += r(-w + 4 + rnd(w), 52 + j * 2, 4, 1, bright);
    }
    s += r(-42, 74, 84, 3, ink) + r(-40, 74, 80, 1, bright);
    for (let a of [-30, 12]) {
      s +=
        r(a, 81, 18, 18, ink) +
        r(a + 2, 83, 14, 13, "#ffad63") +
        r(a + 2, 84, 14, 8, "#ffe49e") +
        r(a + 8, 82, 2, 16, "#8e4d4a") +
        r(a, 88, 17, 1, "#8e4d4a") +
        r(a - 1, 98, 20, 2, bright);
    }
    s +=
      r(-9, 80, 18, 27, ink) +
      r(-7, 82, 14, 23, "#443149") +
      r(-5, 84, 10, 9, gold) +
      r(3, 96, 2, 2, gold) +
      r(-11, 105, 22, 3, "#ce8664") +
      r(-12, 108, 24, 4, "#e9ad78");
    s += r(-12, 56, 24, 16, ink) + r(-10, 58, 20, 12, "#31304b");
    const glyph = [
      [
        "#########",
        "#       #",
        "# #   # #",
        "#  ###  #",
        "#########",
        "   ###   ",
      ],
      ["  #   #  ", " #     # ", "#       #", " #     # ", "  #   #  "],
      [
        " # # #   ",
        "         ",
        "#########",
        "######  #",
        "#########",
        " ####    ",
      ],
    ][i];
    glyph.forEach((line, y) =>
      [...line].forEach((a, x) => {
        if (a === "#")
          s += r(x * 2 - 9, 59 + y * 1.7, 2, 1.7, i === 1 ? mint : gold);
      }),
    );
    for (let j = 0; j < 8; j++)
      s += r(
        -35 + j * 10,
        77,
        2,
        2,
        j % 2 ? mint : gold,
        'class="fire" style="animation-delay:-' + j / 4 + 's"',
      );

    if (winter) {
      s += r(17, 44, 13, 2, "#f8fcff") + r(-40, 73, 80, 2, "#d1eaff");
      for (let j = 0; j < 4; j++) {
        const w = i === 1 ? 32 + Math.floor(j / 3) * 3 : 10 + j * 3;
        s += r(-w, 51 + 2 * j, 2 * w, 2, j === 3 ? "#a5c4ed" : "#f4fcff");
      }
      for (let j = -38; j < 40; j += 9)
        s += r(j, 75, 2, 1 + ((j + 38) % 4), "#e2f5ff");
    }
    land += g(x, 0, s);
  }
  [64, 200, 336].forEach(building);
  for (const x of [20, 105, 158, 242, 300, 382]) pine(x, 112, 1);
  for (let x of [46, 82, 181, 222, 316, 357]) {
    land +=
      r(x - 4, 106, 9, 7, ink) +
      r(x - 3, 107, 7, 4, "#344861") +
      r(x - 2, 108, 1, 2, mint) +
      r(x + 1, 108, 1, 2, mint) +
      r(x - 2, 113, 5, 1, ink);
  }

  for (let i = 0; i < (winter ? 110 : 32); i++) {
    const x = rnd(400),
      y = winter ? rnd(112) : 70 + rnd(41);
    land += r(
      x,
      y,
      i % 5 ? 1 : 2,
      1,
      ["#f2fcff", "#ffb6df", "#fff88c", "#ffac55"][season],
      'class="seasonDot" style="animation-delay:-' + (i % 13) + 's"',
    );
  }
  
// Paint small seamless strips once. Only their positions change while the menu is visible.
function polarSky() {
  const tile=(h,paint)=>{
    const sheet=document.createElement("canvas");
    sheet.width=480;sheet.height=h;
    const c=sheet.getContext("2d");
    if(!c)return "";
    paint(c);
    return sheet.toDataURL();
  };
  const ribbon=(phase,color)=>tile(110,c=>{
    for(let x=0;x<480;x++){
      const a=x*Math.PI/240;
      const bottom=Math.round(68+16*Math.sin(a*2+phase)+7*Math.cos(a*3+phase)+4*Math.sin(a*5));
      const height=Math.round(44+11*Math.cos(3*a)+6*Math.cos(51*a+phase));
      const brightness=.65+.22*Math.sin(7*a+phase)+.12*Math.cos(97*a);
      c.fillStyle=color;
      for(let y=0;y<height;y++){
        c.globalAlpha=brightness*Math.round(12*(1-y/height)**1.65)/12;
        c.fillRect(x,bottom-y,1,1);
      }
      c.globalAlpha=brightness*.45;
      c.fillRect(x,bottom+1,1,2);
    }
  });
  const forest=tile(100,c=>{
    for(let i=0;i<3;i++){
      c.fillStyle=["#49416c","#302d55","#171933"][i];
      for(let x=0;x<480;x++){
        const a=x*Math.PI/240;
        const y=Math.round(41+i*22+13*Math.cos(a*2+i)+5*Math.sin(5*a+i)+3*Math.cos(9*a));
        c.fillRect(x,y,1,100-y);
        if(i===0 || x%(i===1?6:12)!==0)continue;
        const h=10+Math.round((1+Math.cos(73*a+i))* (i===1?5:12));
        for(let k=0;k<h;k+=2){
          const w=Math.floor(k*.18)+(k%8>3?1:0);
          c.fillRect(x-w,y-h+k,1+2*w,3);
        }
      }
    }
  });
  return '<div class="polarSky" aria-hidden="true">'+[ribbon(.85,"#977bff"),ribbon(0,"#43ddb5"),forest].map(src=>'<i style="background-image:url('+src+')"></i>').join("")+'</div>';
}
export const starsSVG=svg(stars,"sky","450 280",'preserveAspectRatio="xMidYMid slice"')+polarSky(),landSVG=svg(land,"land","400 150");
export const atlasTitle=heading(t("Мои деревни","My villages")),brand=heading(t("Бипово","Bipovo")),subtitle=heading(t("Деревня удалёнщиков","Remote village"));
const art = {
    home: [
      "      y   ",
      "     yy   ",
      "  rrrr b  ",
      " rrrrrrr  ",
      "rrrrrrrrr ",
      " ooooobo  ",
      " oyyobbo  ",
      " oyyobbo  ",
      " bbbbbbb  ",
    ],
    mail: [
      "          ",
      "  wwwwwww ",
      " wrwwwwwrw",
      " wwrwwwrww",
      " wwwrwrwww",
      " wwwwrwwww",
      " wwwwwwwww",
      " wwwwwwwww",
      "          ",
    ],
    key: [
      "   yyyy    ",
      "  yy  yy   ",
      "  yy  yy   ",
      "   yyyy    ",
      "    yy     ",
      "    yyyy   ",
      "    yy     ",
      "    yyyy   ",
      "           ",
    ],
    seal: [
      "    rr     ",
      "   rrrr    ",
      "  rryyrr   ",
      " rrywwyrr  ",
      "  rryyrr   ",
      "   rrrr    ",
      "  rr  rr   ",
      "  r    r   ",
    ],
  };

function pixel(id) {
    const colors = {
      w: "#fff4bb",
      r: "#da5a50",
      y: "#ffcc5d",
      o: "#e58c54",
      b: "#663646",
    };
    return (
      '<svg class="stampIcon" aria-hidden="true" viewBox="0 0 11 9" shape-rendering="crispEdges">' +
      art[id]
        .map((row, y) =>
          [...row]
            .map((c, x) =>
              c === " "
                ? ""
                : '<rect x="' +
                  x +
                  '" y="' +
                  y +
                  '" width="1" height="1" fill="' +
                  colors[c] +
                  '"/>',
            )
            .join(""),
        )
        .join("") +
      "</svg>"
    );
  }
export const home=pixel("home"),letter=pixel("mail");
export function menuMusic(panel) {
    const key = document.createElement("button");
    key.id = "menuTune";
    key.innerHTML =
      '<svg viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M5 3h4V2h5v10h-1v1h-3v-1H9v-2h1V9h2V5H9v1H7v8H6v1H3v-1H2v-2h1v-1h2Z"/><path class="slash" stroke="#ff9578" stroke-width="2" d="M1 1l14 14"/></svg>';
    panel.append(key);
    let disposed=false, outputGain, ctx,
      timer,
      enabled = true;
    try {
      enabled = localStorage.getItem("bipovo.tune") !== "off";
    } catch {}
    function paint() {
      key.setAttribute("aria-pressed", String(enabled));
      key.title = enabled ? t("Выключить музыку","Mute music") : t("Включить музыку","Play music");
      key.setAttribute("aria-label", key.title);
    }
    function stop(musicOnly=false) {
      clearTimeout(timer);
      outputGain?.disconnect();
      outputGain=null;
      if(musicOnly)return;
      if(ctx && ctx.state!=="closed")void ctx.close().catch(()=>{});
      ctx = null;
    }
    function audio(){
      if(disposed || document.hidden || !panel.isConnected || !window.AudioContext)return;
      if(!ctx){
        if(window.villageAudio) ctx=window.villageAudio();
        else {
          // The login screen can play before the studio scripts load.
          const output=localStorage.getItem("bipovo.output");
          ctx=new AudioContext();
          if(output && ctx.setSinkId)void ctx.setSinkId(output).catch(()=>{});
          const early=ctx;
          (window.bipovoAudioContexts ??= new Set()).add(early);
          early.addEventListener("statechange",()=>{
            if(early.state==="closed")window.bipovoAudioContexts.delete(early);
          });
        }
      }
      if(ctx.state==="suspended" && navigator.userActivation?.hasBeenActive)void ctx.resume().catch(()=>{});
      return ctx;
    }
    function play() {
      if(!enabled)return;
      const ac=audio();
      if(!ac || outputGain)return;
      const master=outputGain=ac.createGain();
      master.gain.value=.032;
      master.connect(ac.destination);
      function note(n, t, d, v, type = "triangle") {
        if (!n) return;
        const o = ac.createOscillator(),
          a = ac.createGain();
        o.type = type;
        o.frequency.value = 440 * 2 ** ((n - 69) / 12);
        a.gain.setValueAtTime(0, t);
        a.gain.linearRampToValueAtTime(v, t + 0.025);
        a.gain.exponentialRampToValueAtTime(0.0001, t + d);
        o.connect(a).connect(master);
        o.start(t);
        o.stop(t + d);
      }
      const chords = [
        [48, 55, 64, 71],
        [43, 55, 62, 69],
        [45, 52, 60, 67],
        [41, 53, 60, 69],
        [40, 52, 59, 67],
        [45, 52, 60, 67],
        [41, 53, 60, 67],
        [43, 55, 62, 69],
      ];
      const tune = [
        [76, 79, 83, 81],
        [79, 74, 0, 76],
        [72, 76, 79, 0],
        [77, 76, 72, 0],
        [71, 74, 79, 83],
        [81, 76, 72, 74],
        [76, 77, 81, 79],
        [74, 71, 0, 0],
        [79, 83, 86, 83],
        [81, 79, 74, 0],
        [76, 79, 84, 83],
        [81, 77, 76, 0],
        [79, 76, 71, 74],
        [72, 76, 79, 81],
        [77, 76, 74, 71],
        [72, 0, 0, 0],
      ];
      let bar = 0,
        t = ac.currentTime + 0.06;
      function queue() {
        if(disposed || ctx!==ac)return;
        if(!panel.isConnected){stop();return}
        while (t < ac.currentTime + 1) {
          const c = chords[bar % 8];
          note(c[0], t, 2.7, 0.85, "sine");
          [1, 2, 3, 2, 1, 2, 3, 2].forEach((k, i) =>
            note(c[k], t + i * 0.38, 0.87, 0.28),
          );
          tune[bar].forEach((n, i) =>
            note(n, t + [0, 0.76, 1.14, 1.9][i], 1.45, 0.64),
          );
          t += 3.04;
          bar = (bar + 1) % 16;
        }
        timer = setTimeout(queue, 350);
      }
      queue();
    }
    key.onclick = () => {
      enabled = !enabled;
      try {
        localStorage.setItem("bipovo.tune", enabled ? "on" : "off");
      } catch {}
      paint();
      if (enabled) play();
      else stop(true);
    };
    let lastPing=-Infinity;
    function effectLevel(cat=false){
      let prefs;
      try{prefs=JSON.parse(localStorage.getItem("bipovo.sounds.v1"))}catch{}
      if(cat && prefs?.meow===false)return 0;
      return Math.max(0,Math.min(100,prefs?.level??35))/100;
    }
    function purr(){
      const level=effectLevel(true);
      if(!level)return;
      const ac=audio();
      if(!ac)return;
      // Two breaths of low voiced harmonics with a softly pulsing, airy edge.
      const rate=ac.sampleRate, buffer=ac.createBuffer(1,Math.floor(rate*1.55),rate);
      const samples=buffer.getChannelData(0);
      let phase=0,air=0;
      for(let i=0;i<samples.length;i++){
        const t=i/rate, breath=Math.sin(Math.PI*t/1.55);
        phase+=2*Math.PI*(24+1.6*Math.sin(t*5))/rate;
        const pulse=(.6+.4*Math.cos(phase))**3;
        air+=.09*(Math.random()*2-1-air);
        const tone=Math.sin(phase*5)+.46*Math.sin(phase*8)+.22*Math.sin(phase*11);
        samples[i]=level*.21*breath*(.6+.4*Math.cos(8*t+Math.PI))*(.25+.75*pulse)*(tone+air*2);
      }
      const source=ac.createBufferSource();
      source.buffer=buffer;
      source.connect(ac.destination);
      source.start();
    }
    function ping(event){
      const button=event.target.closest?.("#prologue button:not(:disabled),#town .townActions button");
      if(!button || button.contains(event.relatedTarget) || document.hidden ||
         event.pointerType==="touch" || (event.type==="focusin" && !button.matches(":focus-visible")))return;
      const level=effectLevel();
      if(!level || performance.now()-lastPing<105)return;
      const ac=audio();
      if(!ac || (ac.state!=="running" && !navigator.userActivation?.hasBeenActive && event.type!=="pointerdown"))return;
      lastPing=performance.now();
      const rank=[...button.parentElement.querySelectorAll("button")].indexOf(button);
      const hz=[523.25,659.25,784,880][Math.max(0,rank)%4],t=ctx.currentTime;
      const bell=ctx.createOscillator(),gain=ctx.createGain();
      bell.type="sine";
      bell.frequency.setValueAtTime(hz*.9,t);
      bell.frequency.exponentialRampToValueAtTime(hz,t+.018);
      gain.gain.setValueAtTime(0,t);
      gain.gain.linearRampToValueAtTime(level*.135,t+.009);
      gain.gain.exponentialRampToValueAtTime(.0001,t+.14);
      bell.connect(gain).connect(ac.destination);
      bell.start(t);bell.stop(t+.15);
    }
    const wake = (e) => {
      if (key.contains(e.target)) audio();
      else play();
      if(e.type==="pointerdown")ping(e);
    };
    function visibility() {
      if (document.hidden) stop();
      else play();
    }
    function dispose() {
      disposed=true;
      stop();
      document.removeEventListener("bip-purr",purr);
      document.removeEventListener("pointerover",ping);
      document.removeEventListener("focusin",ping);
      document.removeEventListener("pointerdown", wake, true);
      document.removeEventListener("keydown", wake, true);
      key.remove();
      document.removeEventListener("visibilitychange", visibility);
}
    document.addEventListener("bip-purr",purr);
    document.addEventListener("pointerover",ping);
    document.addEventListener("focusin",ping);
    document.addEventListener("pointerdown", wake, true);
    document.addEventListener("keydown", wake, true);
    document.addEventListener("visibilitychange", visibility);
    paint();
    play();return dispose;}
