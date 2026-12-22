import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { setTimeout as wait } from "node:timers/promises";
import path from "node:path";
const env = {
  ...process.env,
  LIVEKIT_URL: "wss://voice.invalid",
  LIVEKIT_API_KEY: "test",
  LIVEKIT_API_SECRET: crypto.randomUUID(),
};
delete env.EFIR_CREATE_KEY;
const proc = spawn(
  path.resolve(
    "server/target/release/efir-server" +
      (process.platform === "win32" ? ".exe" : ""),
  ),
  ["--memory"],
  { windowsHide: true, stdio: "inherit", env },
);
const sockets = [];
async function client(auth) {
  const ws = new WebSocket("ws://127.0.0.1:8787/ws");
  sockets.push(ws);
  const queue = [];
  ws.onmessage = (e) => queue.push(JSON.parse(e.data));
  await new Promise((ok, fail) => {
    ws.onopen = ok;
    ws.onerror = fail;
  });
  const send = (o) => ws.send(JSON.stringify(o));
  async function take(type, fn = () => true) {
    for (let i = 0; i < 130; i++) {
      const j = queue.findIndex((x) => x.type === type && fn(x));
      if (j >= 0) return queue.splice(j, 1)[0];
      await wait(25);
    }
    throw Error("missing " + type);
  }
  send(auth);
  return { send, take, ws };
}
try {
  await wait(800);
  assert.equal(proc.exitCode, null);
  const a = await client({ op: "create", air:true, title: "A", name: "one" }),
    user = await a.take("welcome");
  a.send({ op: "invite" });
  const { code } = await a.take("invite");
  const auth = { op: "join", air:true, office: user.office, code, name: "two" };
  const b = await client(auth),
    second = await b.take("welcome");
  const initial=await a.take("snapshot", (s) => s.peers.length === 2);
  const scene={library:[{title:"Читос",url:"data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII="}],byRoom:Object.fromEntries(Object.keys(initial.rooms).map(id=>[id,{sky:3,left:0,right:6,objects:[{id:100,x:25,y:50},{id:199,x:75,y:50}]}]))};
  a.send({op:"studioSave",rev:0,data:scene});
  const saved=(await b.take("studio",s=>s.data?.rev===1)).data;
  assert.deepEqual(saved.toyOwners,["one"]);
  scene.byRoom[user.home].objects[0].x=75;
  b.send({op:"studioSave",rev:0,data:scene});
  assert.deepEqual((await b.take("studio",s=>s.conflict)).data,saved);
  b.send({op:"studioGet"});
  assert.deepEqual((await b.take("studio")).data,saved);
  console.log("PASS stale table write rejected, latest layout retained");
  const place={op:"alarm",room:user.home,slot:4,minutes:45};
  b.send({...place,minutes:1});
  await b.take("error");
  b.send({...place,table:[150,50]});
  await b.take("error");
  a.send({...place,draft:true,table:[30,60]});
  await a.take("ok",x=>x.op==="alarm");
  const draft=(await b.take("snapshot",s=>s.alarms?.[user.home]?.draft)).alarms[user.home];
  assert.deepEqual(draft.table,[30,60]);
  b.send({...place,edit:true});
  await b.take("ok",x=>x.op==="alarm");
  const alarm=client=>client.take("snapshot",s=>s.alarms?.[user.home]?.draft===false);
  const [host,guest]=await Promise.all([alarm(a),alarm(b)]);
  assert.deepEqual(host.alarms,guest.alarms);
  assert.equal(guest.alarms[user.home].start,host.alarms[user.home].start);
  assert(guest.peers.every(p=>!p.rhythm));
  b.send({op:"alarmMember",room:user.home});
  await a.take("snapshot",s=>s.peers.some(p=>p.id===second.id&&p.rhythm===user.home));
  a.send({...place,edit:true,minutes:25});
  await a.take("ok",x=>x.op==="alarm");
  const future=(await b.take("snapshot",s=>s.alarms?.[user.home]?.next)).alarms[user.home];
  assert.equal(future.minutes,45);
  assert.equal(future.next[1],25);
  assert.equal(future.start,host.alarms[user.home].start);
  b.send({...place,relocate:true,slot:2});
  const moved=(await a.take("snapshot",s=>s.alarms?.[user.home]?.slot===2)).alarms[user.home];
  assert.equal(moved.table,null);
  assert.equal(moved.start,future.start);
  assert.deepEqual(moved.next,future.next);
  console.log("PASS two clients: shared alarm, opt-in and deferred changes");
  b.send({ op: "invite" });
  await b.take("error");
  a.send({ op: "revoke" });
  await a.take("ok");
  await (await client(auth)).take("denied");
  const other = await client({ op: "create", title: "B", name: "three" }),
    u = await other.take("welcome");
  await (
    await client({ op: "login", office: u.office, token: user.token })
  ).take("denied");
  b.send({ op: "move", room: u.home });
  await b.take("error");
  a.send({ op: "add", title: "Study" });
  const s = await b.take("snapshot", (x) => Object.keys(x.rooms).length === 2);
  const room = Object.keys(s.rooms).find((k) => k !== user.home);
  const logo = "p:BEAVAVUHdAVACA";
  a.send({op:"roomIcon",room,icon:logo});
  await b.take("snapshot", x=>x.roomIcons?.[room]===logo);
  assert(!s.peers.some(p=>p.room===room));
  a.send({op:"kick",rev:s.ball.rev,target:room});
  const first=(await b.take("ball")).ball;
  assert.equal(first.room,room);
  const home = user.home;
  const reaction = {room:home,from:user.id,target:second.id,index:32};
  a.send({op:"reaction",room:home,target:second.id,index:32});
  for (const peer of [a,b]) {
    assert.deepEqual(await peer.take("reaction"), {type:"reaction",...reaction});
  }
  a.send({op:"tapePut",room:home,seconds:1,data:"AAE="});
  assert.equal((await a.take("tapeSaved")).ok,false);
  await wait(1000);
  const packet = Buffer.alloc(102);
  packet.writeUInt16BE(100,0);
  const data = Buffer.concat(Array(50).fill(packet)).toString("base64");
  a.send({op:"tapePut",room:home,seconds:1,data});
  assert.equal((await a.take("tapeSaved")).ok,true);
  const tape = (await b.take("tapes")).items[0];
  assert.deepEqual(Object.keys(tape).sort(), ["at","id","name","seconds"]);
  assert.equal(tape.name,"one");
  assert.equal(tape.seconds,1);
  b.send({op:"tapeGet",room:home,id:tape.id});
  assert.equal((await b.take("tapeData")).data,data);
  b.send({ op: "move", room });
  const split = await a.take("snapshot", (x) => x.peers.some((p) => p.room === room));
  assert.equal(split.ball.room,room);
  b.send({op:"tapeGet",room:home,id:tape.id});
  await b.take("error");
  b.send({op:"tapeList",room});
  assert.deepEqual((await b.take("tapes")).items,[]);
  console.log("PASS room reactions, cassette framing, metadata and access");
  a.send({op:"kick",rev:s.ball.rev});
  b.send({op:"kick",rev:first.rev});
  assert.equal((await b.take("ball")).ball.room,user.home);
  a.send({op:"toy",data:{kind:"duck"}});
  assert.equal((await b.take("toy")).data.kind,"duck");
  a.send({op:"party",rev:0,data:{rounds:{}}});
  assert.equal((await b.take("party")).rev,1);
  console.log("Two clients: kick, return, duck, party OK");
  b.send({
    op: "state",
    mood: "🍵",
    availability: "dnd",
    quiet: false,
    until: Math.floor(Date.now() / 1000) + 2,
  });
  await a.take("snapshot", (x) => x.peers.some((p) => p.mood === "🍵"));
  a.send({ op: "social", target: second.id, kind: "coffee" });
  await a.take("error");
  await a.take("snapshot", (x) =>
    x.peers.some((p) => p.availability === "dnd" && !p.mood),
  );
  b.send({ op: "home", room });
  await b.take("home");
  b.ws.close();
  await wait(300);
  const c = await client({
    op: "login",
    office: user.office,
    token: second.token, air:true, initialTable:true,
  });
  const welcome = await c.take("welcome");
  assert.equal(welcome.home,room);
  assert.equal(welcome.initialTable,true);
  const onEntry=(await c.take("studio")).data;
  assert.deepEqual(onEntry.byRoom[user.home].objects,saved.byRoom[user.home].objects);
  c.send({op:"ping"});
  assert.equal((await c.take("pong")).tableRev,onEntry.rev);
  c.send({ op: "state", quiet: false, availability: "available" });
  await wait(2100);
  a.send({ op: "social", target: second.id, kind: "👋" });
  assert.equal((await c.take("social")).kind, "👋");
  const grant = async (client, scope) => {
    client.send({ op: "voice", scope });
    const { grant } = await client.take("voice");
    const claims = JSON.parse(
      Buffer.from(grant.token.split(".")[1], "base64url"),
    );
    assert.equal(claims.video.canPublishData, false);
    assert.deepEqual(claims.video.canPublishSources, ["microphone"]);
    return claims.video.room;
  };
  assert.notEqual(await grant(a, "room"), await grant(c, "room"));
  assert.equal(await grant(a, "hall"), await grant(c, "hall"));
  assert.notEqual(await grant(a, "hall"), await grant(other, "hall"));
  c.send({ op: "state", availability: "dnd" });
  c.send({ op: "voice", scope: "hall" });
  await c.take("error");
  c.send({ op: "state", availability: "focus" });
  c.send({ op: "voice", scope: "hall" });
  await c.take("error");
  await grant(c, "room");
  c.send({ op: "state", availability: "available", quiet: false });
  a.send({ op: "state", availability: "available", quiet: false });
  await wait(2150);
  a.send({ op: "social", target: second.id, kind: "knock" });
  await c.take("social", (m) => m.kind === "knock");
  c.send({ op: "social", target: user.id, kind: "yes" });
  const channel = async (client) =>
    JSON.parse(
      Buffer.from(
        (await client.take("private")).grant.token.split(".")[1],
        "base64url",
      ),
    ).video.room;
  const personal = await channel(a);
  assert(personal.includes("-private-"));
  assert.equal(personal, await channel(c));
  console.log("PASS grants for room, hall, private, DND and focus");
  console.log(
    "PASS membership, role, revoke, isolation, move, TTL, DND, reconnect, gesture",
  );
} finally {
  for (const s of sockets) s.close();
  proc.kill();
}
