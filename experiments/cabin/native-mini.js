// The studio owns character art, voice levels and reaction motion. The Rust
// window owns its skin, input, compositor, DPI and animation pulse.
const bus = new BroadcastChannel("efir.widget.v5");
const canvas = document.createElement("canvas"),
  ctx = canvas.getContext("2d", { willReadFrequently: true });
const dims = [
  [158, 198],
  [140, 160],
  [140, 70],
];
let active = false,
  index = 0,
  clockState = {},
  speaker,
  nudge,
  sender,
  level = 0,
  levelAt = 0,
  held = false;
let sending = false,
  pending = false,
  crownUntil = 0,
  landing,
  snow,
  fly;
const cache = new Map();
let blade;
// Keyframes skip transparent pixels. Deltas also transmit erasures.
// Only one invoke can be in flight, so each delta has a single base.
let previousFrame;
function compactFrame(data) {
  const pixels = new Uint32Array(data.buffer, 8);
  const base = previousFrame?.length === data.length ? previousFrame : null;
  const old = base && new Uint32Array(base.buffer, 8);
  const buf = new Uint32Array(pixels.length + 2);
  let end = 2;
  for (let i = 0; i < pixels.length;) {
    if (pixels[i] === (old ? old[i] : 0)) {
      i++;
      continue;
    }
    const start = i++;
    while (i < pixels.length && pixels[i] !== (old ? old[i] : 0)) i++;
    if (end + 1 + i - start >= buf.length) return data;
    buf[end++] = start | ((i - start) << 16);
    buf.set(pixels.subarray(start, i), end);
    end += i - start;
  }
  if (end === 2 && base && data.subarray(0, 6).every((v, i) => base[i] === v))
    return null;
  const result = new Uint8Array(buf.buffer, 0, end * 4);
  result.set(data.subarray(0, 8));
  result[6] = base ? 2 : 1;
  return result;
}
function svg(markup, x, y, w, h) {
  if (!markup) return;
  let img = cache.get(markup);
  if (!img) {
    const el = document.createElement("template");
    el.innerHTML = markup;
    const source = el.content.querySelector("svg,img");
    if (!source) return;
    img = new Image();
    if (source.tagName === "IMG") img.src = source.src;
    else {
      source.setAttribute("xmlns", "http://www.w3.org/2000/svg");
      source.setAttribute("width", Math.ceil(w * 2));
      source.setAttribute("height", Math.ceil(h * 2));
      source.style.color = "#ffdfa0";
      img.src =
        "data:image/svg+xml;charset=utf-8," +
        encodeURIComponent(source.outerHTML);
    }
    if (markup.includes('transform="rotate('))
      img.onload = () => {
        blade = img;
      };
    else img.onload = paint;
    if (cache.size > 100) cache.clear();
    cache.set(markup, img);
  }
  if (!img.naturalWidth && blade && markup.includes('transform="rotate('))
    img = blade;
  if (img.naturalWidth) ctx.drawImage(img, x, y, w, h);
}
const props = [],
  series = new Map();
let shield = 0,
  bounce = null;
function overlay(node, p, x, y, w, life, draw) {
  props.push({ node, x, y, w, until: performance.now() + life, draw });
}
function chain(key, n, fn) {
  const now = performance.now(),
    last = (series.get(key) || []).filter((t) => t > now - 3500);
  last.push(now);
  if (last.length >= n) {
    last.length = 0;
    fn();
  }
  series.set(key, last);
}
const joke = (id) => [5, 12, 22, 23, 24, 25, 26, 27, 28, 29].includes(id);
function foreground(now, m) {
  for (let i = props.length - 1; i >= 0; i--) {
    const a = props[i];
    if (a.until < now) {
      props.splice(i, 1);
      continue;
    }
    a.draw?.(now);
    const x = m.x + a.x * m.k,
      y = m.y + a.y * m.k,
      w = a.w * m.k;
    if (a.node instanceof HTMLCanvasElement)
      ctx.drawImage(a.node, x - w / 2, y - (w * 42) / 96, w, (w * 84) / 96);
    else {
      const h = w * (a.node.className === "playWipe" ? 36 / 62 : 36 / 40);
      svg(a.node.innerHTML, x - w / 2, y - h / 2, w, h);
    }
  }
  if (bounce) {
    const t = (now - bounce.born) / 880;
    if (t > 1) bounce = null;
    else
      svg(
        airIcons[bounce.id].svg,
        m.x + 62 * m.k - 13 + (t - 0.5) * 95,
        m.y + 42 * m.k - Math.abs(t - 0.5) * 100,
        27,
        27,
      );
  }
}
const host = {
  location() {
    if (index === 2)
      return { x: 30 - 62 * 0.74, y: 17 - 40 * 0.74, k: 0.74, tiny: true };
    return index === 1
      ? { x: 19, y: 38, k: 85 / 124 }
      : { x: 12, y: 39, k: 112 / 124 };
  },
  land(f, effects) {
    const now = performance.now();
    landing = { id: f.id, start: now, sign: f.sign };
    if (f.id === 5) chain("wipe", 3, () => wipe(me, effects));
    if (f.id === 24) chain("freeze", 3, () => freeze(me, effects));
    if (joke(f.id))
      chain("shield", 4, () => {
        for (const h of effects) if (h.sounded && joke(h.id)) h.life = 0;
        const node = document.createElement("span");
        node.innerHTML = shieldArt;
        overlay(node, me, 62, 65, 56, 4400);
        shield = now + 4400;
        snow = null;
      });
    if (f.id === 32) crownUntil = now + 12000;
    if (f.id === 24)
      snow = { from: f.from.id, x: f.x, y: f.y, until: now + 3700, f };
  },
};
function label(text, x, y, w, color = "#fff1c8", size = 13) {
  ctx.fillStyle = color;
  ctx.font = "bold " + size + "px Manrope,Segoe UI,sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, x, y, w);
}
function rect(x, y, w, h, c) {
  ctx.fillStyle = c;
  ctx.fillRect(x, y, w, h);
}
function bars(x, y, now) {
  for (let i = 0; i < 7; i++) {
    const h =
      now - levelAt < 400
        ? 2 +
          Math.min(11, level * 18) * (0.6 + Math.sin(i * 2 + now / 90) * 0.4)
        : 2;
    rect(x + i * 3, y - Math.round(h / 2), 2, Math.round(h), "#ffbf63");
  }
}
let clockJump = null;
function clock(now) {
  const {
    left = 0,
    waiting,
    overdue,
    normal,
    idle,
    paused,
    progress,
  } = clockState;
  const n = Math.abs(left),
    text =
      (waiting || left < 0 ? "−" : "") +
      [Math.floor(n / 60), n % 60]
        .map((s) => String(s).padStart(2, "0"))
        .join(":");
  const tiny = index === 2,
    small = index === 1;
  const [x, y, w, h] = tiny
    ? [30, 35, 73, 26]
    : small
      ? [32, 135, 76, 20]
      : [29, 167, 100, 26];
  const due =
    normal &&
    !idle &&
    !model?.engine?.outside &&
    model?.engine?.current === null &&
    (overdue || left <= 10);
  if (due || idle || paused)
    rect(
      x + 2,
      y + 2,
      w - 4,
      h - 4,
      due ? (overdue ? "#532338" : "#783b30") : "#302b48",
    );
  if (idle && progress)
    rect(
      x + 2,
      y + h - 5,
      ((w - 4) * Math.min(progress, 100)) / 100,
      3,
      "#57c6b3",
    );
  if (due) {
    const bx = tiny ? 6 : x + 4;
    rect(bx, y + 3, h - 6, h - 6, "#ffbe61");
    svg(airIcons[7].svg, bx, y + 3, h - 6, h - 6);
  }
  if (paused) label("Изба", x + w / 2, y + h / 2, w - 10);
  else {
    const width = (small ? 49 : 64) * (due && !tiny ? 0.82 : idle ? 0.78 : 1);
    const cx = x + w / 2 + (due && !tiny ? 10 : idle ? 6 : 0);
    if (idle)
      for (const d of [5, 9]) rect(x + d, y + h / 2 - 4, 2, 8, "#83efcd");
    const elapsed = now - clockJump;
    if (!due || elapsed >= 630) clockJump = null;
    const lift = clockJump === null ? 0 :
      Math.round((small ? 3 : 5) * Math.abs(Math.sin(Math.PI * elapsed / 210)));
    const sy = small ? 1.52 : 2,
      sx = width / (text.length * 6 + 2);
    for (const [j, c] of [...text].entries()) {
      const rows = glyphs[c] || (c === "−" ? [0, 0, 0, 31] : []);
      rows.forEach((v, r) => {
        for (let k = 0; k < 5; k++)
          if (v & (16 >> k)) {
            const xx = cx - width / 2 + (j * 6 + 1 + k) * sx;
            rect(
              Math.round(xx),
              Math.round(y + h / 2 + (r - 3.5) * sy) - lift,
              Math.round(xx + sx) - Math.round(xx),
              Math.ceil(sy),
              overdue ? "#ff9991" : "#ffdfa0",
            );
          }
      });
    }
  }
  return due;
}
function paint() {
  if (!active) return;
  if (sending) {
    pending = true;
    return;
  }
  const now = performance.now(),
    w = canvas.width,
    h = canvas.height,
    tiny = index === 2,
    small = index === 1;
  ctx.clearRect(0, 0, w, h);
  ctx.imageSmoothingEnabled = false;
  const m = host.location(),
    tick = host.next;
  host.next = null;
  if (tick) tick(now);
  const age = now - (landing?.start ?? -10000),
    id = landing?.id;
  if (!tiny) {
    ctx.save();
    ctx.translate(m.x + 62 * m.k, m.y + 49 * m.k);
    if (age < 1050 && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const u = Math.sin(age / 59) * Math.exp(-age / 390);
      if ([25, 28, 29, 4].includes(id)) ctx.rotate(u * 0.34);
      if ([0, 1, 15].includes(id)) ctx.translate(0, -Math.abs(u) * 8);
    }
    let art = computer(me)
      .replaceAll("#203a40", "#302b48")
      .replaceAll("#acffda", "#ffdfa0")
      .replace('stroke="#20343d"', 'stroke="#2c2039"');
    if (host.face)
      art = art.replace(
        '<g stroke="#ffdfa0" stroke-width="4">',
        '<g opacity="0" stroke="#ffdfa0" stroke-width="4">',
      );
    svg(art, -62 * m.k, -49 * m.k, 124 * m.k, 98 * m.k);
    ctx.restore();
    if (crownUntil > now)
      ctx.drawImage(goldCrownSprite(),m.x+26*m.k,m.y-36*m.k,72*m.k,48*m.k);
  }
  const due = clock(now);
  if (!tiny || !due) {
    const [x, y, z] = tiny ? [8, 39, 17] : small ? [29, 41, 14] : [25, 44, 18];
    svg(me.emoji ? badge(me.emoji) : icon("paint"), x, y, z, z);
  }
  if (host.layer) ctx.drawImage(host.layer, 0, 0);
  if(host.tread && now-host.tread.at<8500){
    ctx.save();
    ctx.translate(m.x+62*m.k,m.y+39*m.k);
    ctx.rotate(.33*host.tread.sign);
    ctx.scale(m.k*host.tread.sign,m.k);
    ctx.globalAlpha=.59*Math.min(1,(8500-now+host.tread.at)/1100);
    slipperTread((x,y,w,h)=>rect(x,y,w,h,"#e6af77"));
    ctx.restore();
  }
  foreground(now, m);
  if (snow?.until > now && snow.f.life > 0) {
    snow.cx = Math.round(m.x + snow.x * m.k);
    snow.cy = Math.round(m.y + snow.y * m.k);
    svg(airIcons[24].svg, snow.cx - 13, snow.cy - 13, 26, 26);
  } else snow = null;
  if (sender?.until <= now) sender = null;
  if (nudge) {
    rect(5, 3, w - 10, 26, "#ffdf9c");
    label(nudge.name + " зовёт", w / 2, 16, w - 18, "#412544");
  } else if (sender) {
    const x = tiny ? 96 : w / 2,
      y = tiny ? 16 : 21;
    const left = x - Math.min(tiny ? 34 : 66, 15 + sender.name.length * 4);
    ctx.save();
    ctx.translate(left + 10, y);
    if (sender.wave) ctx.rotate(0.31 * Math.sin(now / 95));
    svg(sender.icon, -10, -10, 20, 20);
    ctx.restore();
    label(sender.name, x + 13, y + 1, (x - left) * 2 - 22);
  } else if (speaker || tx) {
    if (tiny) bars(108, 48, now);
    else {
      rect(14, 6, w - 28, 25, "#302b48");
      bars(22, 18, now);
      label(tx ? "Ты" : speaker.name, w / 2 + 12, 19, w - 66);
    }
  }
  const raw = ctx.getImageData(0, 0, w, h).data;
  const data = new Uint8Array(8 + raw.length);
  data[0] = index;
  data[1] = tx ? 2 : ptt.disabled ? 3 : channel === "hall" ? 4 : 0;
  data[2] =
    (nudge ? 1 : 0) | (due ? 2 : 0) | (snow ? 4 : 0) | (silent(me) ? 8 : 0);
  data[3] = +(
    !!host.next ||
    !!props.length ||
    !!bounce ||
    clockJump !== null ||
    !!sender ||
    !!snow ||
    age < 1050 ||
    now - levelAt < 400
  );
  data[4] = snow?.cx ?? 0;
  data[5] = snow?.cy ?? 0;
  data.set(raw, 8);
  const wire = compactFrame(data);
  if (!wire) return;
  window.miniFrameStats?.(wire.byteLength);
  previousFrame = data;
  sending = true;
  window.__TAURI_INTERNALS__
    .invoke("mini_frame", wire)
    .catch(() => {
      previousFrame = undefined;
    })
    .finally(() => {
      sending = false;
      if (pending) {
        pending = false;
        paint();
      }
    });
}
window.miniTick = (t) => {
  clockState = t;
  if (!t.waiting) clockJump = null;
  else if (active && t.reminder && !matchMedia("(prefers-reduced-motion: reduce)").matches)
    clockJump = performance.now();
  paint();
};
bus.onmessage = ({ data: { op, value: v } }) => {
  if (!active) return;
  const now = performance.now();
  if (op === "paint") {
    nudge = v.nudge;
    speaker = v.peers.find((p) => v.speaking.includes(p.id));
    paint();
  } else if (op === "level" && [speaker?.id, "__microphone"].includes(v.id)) {
    level = v.value;
    levelAt = now;
    paint();
  } else if (op === "wave") {
    const p = team.find((p) => p.id === v);
    if (!p) return;
    sender = {
      name: p.name,
      icon: badge("👋", "cute"),
      wave: true,
      until: now + 2450,
    };
    paint();
  } else if (
    op === "air" &&
    v.type === "reaction" &&
    v.target === me.id &&
    v.room === keys[me.room] &&
    Number.isInteger(v.index) &&
    airIcons[v.index]
  ) {
    const p = team.find((p) => p.id === v.from && p.room === me.room);
    if (!p) return;
    if (
      [5, 12, 22, 23, 24, 25, 26, 27, 28, 29].includes(v.index) &&
      localStorage.getItem("air.play.safe") === "1"
    )
      return;
    if (p !== me)
      sender = {
        name: p.name,
        icon: airIcons[v.index].svg,
        wave: v.index === 21,
        until: now + 2450,
      };
    if (joke(v.index) && now < shield) {
      bounce = { id: v.index, born: now };
      paint();
      return;
    }
    fly ??= installNativeThrows(airIcons, host);
    fly(me, v.index, p, !v.mainSound);
    paint();
  }
};
window.addEventListener("mini-input", ({ detail: op }) => {
  const size = ["normal", "small", "tiny"].indexOf(op);
  if (size >= 0) {
    previousFrame = undefined;
    active = true;
    index = size;
    [host.w, host.h] = dims[size];
    canvas.width = host.w;
    canvas.height = host.h;
    nudge = model?.nudge;
    speaker = model?.peers?.find((p) => model.speaking.includes(p.id));
    paint();
    return;
  }
  if (op === "release" || op === "hide") {
    if (held) bridge("release");
    held = false;
    if (op === "hide") {
      previousFrame = undefined;
      active = false;
      host.layer = host.next = landing = snow = sender = fly = null;
      host.face = false;
      props.length = 0;
      series.clear();
      shield = 0;
      bounce = null;
      clockJump = null;
    }
    return;
  }
  if (!active) return;
  switch (op) {
    case "animate":
      paint();
      break;
    case "press": {
      if (!ptt.disabled && !tx) {
        held = true;
        bridge("press", channel);
      }
      break;
    }
    case "clock":
      bridge(clockState.paused ? "resumeTimer" : "office");
      break;
    case "mute":
      window.efirNotify("mute");
      break;
    case "edit":
      bridge("office");
      editStatus();
      break;
    case "close":
      bridge("widget");
      break;
    case "dismiss":
      if (nudge) bridge("dismissNudge", nudge.id);
      break;
    case "snow":
      if (snow) {
        window.returnSnow?.(snow.from);
        snow.f.life = 0;
        snow = null;
        paint();
      }
      break;
    case "office":
    case "rest":
      bridge(op);
      break;
  }
});
