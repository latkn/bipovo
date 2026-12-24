// Sample the rendered texture once, not the transparent rectangle of its button.
globalThis.propShape = (() => {
  const profiles = new Map();
  const depth = 2.35;
  function outline(data, w, h, transpose = false) {
    if (transpose) [w, h] = [h, w];
    const rows = [];
    for (let y = 0; y < h; y++) {
      let l = w,
        r = -1;
      for (let x = 0; x < w; x++) {
        const index = transpose ? x * h + y : y * w + x;
        if (data[index * 4 + 3] < 80) continue;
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
    const data = ctx.getImageData(0, 0, 80, 64).data;
    const rows = outline(data, 80, 64);
    if (!rows) return null;
    const base = rows.filter((r) => r.b > rows.at(-1).b - 0.12);
    const l = Math.min(...base.map((r) => r.l)),
      r = Math.max(...base.map((r) => r.r));
    return { rows, columns: outline(data, 80, 64, true), foot: (l + r) / 2, bottom: rows.at(-1).b, span: r - l };
  }
  const fallback = { rows: [{ l: -0.36, r: 0.36, t: -0.32, b: 0.44 }], width: 60, height: 48 };
  function shape(o) {
    return o.profile || profiles.get(o.id) || fallback;
  }
  // Both outlines are sliced in the same foreshortened plane. A taller object can
  // occlude another one without its entire visible height blocking the table.
  function contact(a, b, height, scale, vertical = false) {
    const A = shape(a),
      B = shape(b);
    const sa = a.profile ? 1 : scale((a.y * 100) / height),
      sb = b.profile ? 1 : scale((b.y * 100) / height);
    const aw = A.width * sa,
      bw = B.width * sb,
      ah = A.height * sa,
      bh = B.height * sb;
    const x = b.x - a.x,
      y = (b.y - a.y) * depth;
    if (Math.abs(x) >= (aw + bw) / 2) return null;
    // On approach use visible edges. Preserve any overlap already arranged
    // by sliding one object behind the other, without pulling them together.
    if (vertical && A.columns && B.columns && Math.abs(y / depth) < (ah + bh) / 2) {
      const before = b.prevY - a.prevY;
      const ny = Math.sign(before);
      if (ny && (a.prevY !== a.y || b.prevY !== b.y)) {
        const oldA = A.height * scale(a.prevY * 100 / height);
        const oldB = B.height * scale(b.prevY * 100 / height);
        let overlap = 0;
        for (let i = 0, j = 0; i < A.columns.length && j < B.columns.length;) {
          const u = A.columns[i], v = B.columns[j];
          const end = u.b * aw, other = x + v.b * bw;
          if (end > x + v.t * bw && other > u.t * aw) {
            const ca = ny > 0 ? u.r : -u.l, cb = ny > 0 ? -v.l : v.r;
            const existing = Math.max(0, ca * oldA + cb * oldB - Math.abs(before));
            overlap = Math.max(overlap, ca * ah + cb * bh - ny * (b.y - a.y) - existing);
          }
          if (end <= other) i++;
          if (other <= end) j++;
        }
        if (overlap > 0) return { nx: 0, ny, overlap: overlap * depth };
      }
    }
    if (Math.abs(y) >= (ah + bh) / 2) return null;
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
