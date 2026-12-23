// Sideways placement allows occlusion. Vertical pushes use visible edges.
globalThis.tableContact = (() => {
  const clamp = (n, max = 100) => Math.min(max, Math.max(0, n));
  const scale = (y) => 0.82 + 0.0034 * clamp(y);
  function begin(room, selected, rect, fromRack = false) {
    const rack = new Set(room.slots || []);
    const width = rect.width,
      height = rect.height;
    const items = room.objects
      .filter((o) => o.id !== 110 && !o.pinnedPrint && (o === selected || !rack.has(o.id)))
      .map((o) => ({ id: o.id, x: (o.x * width) / 100, y: (o.y * height) / 100 }));
    const held = items.find((i) => i.id === selected.id);
    return { width, height, items, held, first: fromRack };
  }

  // Project overlapping bases apart. No velocity is stored between pointer moves.
  function moveTo(state, x, y) {
    const { items, held, width, height } = state;
    const { depth, contact } = propShape;
    const dx = (clamp(x) * width) / 100 - held.x,
      dy = (clamp(y) * height) / 100 - held.y;
    if (!state.first && !dx && !dy) return;
    const steps = state.first ? 1 : Math.max(1, Math.ceil(Math.hypot(dx, dy * depth) / 2));
    const placing = state.first;
    const vertical = !placing && Math.abs(dy) > Math.abs(dx);
    state.first = false;
    for (let k = 0; k < steps; k++) {
      const startX = held.x,
        startY = held.y;
      for (const o of items) {
        o.prevX = o.x;
        o.prevY = o.y;
      }
      held.x = clamp(held.x + dx / steps, width);
      held.y = clamp(held.y + dy / steps, height);
      const reached = new Set([held]);
      for (let pass = 0; pass < items.length * 3; pass++) {
        let changed = false;
        for (let i = 0; i < items.length; i++)
          for (let j = i + 1; j < items.length; j++) {
            let a = items[i],
              b = items[j];
            if (!reached.has(a) && !reached.has(b)) continue;
            if (b === held || !reached.has(a)) [a, b] = [b, a];
            const hit = contact(a, b, height, scale, vertical);
            if (!hit || hit.overlap < (vertical ? 0.001 : 0.035)) continue;
            const { nx, ny, overlap } = hit;
            const push = a === held || !reached.has(b) ? overlap : overlap / 2;
            const x0 = b.x,
              y0 = b.y;
            b.x = clamp(b.x + push * nx, width);
            b.y = clamp(b.y + (push * ny) / depth, height);
            const blocked = overlap - (b.x - x0) * nx - (b.y - y0) * ny * depth;
            a.x = clamp(a.x - blocked * nx, width);
            a.y = clamp(a.y - (blocked * ny) / depth, height);
            reached.add(b);
            changed = true;
          }
        if (!changed) break;
      }
      // When a row is pinned against an edge, don't let the held object pass through it.
      if (
        !placing &&
        reached.size > 1 &&
        items.some(
          (a, i) =>
            items.slice(i + 1).some((b) =>
              (reached.has(a) || reached.has(b)) && (contact(a, b, height, scale, vertical)?.overlap || 0) > 0.3),
        )
      ) {
        for (const v of items) {
          v.x = v.prevX;
          v.y = v.prevY;
        }
        break;
      }
      if (Math.abs(held.x - startX) + Math.abs(held.y - startY) < 0.001) break;
    }
  }
  function resize(state, rect) {
    if (state.width === rect.width && state.height === rect.height) return;
    for (const o of state.items) {
      o.x *= rect.width / state.width;
      o.y *= rect.height / state.height;
    }
    state.width = rect.width;
    state.height = rect.height;
  }
  function apply(state, objects) {
    for (const v of state.items) {
      const o = objects.find((o) => o.id === v.id);
      if (!o) continue;
      o.x = clamp((v.x * 100) / state.width);
      o.y = clamp((v.y * 100) / state.height);
    }
  }
  function move(g, room, rect, visual) {
    if (!g.offset) {
      const { x, y } = g.item;
      g.offset = room.slots?.includes(g.item.id)
        ? { x: 0, y: 0 }
        : { x: g.x - rect.left - (x * rect.width) / 100, y: g.y - rect.top - (y * rect.height) / 100 };
    }
    visual.x -= (100 * g.offset.x) / rect.width;
    visual.y -= (100 * g.offset.y) / rect.height;
    g.nx = clamp(visual.x);
    g.ny = clamp(visual.y);
    // The pointer can travel beyond the playmat while the object stays on the table.
    // Only an actual transfer target temporarily lifts it off the surface.
    const outside = g.pin || g.drop || g.slot != null || visual.y < 0;
    if (outside && !g.contact) return;
    const mat = g.el.parentElement;
    g.contact ??= begin(room, g.item, rect, room.slots?.includes(g.item.id));
    resize(g.contact, rect);
    if (!outside) moveTo(g.contact, g.nx, g.ny);
    for (const v of g.contact.items) {
      if (v === g.contact.held) continue;
      const idx = room.objects.findIndex((o) => o.id === v.id);
      const node = mat.querySelector('[data-object="' + idx + '"]');
      if (!node) continue;
      node.style.left = (outside ? room.objects[idx].x : (v.x * 100) / rect.width) + "%";
      node.style.top = (outside ? room.objects[idx].y : (v.y * 100) / rect.height) + "%";
    }
    if (outside) return;
    visual.x = g.nx = (g.contact.held.x * 100) / rect.width;
    visual.y = g.ny = (g.contact.held.y * 100) / rect.height;
  }
  function cancelPull(pull) {
    for (const [node, left, top] of pull.previous || []) {
      node.style.left = left;
      node.style.top = top;
    }
    pull.contact = null;
  }
  function preview(pull, room, point) {
    if (pull.id === 6 || pull.id === 110) return;
    const mat = document.querySelector(".playmat");
    const rect = mat.getBoundingClientRect();
    if (!point || point.slot != null || !rect.width || !rect.height) {
      if (pull.contact) cancelPull(pull);
      return;
    }
    if (!pull.contact) {
      const item = { id: pull.id, x: point.x, y: point.y };
      pull.contact = begin({ ...room, objects: [...room.objects, item] }, item, rect, true);
      pull.previous = [...mat.querySelectorAll(".placed")].map((n) => [n, n.style.left, n.style.top]);
    }
    resize(pull.contact, rect);
    moveTo(pull.contact, point.x, point.y);
    for (const [node] of pull.previous) {
      const v = pull.contact.items.find((o) => o.id === room.objects[+node.dataset.object]?.id);
      if (!v) continue;
      node.style.left = (v.x * 100) / rect.width + "%";
      node.style.top = (v.y * 100) / rect.height + "%";
    }
    return { x: rect.left + pull.contact.held.x, y: rect.top + pull.contact.held.y };
  }
  function place(room, id, preview) {
    const rect = document.querySelector(".playmat")?.getBoundingClientRect();
    const item = room.objects.find((o) => o.id === id);
    if (!item || id === 110 || room.slots?.includes(id) || !rect?.width || !rect.height) return;
    if (preview && preview.width === rect.width && preview.height === rect.height) {
      apply(preview, room.objects);
      return;
    }
    const state = begin(room, item, rect, true);
    moveTo(state, item.x, item.y);
    apply(state, room.objects);
  }
  function commit(g, room) {
    const objects = room.objects;
    if (g.item.id === 110) return;
    if (!g.contact) {
      const rect = g.el.parentElement.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      g.contact = begin(room, g.item, rect);
      moveTo(g.contact, g.nx, g.ny);
    }
    apply(g.contact, objects);
    g.nx = g.item.x;
    g.ny = g.item.y;
  }
  return { begin, moveTo, scale, move, place, commit, preview, cancelPull };
})();
