// Sideways placement allows occlusion. Vertical pushes use visible edges.
globalThis.tableContact = (() => {
  const clamp = (n, max = 100) => Math.min(max, Math.max(0, n));
  const scale = (y) => 0.82 + 0.0034 * clamp(y);
  // Keep the usable strip behind the chest and the deck. Read their geometry
  // once per drag, outside the contact solver's inner loop.
  function fixtures(rect, selectedId) {
    if (!Number.isFinite(rect.left) || typeof document === "undefined") return [];
    const pad = rect.width < 560 ? 17 : 22;
    const bin=selectedId===113?"":',.deskTray .placed[data-prop="113"]:not(.onRack)';
    return [...document.querySelectorAll(".deskTray .chest,.deskTray .tape:not(.onRack)"+bin)]
      .map(node=>({box:node.getBoundingClientRect(),basket:node.dataset?.prop==="113"}))
      .filter(({box})=>box.width && box.height)
      .map(({box:r,basket})=>({
        basket,
        left:r.left-rect.left-pad, right:r.right-rect.left+pad,
        top:r.top-rect.top-pad, bottom:r.bottom-rect.top+pad
      }));
  }
  function clearFixtures(v,state) {
    for (const r of state.fixtures) {
      // A lifted object can cross the basket. Neighbours pushed along the
      // tabletop still meet its walls, even while the pointer is over it.
      if(r.basket && state.lifted && v===state.held)continue;
      if(v.x<=r.left||v.x>=r.right||v.y<=r.top||v.y>=r.bottom)continue;
      // Stop on the face we actually touched. Snapping a pushed neighbour
      // upwards here would let the held object pass through it.
      if(v.prevX<=r.left)v.x=r.left;
      else if(v.prevX>=r.right)v.x=r.right;
      else if(v.prevY<=r.top)v.y=r.top;
      else if(v.prevY>=r.bottom)v.y=r.bottom;
      else {
        const distance=Math.min(r.left>=0?v.x-r.left:Infinity,r.right<=state.width?r.right-v.x:Infinity,
          r.top>=0?v.y-r.top:Infinity,r.bottom<=state.height?r.bottom-v.y:Infinity);
        if(distance===v.x-r.left)v.x=r.left;
        else if(distance===r.right-v.x)v.x=r.right;
        else v.y=distance===v.y-r.top?r.top:r.bottom;
      }
    }
    return v;
  }
  // Ball positions use the tray's top-left corner, contacts use mat centres.
  const circle = Array.from({length: 16}, (_, i) => {
    const t = i / 16 - .5, r = Math.sqrt(.25 - (t + 1/32) ** 2);
    return {t, b: t + 1/16, l: -r, r};
  });
  function addBall(room, rect, items) {
    if (typeof document === "undefined" || !Number.isFinite(rect.left)) return;
    const node = document.querySelector(".deskTray .football:not([hidden]):not(.aiming)");
    if (!node || node.desk !== room) return;
    const box = node.getBoundingClientRect(), tray = node.parentElement.getBoundingClientRect();
    if (!box.width || !tray.width || !tray.height) return;
    const dx = rect.left - tray.left - box.width/2, dy = rect.top - tray.top - box.height/2;
    const body = {id: "football", x: box.left - tray.left - dx, y: box.top - tray.top - dy,
      profile: {width: box.width, height: box.height, rows: circle, columns: circle}};
    const startX = body.x, startY = body.y;
    items.push(body);
    const left = node.style.left, top = node.style.top;
    return {body, draw(reset = false, save = false) {
      if (!node.isConnected || node.hidden || node.desk !== room) return;
      if (reset || (body.x === startX && body.y === startY)) {
        node.style.left = left;
        node.style.top = top;
        return;
      }
      const x = (body.x + dx) * 100 / tray.width, y = (body.y + dy) * 100 / tray.height;
      node.style.left = x + "%";
      node.style.top = y + "%";
      if (save) room.ballSpot = {x, y};
    }};
  }
  function begin(room, selected, rect, fromRack = false, desk = room) {
    const rack = new Set(room.slots || []);
    const width = rect.width,
      height = rect.height;
    const items = room.objects
      .filter((o) => o.id !== 110 && !o.pinnedPrint && (o === selected || (o.wireX==null&&o.id!==113&&!rack.has(o.id))))
      .map((o) => ({ id: o.id, x: (o.x * width) / 100, y: (o.y * height) / 100 }));
    const held = items.find((i) => i.id === selected.id);
    const ball = addBall(desk, rect, items);
    for (const v of items) { v.startX = v.x / width; v.startY = v.y / height; }
    return { width, height, items, held, ball, first: fromRack, fixtures:fixtures(rect,selected.id) };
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
      clearFixtures(held,state);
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
            const margin = b.profile ? Math.min(width/2, b.profile.width/2) : 0;
            b.x = margin + clamp(b.x + push * nx - margin, width - 2*margin);
            b.y = clamp(b.y + (push * ny) / depth, height);
            clearFixtures(b,state);
            const blocked = overlap - (b.x - x0) * nx - (b.y - y0) * ny * depth;
            a.x = clamp(a.x - blocked * nx, width);
            a.y = clamp(a.y - (blocked * ny) / depth, height);
            clearFixtures(a,state);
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
    state.fixtures = fixtures(rect,state.held.id);
  }
  function apply(state, objects) {
    state.ball?.draw(false, true);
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
      g.offset = g.item.wireX!=null || room.slots?.includes(g.item.id)
        ? { x: 0, y: 0 }
        : { x: g.x - rect.left - (x * rect.width) / 100, y: g.y - rect.top - (y * rect.height) / 100 };
    }
    visual.x -= (100 * g.offset.x) / rect.width;
    visual.y -= (100 * g.offset.y) / rect.height;
    g.nx = clamp(visual.x);
    g.ny = clamp(visual.y);
    // The pointer can travel beyond the playmat while the object stays on the table.
    // Only an actual transfer target temporarily lifts it off the surface.
    const outside = g.wireX!=null || g.pin || g.drop || g.slot != null || visual.y < 0;
    if (outside && !g.contact) return;
    const mat = g.el.parentElement;
    g.contact ??= begin(room, g.item, rect, g.item.wireX!=null || room.slots?.includes(g.item.id));
    resize(g.contact, rect);
    g.contact.outside = outside;
    g.contact.lifted=true;
    if (!outside) moveTo(g.contact, g.nx, g.ny);
    g.contact.ball?.draw(outside);
    for (const v of g.contact.items) {
      if (v === g.contact.held || v === g.contact.ball?.body) continue;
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
    pull.contact?.ball?.draw(true);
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
      pull.contact = begin({ ...room, objects: [...room.objects, item] }, item, rect, true, room);
      pull.previous = [...mat.querySelectorAll(".placed")].map((n) => [n, n.style.left, n.style.top]);
    }
    resize(pull.contact, rect);
    pull.contact.lifted=true;
    moveTo(pull.contact, point.x, point.y);
    pull.contact.ball?.draw();
    for (const [node] of pull.previous) {
      const v = pull.contact.items.find((o) => o.id === room.objects[+node.dataset.object]?.id);
      if (!v) continue;
      node.style.left = (v.x * 100) / rect.width + "%";
      node.style.top = (v.y * 100) / rect.height + "%";
    }
    return { x: rect.left + pull.contact.held.x, y: rect.top + pull.contact.held.y };
  }
  function settle(state) {
    const {held,width,height}=state;
    state.lifted=false;
    if(!state.fixtures.some(r=>r.basket && held.x>r.left && held.x<r.right &&
        held.y>r.top && held.y<r.bottom))return;
    // A release beside the opening must leave the object on the nearest
    // free side. Run the normal placement pass only on release.
    state.first=true;
    moveTo(state,100*held.x/width,100*held.y/height);
  }
  function place(room, id, preview) {
    const rect = document.querySelector(".playmat")?.getBoundingClientRect();
    const item = room.objects.find((o) => o.id === id);
    if (!item || id === 110 || room.slots?.includes(id) || !rect?.width || !rect.height) return;
    if (preview && preview.width === rect.width && preview.height === rect.height) {
      settle(preview);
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
    settle(g.contact);
    apply(g.contact, objects);
    g.nx = g.item.x;
    g.ny = g.item.y;
  }
  return { begin, moveTo, scale, move, place, commit, preview, cancelPull };
})();
