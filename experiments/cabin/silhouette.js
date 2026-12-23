// Sample the rendered texture once, not the transparent rectangle of its button.
globalThis.propShape = (() => {
  const profiles = new Map();
  const depth = 2.35;
  function outline(data, w, h) {
    const rows = [];
    for (let y = 0; y < h; y++) {
      let l = w,
        r = -1;
      for (let x = 0; x < w; x++) {
        if (data[(y * w + x) * 4 + 3] < 80) continue;
        l = Math.min(l, x);
        r = x;
      }
      if (r < 0) continue;
      const prev = rows.at(-1);
      if (prev && prev.l === l && prev.r === r + 1 && prev.b === y) prev.b++;
      else rows.push({ l, r: r + 1, t: y, b: y + 1 });
    }
    if (!rows.length) return null;
    return rows.map(({ l, r, t, b }) => ({ l: l / w - 0.5, r: r / w - 0.5, t: t / h - 0.5, b: b / h - 0.5 }));
  }
  function capture(image) {
    const c = document.createElement("canvas");
    c.width = 80;
    c.height = 64;
    const ctx = c.getContext("2d");
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(image, 0, 0, 80, 64);
    const rows = outline(ctx.getImageData(0, 0, 80, 64).data, 80, 64);
    if (!rows) return null;
    const base = rows.filter((r) => r.b > rows.at(-1).b - 0.12);
    const l = Math.min(...base.map((r) => r.l)),
      r = Math.max(...base.map((r) => r.r));
    return { rows, foot: (l + r) / 2, bottom: rows.at(-1).b, span: r - l };
  }
  const fallback = { rows: [{ l: -0.36, r: 0.36, t: -0.32, b: 0.44 }], width: 60, height: 48 };
  function shape(o) {
    return profiles.get(o.id) || fallback;
  }
  // Both outlines are sliced in the same foreshortened plane. A taller object can
  // occlude another one without its entire visible height blocking the table.
  function contact(a, b, height, scale) {
    const A = shape(a),
      B = shape(b);
    const sa = scale((a.y * 100) / height),
      sb = scale((b.y * 100) / height);
    const aw = A.width * sa,
      bw = B.width * sb,
      ah = A.height * sa,
      bh = B.height * sb;
    const x = b.x - a.x,
      y = (b.y - a.y) * depth;
    if (Math.abs(x) >= (aw + bw) / 2 || Math.abs(y) >= (ah + bh) / 2) return null;
    let i = 0,
      j = 0,
      right = 0,
      left = 0;
    while (i < A.rows.length && j < B.rows.length) {
      const u = A.rows[i],
        v = B.rows[j];
      const bottom = u.b * ah,
        other = y + v.b * bh;
      if (bottom > y + v.t * bh && other > u.t * ah) {
        right = Math.max(right, u.r * aw - v.l * bw - x);
        left = Math.max(left, x + v.r * bw - u.l * aw);
      }
      if (bottom <= other) i++;
      if (other <= bottom) j++;
    }
    if (!right || !left) return null;
    const front = A.rows.at(-1).b * ah - B.rows[0].t * bh - y;
    const back = B.rows.at(-1).b * bh - A.rows[0].t * ah + y;
    if (Math.min(right, left) <= Math.min(front, back) || Math.abs(y) < 3) {
      return { nx: right <= left ? 1 : -1, ny: 0, overlap: Math.min(right, left) };
    }
    return { nx: 0, ny: front <= back ? 1 : -1, overlap: Math.min(front, back) };
  }
  return { profiles, capture, contact, depth, outline };
})();
