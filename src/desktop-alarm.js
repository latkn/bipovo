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
    const previous = new Map(plans);
    plans.clear();
    for (const [id, alarm] of Object.entries(rhythm.alarms)) {
      const room = keys.indexOf(id);
      if (room < 0 || !rhythm.phases[id]) continue;
      const [rest, seconds] = rhythm.phases[id];
      const label = [Math.floor(seconds / 60), seconds % 60]
        .map(n => String(n).padStart(2, "0")).join(":");
      const plan = previous.get(room);
      plans.set(room, Object.assign(plan?.id === id ? plan : {}, alarm, {
        id, room, phase: {rest, label},
        next: alarm.next && {at: alarm.next[0], minutes: alarm.next[1]},
        participants: team.filter(p => model.peers.some(q => q.id === p.id && q.rhythm === id)),
      }));
    }
    joined = plans.get(keys.indexOf(rhythm.joined));
    pending = plans.get(keys.indexOf(rhythm.pending));
    api.display(current());
  };
}
