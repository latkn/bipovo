if (!widgetOnly && !restOnly) {
  const plans = new Map();
  const current = () => plans.get(me.room);
  let joined, pending;
  const api = installShelfAlarm({
    plans, current,
    getJoined: () => joined,
    getPending: () => pending,
    available: () => model?.clocksSupported && !model.solo,
    preview: null,
    phase: plan => plan.phase,
    save(room, slot, minutes, edit, placement = {}) {
      bridge("alarm", {room: keys[room], slot, minutes, edit, ...placement});
    },
    select(plan, active) {
      bridge("clock-select", active ? "" : plan.id);
      close();
    },
  });
  window.paintShelfClock = ({rhythm}) => {
    if (!model || !rhythm) return;
    const alarms = Object.entries(rhythm.alarms);
    if (!alarms.length) {
      plans.clear();
      joined = pending = undefined;
      api.display(undefined);
      return;
    }

    // The local player is first in team, not necessarily first in the roster.
    const membership = new Map(model.peers.map(peer => [peer.id, peer.rhythm]));
    const participants = new Map();
    for (const person of team) {
      const id = membership.get(person.id);
      if (!id) continue;
      if (!participants.has(id)) participants.set(id, []);
      participants.get(id).push(person);
    }
    const previous = new Map(plans);
    plans.clear();
    for (const [id, alarm] of alarms) {
      const room = keys.indexOf(id);
      if (room < 0 || !rhythm.phases[id]) continue;
      const [rest, seconds] = rhythm.phases[id];
      const label = [Math.floor(seconds / 60), seconds % 60]
        .map(n => String(n).padStart(2, "0")).join(":");
      const plan = previous.get(room);
      plans.set(room, Object.assign(plan?.id === id ? plan : {}, alarm, {
        id, room, phase: {rest, label},
        next: alarm.next && {at: alarm.next[0], minutes: alarm.next[1]},
        participants: participants.get(id) ?? [],
      }));
    }
    joined = plans.get(keys.indexOf(rhythm.joined));
    pending = plans.get(keys.indexOf(rhythm.pending));
    api.display(current());
  };
}
