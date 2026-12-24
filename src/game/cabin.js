// The studio runs classic scripts. This file also runs under Node without a DOM.
globalThis.BipovoCabin = (() => {
  function transition(previous, index, data) {
    const own = data.peers.find((peer) => peer.id === data.id);
    const ids = Object.keys(data.rooms);
    if (!own || !ids.includes(own.room)) return null;
    const changed = ids.length !== previous.length || ids.some((id, i) => previous[i] !== id);
    return { own, ids, changed, switchedHut: changed || previous[index] !== own.room };
  }

  // The wire format uses permanent room IDs. Only the legacy scene editor uses indices.
  function unpack(data, ids) {
    const byRoom = data.scene?.byRoom;
    return {
      version: 1,
      title: data.title,
      library: data.scene?.library || [],
      rooms: ids.map((id, i) => ({
        sky: byRoom?.[ids[0]]?.sky ?? 5,
        left: i % 3,
        right: 6,
        ...byRoom?.[id],
        name: data.rooms[id],
        symbol: data.icons[id] || "",
      })),
    };
  }

  // Keep runtime flags and animation state out of the server's strict schema.
  const roomFields = "name symbol sky left right picture lampReady boardStored boardTable day deckState tapeX tapeY spent transfers craterX".split(" ");
  const itemFields = "id x y duckRight pinnedPrint wireX rackX smallPrint magic spent bites result roll".split(" ");
  function pick(source, keys) {
    const data = {};
    for (const key of keys) if (source[key] !== undefined) data[key] = source[key];
    return data;
  }
  function pack(title, ids, snapshot, pins, supportsBall = true) {
    return {
      title,
      library: snapshot.library,
      byRoom: Object.fromEntries(
        ids.map((id, i) => {
          const room = snapshot.rooms[i];
          const wire = pick(room, roomFields);
          wire.objects = room.objects?.map(item => pick(item, itemFields));
          if (room.slots) {
            const available = new Set(wire.objects?.filter(o => !o.pinnedPrint && o.wireX == null).map(o => o.id));
            if (room.deckState !== "stored") available.add(6);
            wire.slots = room.slots.slice(0,12).map(slot => available.delete(slot) ? slot : null);
          }
          const spot = room.ballSpot;
          if (supportsBall && Number.isFinite(spot?.x) && Number.isFinite(spot?.y)) {
            const bound = n => Math.max(0, Math.min(100, n));
            wire.ballSpot = { x: bound(spot.x), y: bound(spot.y) };
          }
          wire.stickies = pins(id);
          return [id, wire];
        }),
      ),
    };
  }

  // Pointer previews may leave the table. Saved positions stay inside it.
  function relative(point, bounds) {
    if (!(bounds?.width > 0 && bounds.height > 0)) return null;
    const x = ((point.x - bounds.left) * 100) / bounds.width;
    const y = ((point.y - bounds.top) * 100) / bounds.height;
    return Number.isFinite(x) && Number.isFinite(y) ? { x, y } : null;
  }

  function placement(point, mat, desk, chest) {
    const pos = relative(point, mat);
    if (!pos || !(desk.width > 0)) return null;
    const bound = (n) => Math.max(0, Math.min(100, n));
    const center = Math.max(chest.right + 38, Math.min(desk.right - 40, point.x));
    return { x: bound(pos.x), y: bound(pos.y), tapeX: bound(((center - desk.left) * 100) / desk.width) };
  }

  function motion(id, hut, rev, point, bounds) {
    const pos = relative(point, bounds);
    if (id == null || !hut || !pos) return null;
    const coord = (n) => Math.round(Math.min(200, Math.max(-100, n)) * 10) / 10;
    return { id, hut, rev, x: coord(pos.x), y: coord(pos.y) };
  }

  function accepts(packet, ids, index, revision) {
    return (
      Boolean(ids[index]) &&
      packet.room === index &&
      packet.hut === ids[index] &&
      packet.rev === revision &&
      [packet.x, packet.y].every((n) => Number.isFinite(n) && n >= -100 && n <= 200)
    );
  }

  return Object.freeze({ transition, unpack, pack, relative, placement, motion, accepts });
})();
