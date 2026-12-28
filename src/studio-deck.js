let session,
  volumeLevel = 0.36,
  lastDJ = "",
  requestId = 0;

let deckMuted = false;
try {
  deckMuted = localStorage.getItem("bipovo.musicMuted") === "1";
  const level = localStorage.getItem("bipovo.musicVolume");
  if (level !== null && Number.isFinite(+level))
    volumeLevel = Math.min(1, Math.max(0, +level));
} catch {}
function rememberDeck() {
  try {
    localStorage.setItem("bipovo.musicMuted", deckMuted ? "1" : "0");
    localStorage.setItem("bipovo.musicVolume", String(volumeLevel));
  } catch {}
}
function unlockMusic() {
  if (session?.gain && session.ctx.state === "suspended")
    session.ctx.resume().catch(() => {});
}
window.addEventListener("pointerdown", unlockMusic);
window.addEventListener("keydown", unlockMusic);
const audioConfig = { codec: "opus", sampleRate: 48000, numberOfChannels: 2 };
function emitDeck(fields) {
  bridge("deckSend", { room: keys[me.room], ...fields });
}
function stopTrack() {
  requestId++;
  const s = session;
  session = null;
  clearTimeout(s?.ack);
  clearInterval(s?.monitor);
  s?.stream?.getTracks().forEach((t) => t.stop());
  if (s?.proc) {
    s.proc.port.close();
    s.proc.disconnect();
  }
  if (s?.codec && s.codec.state !== "closed") s.codec.close();
  s?.ctx.close();
  mixMusic();
}
function mixMusic() {
  if (!window.efirReady) return;
  const audible = !!session?.gain && !deckMuted && !stopped(me) && !me.offline;
  if (session?.gain)
    session.gain.gain.setTargetAtTime(
      audible ? volumeLevel * (tx || model.speaking?.length ? 0.18 : 1) : 0,
      session.ctx.currentTime,
      0.045,
    );
  syncMusicAudience();
  updateDeckLamp();
  // The animation represents the room broadcast, independently of local volume.
  const live = !!window.dj && layout(me.room).deckState !== "stored";
  document.body.classList.toggle("onAirMusic", live);
  document.body.classList.toggle("deckBeat", live);
  document.querySelectorAll("#rooms strong").forEach((el, i) => {
    el.querySelector(".songMark")?.remove();
    const p = model.peers.find((p) => p.room === keys[i] && p.dj);
    if (p) {
      const mark = document.createElement("i");
      mark.className = "songMark";
      mark.title = "Ведёт " + p.name;
      mark.textContent = " ♫";
      el.append(mark);
    }
  });
}
let audiencePlaying = false;
function syncMusicAudience() {
  const s = session;
  const playing = !!(s?.gain && !s.stream && !deckMuted && volumeLevel > 0 &&
    !stopped(me) && !me.offline && guest() && s.ctx.state === "running" &&
    s.room === keys[me.room] && s.id === window.dj?.id &&
    layout(me.room).deckState !== "stored" && s.time > 0 && s.time + 1.5 > s.ctx.currentTime);
  if (playing !== audiencePlaying) {
    audiencePlaying = playing;
    window.airAudienceUpdate?.(playing);
  }
}
function musicSync() {
  const dj = window.dj?.id || "";
  const pending = session?.stream && session.pending;
  if (pending && dj === session.id) {
    clearTimeout(session.ack);
    session.pending = false;
  }
  if (
    session &&
    (session.room !== keys[me.room] ||
      (session.id !== dj && !pending) ||
      layout(me.room).deckState === "stored")
  )
    stopTrack();
  if (
    dj &&
    !session &&
    !deckMuted &&
    !widgetOnly &&
    !restOnly &&
    layout(me.room).deckState !== "stored" &&
    guest()
  )
    listenDeck();
  if (lastDJ !== dj) {
    lastDJ = dj;
    if ($("deckPanel") && $("popup").open) deck();
  }
  mixMusic();
  window.airAudienceUpdate?.(audiencePlaying);
}
function finishDeck() {
  if (session?.stream) emitDeck({ op: "dj", source: "" });
  stopTrack();
  if ($("deckPanel") && $("popup").open) deck();
}
function audioError(s) {
  window.bipFault?.("audio");
  if (session !== s) return;
  finishDeck();
  deckMessage("Источник звука недоступен");
}
// Only instantaneous signal and elapsed time stay in memory, never samples.
function watchSignal(s) {
  s.began = performance.now();
  s.lastSignal = 0;
  let warned = false;
  s.monitor = setInterval(() => {
    if (session !== s) return;
    syncMusicAudience();
    const now = performance.now();
    const inactive = now - (s.lastSignal || s.began) > 5000;
    const line = $("deckSignal");
    const suspended = s.ctx.state === "suspended";
    const hint = suspended
      ? "Нажми здесь, чтобы включить звук"
      : inactive
        ? s.stream
          ? "Источник молчит. Проверь, включён ли звук при выборе окна."
          : !s.lastPacket || now - s.lastPacket > 5000
            ? "Музыка не поступает. Проверь связь."
            : "От ведущего идёт тишина."
        : s.lastSignal
          ? s.stream
            ? "Звук поступает в эфир"
            : "Сигнал получен"
          : "Ждём звук…";
    if (line && line.textContent !== hint) line.textContent = hint;
    if (inactive && !warned && !suspended) {
      warned = true;
      if (s.stream && !$("popup").open) notice("Магнитофон · источник молчит");
      if (!s.stream && !s.lastPacket) window.bipFault?.("audio");
    }
    if (!inactive) warned = false;
  }, 500);
}
const deckMac=/Macintosh/.test(navigator.userAgent);
function deckMessage(text){
  const line=$("deckError");
  if(line){line.textContent=text;line.hidden=!text}
  else if(text)notice(text);
}
function captureProblem(e,input){
  if(e.name==="NotAllowedError"||e.name==="SecurityError")
    return input?"Нет доступа к аудиовходу. Проверь разрешение на микрофон для Бипово.":
      deckMac?"Выбор отменён или нет доступа. На Mac проверь Бипово в настройках конфиденциальности → Запись экрана и системного звука.":
      "Выбор отменён или нет доступа. Разреши передачу звука при выборе окна.";
  if(e.message==="no-track")return input?"Вход не передаёт звук. Выбери другой вход.":
    "Окно передано без звука. Выбери источник со звуком или виртуальный аудиовход.";
  if(e.message==="codec")return "На этом устройстве недоступен кодировщик музыки Opus.";
  if(e.name==="AbortError")return "Выбор источника отменён. Попробуй ещё раз.";
  return "Источник звука недоступен. Выбери другой источник.";
}
async function broadcast(input) {
  const room = keys[me.room],
    picker = $("captureDevice"),
    ticket = ++requestId;
  const stillOpen = () => keys[me.room] === room && picker?.isConnected && $("popup").open;
  let stream, s;
  try {
    if (!window.AudioEncoder || !window.AudioData) throw Error("codec");
    stream = input
      ? await navigator.mediaDevices.getUserMedia({
          audio: {
            deviceId: { exact: input },
            echoCancellation: false,
            noiseSuppression: false,
            autoGainControl: false,
          },
        })
      : await navigator.mediaDevices.getDisplayMedia({
          // Display capture requires a video track. Discard it before any processing.
          video: { frameRate: { ideal: 1 } },
          audio: { suppressLocalAudioPlayback: false, echoCancellation: false,
            noiseSuppression: false, autoGainControl: false, channelCount: { ideal: 2 } },
          systemAudio: "include",
          selfBrowserSurface: "exclude",
        });
    for (const track of stream.getVideoTracks()) {
      track.stop();
      stream.removeTrack(track);
    }
    if (!stream.getAudioTracks().some((track) => track.readyState === "live"))
      throw Error("no-track");
    if (
      ticket !== requestId ||
      !stillOpen() ||
      layout(me.room).deckState === "stored"
    ) {
      stream.getTracks().forEach((t) => t.stop());
      return;
    }
    stopTrack();
    session = s = {
      room,
      stream,
      pending: true,
      id: me.id,
      ctx: new AudioContext({ sampleRate: 48000 }),
    };
    watchSignal(s);
    stream.getAudioTracks()[0].onended = () => {
      if (session === s) {finishDeck();deckMessage("Источник прекратил передачу звука.");}
    };
    // A busy renderer may deliver many 20 ms frames at once. Preserve up to
    // a second of stereo, but never dump the whole burst ahead of the radio.
    const pendingMusic = [];
    let tokens = 4, refill = performance.now();
    function sendMusic() {
      const now = performance.now();
      tokens = Math.min(4, tokens + (now - refill) * 0.068);
      refill = now;
      while (tokens >= 1 && pendingMusic.length) {
        tokens--;
        emitDeck({ op: "music", data: pendingMusic.shift() });
      }
    }
    s.codec = new AudioEncoder({
      error: () => audioError(s),
      output: (chunk) => {
        if (session !== s || window.dj?.id !== me.id || keys[me.room] !== room)
          return;
        const bytes = new Uint8Array(chunk.byteLength);
        chunk.copyTo(bytes);
        if (pendingMusic.length >= 50) pendingMusic.shift();
        pendingMusic.push(btoa(String.fromCharCode(...bytes)));
        sendMusic();
      },
    });
    s.codec.configure({ ...audioConfig, bitrate: 160000 });
    await s.ctx.audioWorklet.addModule("/studio/deck-capture.js");
    if (session !== s) return;
    s.proc = new AudioWorkletNode(s.ctx, "deck-capture", {
      channelCount: 2, channelCountMode: "explicit",
    });
    s.proc.onprocessorerror = () => audioError(s);
    let timestamp = 0;
    s.proc.port.onmessage = ({ data: frame }) => {
      if (session !== s) return;
      if (frame.some(v => Math.abs(v) > 0.0001)) s.lastSignal = performance.now();
      if (s.codec.encodeQueueSize < 50) {
        const data = new AudioData({
          ...audioConfig, format: "f32", numberOfFrames: 960, data: frame, timestamp,
        });
        s.codec.encode(data);
        data.close();
      }
      timestamp += 20000;
    };
    s.ctx
      .createMediaStreamSource(stream)
      .connect(s.proc)
      .connect(s.ctx.destination);
    await s.ctx.resume();
    if (session !== s) return;
    if (!stillOpen()) return stopTrack();
    s.ack = setTimeout(() => {
      if (session === s && s.pending) audioError(s);
    }, 6000);
    emitDeck({ op: "dj", source: input ? "Аудиоканал" : "Звук приложения" });
    mixMusic();
    deck();
  } catch (e) {
    const current = s ? session === s : ticket === requestId;
    stream?.getTracks().forEach((t) => t.stop());
    if (!current) return;
    if (s) stopTrack();
    if (!stillOpen()) return;
    if (e.name !== "NotAllowedError" && e.name !== "AbortError") window.bipFault?.("audio");
    deckMessage(captureProblem(e,input));
  }
}
// Music can tolerate more latency than speech. Schedule on the audio clock,
// keeping enough decoded audio for bursts of late packets and UI stalls.
function scheduleDeck(s, node, duration) {
  const now = s.ctx.currentTime;
  // A late batch may already contain the missing audio. Don't turn a short
  // scheduling slip into another full startup delay.
  if (!s.time || now - s.time > 1) s.time = now + 1.25;
  else if (s.time <= now) s.time = now + 0.1;
  const lead = s.time - now;
  // Compensate for small differences between capture and playback clocks.
  const speed = lead < 0.5 ? 0.995 : lead < 1 ? 0.998 : lead > 1.5 ? 1.002 : 1;
  node.playbackRate.value = speed;
  node.start(s.time);
  s.time += duration / speed;
}
function listenDeck() {
  if (session || !guest() || deckMuted) return;
  try {
    const ctx = window.villageAudio({ sampleRate: 48000 }, true);
    const s = (session = {
      ctx,
      room: keys[me.room],
      id: window.dj.id,
      gain: ctx.createGain(),
      time: 0,
      count: 0,
    });
    watchSignal(s);
    s.gain.gain.value = 0;
    s.gain.connect(ctx.destination);
    s.codec = new AudioDecoder({
      error: () => audioError(s),
      output: (data) => {
        try {
          if (session !== s || s.time > ctx.currentTime + 2.2) return;
          const b = ctx.createBuffer(
            data.numberOfChannels,
            data.numberOfFrames,
            data.sampleRate,
          );
          for (let i = 0; i < b.numberOfChannels; i++)
            data.copyTo(b.getChannelData(i), {
              planeIndex: i,
              format: "f32-planar",
            });
          if (
            b.getChannelData(0).some((v) => Math.abs(v) > 0.0001) ||
            (b.numberOfChannels > 1 &&
              b.getChannelData(1).some((v) => Math.abs(v) > 0.0001))
          )
            s.lastSignal = performance.now();
          const node = ctx.createBufferSource();
          node.buffer = b;
          node.connect(s.gain);
          scheduleDeck(s, node, b.duration);
          if (!audiencePlaying || performance.now() >= (s.nextReport || 0)) {
            s.nextReport = performance.now() + 4000;
            const alreadyPlaying = audiencePlaying;
            syncMusicAudience();
            if (alreadyPlaying && audiencePlaying) window.airAudienceUpdate?.(true, true);
          }
        } finally {
          data.close();
        }
      },
    });
    s.codec.configure(audioConfig);
    ctx.resume().catch(() => audioError(s));
    mixMusic();
  } catch {
    stopTrack();
    notice("Воспроизведение недоступно");
  }
}
window.musicPacket = (m) => {
  const s = session;
  if (
    !s?.gain ||
    s.ctx.state !== "running" ||
    m.room !== s.room ||
    m.from !== s.id ||
    s.codec.decodeQueueSize >= 100
  )
    return;
  try {
    s.lastPacket = performance.now();
    s.codec.decode(
      new EncodedAudioChunk({
        type: "key",
        timestamp: s.count++ * 20000,
        data: Uint8Array.from(atob(m.data), (c) => c.charCodeAt(0)),
      }),
    );
  } catch {}
};

function muteDeck() {
  deckMuted = !deckMuted;
  if (!deckMuted && !volumeLevel) volumeLevel = 0.36;
  rememberDeck();
  if (deckMuted && session?.gain) stopTrack();
  else if (!deckMuted) listenDeck();
  updateDeckLamp();
  const level = $("musicLevel");
  if (level) {
    level.value = Math.round(volumeLevel * 100);
    window.paintLevel(level);
  }
}
function updateDeckLamp() {
  const tape = document.querySelector(".deskTray .tape");
  let button = document.querySelector(".deskTray .tableLamp");
  if (tape && guest() && !button) {
    button = document.createElement("button");
    button.className = "deckLamp tableLamp";
    button.addEventListener("pointerdown", (e) => e.stopPropagation());
    tape.after(button);
  } else if (!guest() || !tape) button?.remove();
  for (const el of document.querySelectorAll(".deckLamp")) {
    const off = deckMuted || !volumeLevel;
    if (el.dataset.off !== String(off)) window.lamp(el, off, "музыку у себя");
    el.onclick = muteDeck;
  }
}
function sourceDial(picker) {
  const dial = document.createElement("div");
  dial.className = "sourceDial";
  dial.innerHTML =
    '<button aria-label="Предыдущий источник">◀</button><output aria-live="polite"></output><button aria-label="Следующий источник">▶</button>';
  picker.after(dial);
  const move = (by) => {
    const options = Array.from(picker.options).filter((o) => !o.disabled);
    const pos = options.indexOf(picker.selectedOptions[0]);
    if (options.length)
      picker.value =
        options[
          (Math.max(pos, 0) + by + options.length) % options.length
        ].value;
    dial.querySelector("output").textContent =
      picker.selectedOptions[0]?.text || "Нет источника";
    dial.firstChild.disabled = dial.lastChild.disabled = options.length < 2;
    $("startStream").disabled = options.length === 0;
    $("deckPrivacy").textContent = !options.length
      ? "Для эфира нужен виртуальный аудиовход или стереомикшер."
      : picker.value
        ? "Коллеги услышат весь звук этого входа, включая звонки и уведомления."
        : "Выбери окно и включи звук. Видеодорожка отключится сразу. При выборе всего экрана в эфир попадёт и рация.";
  };
  dial.firstChild.onclick = () => move(-1);
  dial.lastChild.onclick = () => move(1);
  picker.options[0].disabled = !navigator.mediaDevices?.getDisplayMedia;
  if (picker.options[0].disabled) picker.options[0].text = "Нет источника";
  move(0);
  let scan=0;
  async function refreshInputs(ask=false){
    const id=++scan;
    let permission;
    try{
      // WebKit can hide device names until microphone access has been granted.
      if(ask){
        permission=await navigator.mediaDevices.getUserMedia({audio:true,video:false});
        permission.getTracks().forEach(t=>t.stop());
      }
      const list=await navigator.mediaDevices.enumerateDevices();
      if(id!==scan||!picker.isConnected)return;
      const previous=picker.value;
      picker.length=1;
      for(const d of list)
        if(d.kind==="audioinput"&&d.deviceId&&d.label&&/mix|loopback|cable|virtual|blackhole|микшер|стерео/i.test(d.label))
          picker.add(new Option(d.label,d.deviceId));
      if(ask&&picker.options.length>1)picker.selectedIndex=1;
      else if([...picker.options].some(o=>o.value===previous))picker.value=previous;
      move(0);
      if(ask)deckMessage(picker.options.length>1?"":"Виртуальный вход не найден. Проверь подключение аудиоустройства.");
    }catch(e){if(ask&&picker.isConnected)deckMessage(captureProblem(e,true))}
  }
  if(deckMac){
    const scanButton=document.createElement("button");
    scanButton.className="gameKey";
    scanButton.textContent="Найти виртуальные входы";
    scanButton.onclick=()=>refreshInputs(true);
    const info=document.createElement("small");
    info.textContent="Для поиска Mac может запросить микрофон. Поиск не запускает эфир.";
    $("deckPrivacy").after(scanButton,info);
  }
  void refreshInputs();
  $("startStream").onclick = async e=>{
    const button=e.currentTarget;
    if(button.disabled)return;
    button.disabled=true;deckMessage("");
    try{await broadcast(picker.value)}
    finally{if(button.isConnected)button.disabled=false}
  };
}
function deck(taking = false) {
  if (model?.solo) {
    notice("Музыкальный эфир доступен в общей деревне");
    return;
  }
  const own = !!session?.stream,
    listen = guest() && !taking && !own;
  const content = own
    ? '<div class="transport"><button class="primary" id="endStream">Завершить трансляцию</button></div>'
    : listen
      ? '<div class="gameMixer"><button class="deckLamp"></button>' +
        window.fader(
          "musicLevel",
          "Музыка у меня",
          Math.max(1, Math.round(volumeLevel * 100)),
          100,
        ) +
        "</div>" +
        btn(
          "takeDeck",
          '<svg viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M5 3h4V2h5v10h-1v1h-3v-1H9v-2h1V9h2V5H9v1H7v8H6v1H3v-1H2v-2h1v-1h2Z"/></svg>Поставить свою музыку',
          "takeDeck gameKey",
        )
      : '<select hidden id="captureDevice"><option value="">Приложение или экран со звуком</option></select><p class="hint" id="deckPrivacy"></p><p id="deckError" class="hint" role="alert" hidden></p>' +
        (taking
          ? '<p class="hint">Твоя музыка заменит текущий эфир.</p>'
          : "") +
        '<div class="transport">' +
        (taking ? btn("backDeck", "Назад") : "") +
        '<button class="primary" id="startStream">Начать трансляцию</button></div>';
  show(
    "Магнитофон",
    '<div id="deckPanel"><div class="deckArt">' +
      sprite(6) +
      '</div><div class="lcd"><small>' +
      esc(rooms[me.room]) +
      "</small><b>" +
      (own
        ? "Ты в эфире"
        : listen
          ? "Ведёт " + esc(window.dj.name)
          : "Выбери источник звука") +
      "</b>" +
      (session && !taking
        ? '<small id="deckSignal" role="status"></small>'
        : "") +
      "</div>" +
      content +
      "</div>",
  );
  if ($("captureDevice")) sourceDial($("captureDevice"));
  if ($("endStream")) $("endStream").onclick = finishDeck;
  if ($("musicLevel")) {
    const level = $("musicLevel");
    window.paintLevel(level);
    level.oninput = () => {
      window.paintLevel(level);
      volumeLevel = level.valueAsNumber / 100;
      if (deckMuted) muteDeck();
      else rememberDeck();
      mixMusic();
    };
  }
  updateDeckLamp();
}
window.addEventListener("pagehide", stopTrack);
