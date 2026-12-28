(() => {
  const colors = ["#69d2bb", "#ffa859", "#e283a1", "#9fa6f3", "#e7c95a", "#91c976"];
  const codec = { codec: "opus", sampleRate: 48000, numberOfChannels: 1 };
  const maxFrames = 1500;
  let panel;
  const tr = (ru, en) => window.airEnglish ? en : ru;
  const fmt = (seconds) => "0:" + String(seconds).padStart(2, "0");
  const current = (p) => panel === p && p.rack.isConnected &&
    p.popup.open && p.room === window.airRoom();

  function stopMic(s) {
    clearTimeout(s.timer);
    s.stream?.getTracks().forEach((track) => track.stop());
    if (s.processor) {
      s.processor.onaudioprocess = null;
      s.processor.disconnect();
    }
    if (s.ctx && s.ctx.state !== "closed") s.ctx.close().catch(() => {});
  }

  function stopRecord(p) {
    if (!p.record) return;
    const s = p.record;
    p.record = null;
    stopMic(s);
    if (s.encoder && s.encoder.state !== "closed") s.encoder.close();
  }

  function stopPlay(p) {
    if (!p.play) return;
    const s = p.play;
    p.play = null;
    clearTimeout(s.timer);
    if (s.decoder && s.decoder.state !== "closed") s.decoder.close();
    if (s.ctx.state !== "closed") s.ctx.close().catch(() => {});
  }

  window.closeRecorder = () => {
    if (!panel) return;
    const p = panel;
    panel = null;
    p.observer.disconnect();
    p.popup.removeEventListener("close", window.closeRecorder);
    clearTimeout(p.timer);
    stopRecord(p);
    stopPlay(p);
    p.draft = null;
  };
  window.airRecording = () => !!panel?.record;
  window.addEventListener("pagehide", window.closeRecorder);

  function send(op, data) {
    try {
      return window.airSend(op, data) !== false;
    } catch {
      return false;
    }
  }

  function notice(p, message) {
    if (!current(p)) return;
    p.message = message;
    render(p);
  }

  function button(parent, label, action, className = "dub") {
    const el = document.createElement("button");
    el.type = "button";
    el.className = className;
    el.textContent = label;
    el.onclick = action;
    parent.append(el);
    return el;
  }

  function face(p, title, caption, playing) {
    const el = document.createElement("div");
    el.className = playing ? "deckFace playing" : "deckFace";
    el.innerHTML = window.tapeArt(colors[Math.min(p.items.length, 5)], true);
    const label = document.createElement("b");
    label.textContent = title;
    const hint = document.createElement("small");
    hint.textContent = caption;
    el.append(label, hint);
    p.rack.append(el);
    return label;
  }

  function render(p) {
    if (!current(p)) return;
    p.rack.replaceChildren();
    if (p.record || p.draft) {
      const s = p.record;
      const title = s
        ? "● " + fmt(Math.floor(s.frames / 50)) + " / 0:30"
        : tr("Моя кассета", "My tape") + " · " + fmt(p.draft.seconds);
      const caption = s
        ? (s.finishing ? tr("Обработка записи…", "Preparing tape…") :
          s.started ? tr("Идёт запись", "Recording") : tr("Подключаем микрофон…", "Opening microphone…"))
        : tr("Прослушай запись перед отправкой", "Listen before sharing");
      const label = face(p, title, caption, !!s || !!p.play);
      if (s) s.label = label;
      const footer = p.rack.appendChild(document.createElement("footer"));
      button(footer, tr("Отмена", "Cancel"), () => {
        stopRecord(p);
        stopPlay(p);
        p.draft = null;
        p.message = "";
        render(p);
      }, "dub alt").disabled = !!p.saving;
      if (s) {
        button(footer, tr("■ Стоп", "■ Stop"), () => finish(p, s)).disabled = !s.started || s.finishing;
      } else {
        button(footer, p.play ? tr("■ Стоп", "■ Stop") : tr("▶ Прослушать", "▶ Play"), () => {
          if (p.play) {
            stopPlay(p);
            render(p);
          } else {
            play(p, "", p.draft.data);
          }
        }).disabled = !!p.saving;
        button(footer, tr("Оставить в избе", "Share in the room"), () => save(p)).disabled = !!p.saving;
      }
    } else {
      const header = p.rack.appendChild(document.createElement("div"));
      header.className = "tapeRow";
      header.appendChild(document.createElement("b")).textContent =
        tr("Кассеты избы", "Room tapes") + " · " + p.items.length + "/6";
      header.appendChild(document.createElement("span")).textContent = tr("До полуночи", "Until midnight");
      p.items.forEach((t, i) => {
        const active = p.play?.id === t.id;
        const el = button(p.rack, "", () => {
          stopPlay(p);
          if (active) render(p);
          else play(p, t.id);
        }, active ? "cassette playing" : "cassette");
        el.innerHTML = window.tapeArt(colors[i], true);
        const info = el.appendChild(document.createElement("span"));
        info.appendChild(document.createElement("b")).textContent = t.name;
        info.appendChild(document.createElement("small")).textContent =
          new Date(t.at).toLocaleTimeString(window.airEnglish ? "en" : "ru", { hour: "2-digit", minute: "2-digit" }) + " · " + fmt(t.seconds);
        el.appendChild(document.createElement("i")).textContent = active ? "■" : "▶";
      });
      if (p.items.length < 6) {
        button(p.rack, tr("● Записать кассету", "● Record a tape"), () => record(p));
      } else {
        p.rack.appendChild(document.createElement("small")).textContent =
          tr("На сегодня все кассеты заняты", "All tapes are full for today");
      }
    }
    if (p.message) {
      const status = p.rack.appendChild(document.createElement("div"));
      status.className = "demoHint";
      status.setAttribute("role", "status");
      status.textContent = p.message;
    }
  }

  function recordError(p, s, message = tr("Микрофон недоступен", "Microphone unavailable")) {
    if (p.record !== s) return;
    stopRecord(p);
    notice(p, message);
  }

  async function record(p) {
    if (!current(p) || p.record || p.saving) return;
    if (window.airBusy?.() || window.micTestActive?.()) {
      notice(p, tr("Заверши передачу по рации", "Finish transmitting on the radio"));
      return;
    }
    stopPlay(p);
    p.message = "";
    const s = p.record = { packets: [], frames: 0 };
    render(p);
    try {
      s.stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1 } });
      if (!current(p) || p.record !== s) {
        stopMic(s);
        return;
      }
      s.ctx = window.villageAudio({ sampleRate: codec.sampleRate });
      s.encoder = new AudioEncoder({
        output(chunk) {
          const packet = new Uint8Array(chunk.byteLength);
          chunk.copyTo(packet);
          s.packets.push(packet);
        },
        error: () => recordError(p, s),
      });
      s.encoder.configure({ ...codec, bitrate: 24000 });
      s.processor = s.ctx.createScriptProcessor(1024, 1, 1);
      const frame = new Float32Array(960);
      let offset = 0;
      s.processor.onaudioprocess = ({ inputBuffer }) => {
        if (p.record !== s || !s.started || s.finishing) return;
        try {
          for (const sample of inputBuffer.getChannelData(0)) {
            frame[offset++] = sample;
            if (offset !== frame.length) continue;
            const data = new AudioData({
              ...codec,
              format: "f32",
              numberOfFrames: frame.length,
              timestamp: s.frames * 20000,
              data: frame,
            });
            try {
              s.encoder.encode(data);
            } finally {
              data.close();
            }
            offset = 0;
            s.frames++;
            if (s.frames % 50 === 0) s.label.textContent = "● " + fmt(s.frames / 50) + " / 0:30";
            if (s.frames === maxFrames) {
              void finish(p, s);
              break;
            }
          }
        } catch {
          recordError(p, s);
        }
      };
      s.stream.getAudioTracks()[0].addEventListener("ended", () => recordError(p, s), { once: true });
      const mute = s.ctx.createGain();
      mute.gain.value = 0;
      s.ctx.createMediaStreamSource(s.stream).connect(s.processor).connect(mute).connect(s.ctx.destination);
      await s.ctx.resume();
      if (!current(p) || p.record !== s) return;
      s.started = true;
      s.timer = setTimeout(() => finish(p, s), 30000);
      render(p);
    } catch {
      recordError(p, s);
    }
  }

  async function finish(p, s) {
    if (p.record !== s || s.finishing) return;
    s.finishing = true;
    stopMic(s);
    render(p);
    try {
      await s.encoder.flush();
      if (!current(p) || p.record !== s) return;
      if (!s.packets.length) {
        recordError(p, s, tr("Запись слишком короткая", "Recording is too short"));
        return;
      }
      const bytes = s.packets.reduce((size, packet) => size + packet.length + 2, 0);
      if (s.packets.length > maxFrames || bytes > 150000) throw Error();
      const parts = s.packets.map((packet) =>
        String.fromCharCode(packet.length >> 8, packet.length & 255, ...packet));
      p.draft = { data: btoa(parts.join("")), seconds: Math.ceil(s.packets.length / 50) };
      stopRecord(p);
      render(p);
    } catch {
      recordError(p, s, tr("Не удалось подготовить запись", "Could not prepare recording"));
    }
  }

  function save(p) {
    if (!current(p) || p.saving || !p.draft) return;
    stopPlay(p);
    if (!send("tapePut", p.draft)) {
      notice(p, tr("Не удалось отправить кассету", "Could not share tape"));
      return;
    }
    p.saving = true;
    p.timer = setTimeout(() => {
      p.saving = false;
      notice(p, tr("Изба не ответила", "The room did not respond"));
    }, 5000);
    notice(p, tr("Отправляем кассету…", "Sharing tape…"));
  }

  function playError(p, s) {
    if (p.play !== s) return;
    stopPlay(p);
    notice(p, tr("Не удалось воспроизвести кассету", "Could not play tape"));
  }

  function play(p, id, data) {
    if (!current(p)) return;
    p.message = "";
    let s;
    try {
      const ctx = window.villageAudio();
      s = p.play = { ctx, id };
      ctx.resume().catch(() => playError(p, s));
      s.timer = setTimeout(() => playError(p, s), 5000);
      if (data) decode(p, s, data);
      else if (!send("tapeGet", { id })) playError(p, s);
    } catch {
      if (s) playError(p, s);
      else notice(p, tr("Воспроизведение недоступно", "Playback unavailable"));
    }
    render(p);
  }

  async function decode(p, s, encoded) {
    if (s.decoder) return;
    const chunks = [];
    let frames = 0;
    try {
      if (typeof encoded !== "string" || encoded.length > 200000) throw Error();
      const raw = atob(encoded);
      s.decoder = new AudioDecoder({
        error: () => playError(p, s),
        output(data) {
          try {
            if (p.play !== s || data.numberOfFrames + frames > 1440000) {
              playError(p, s);
              return;
            }
            const pcm = new Float32Array(data.numberOfFrames);
            data.copyTo(pcm, { planeIndex: 0, format: "f32-planar" });
            chunks.push(pcm);
            frames += pcm.length;
          } catch {
            playError(p, s);
          } finally {
            data.close();
          }
        },
      });
      s.decoder.configure(codec);
      let index = 0;
      for (let offset = 0; offset < raw.length; ) {
        const size = raw.charCodeAt(offset) * 256 + raw.charCodeAt(offset + 1);
        offset += 2;
        if (!size || size > 1275 || offset + size > raw.length || index === maxFrames) throw Error();
        const data = Uint8Array.from(raw.slice(offset, offset + size), (byte) => byte.charCodeAt(0));
        s.decoder.decode(new EncodedAudioChunk({ type: "key", timestamp: index++ * 20000, data }));
        offset += size;
      }
      await s.decoder.flush();
      if (!current(p) || p.play !== s) return;
      if (!frames) throw Error();
      const buffer = s.ctx.createBuffer(1, frames, codec.sampleRate);
      const pcm = buffer.getChannelData(0);
      let offset = 0;
      for (const chunk of chunks) {
        pcm.set(chunk, offset);
        offset += chunk.length;
      }
      await s.ctx.resume();
      if (!current(p) || p.play !== s) return;
      clearTimeout(s.timer);
      const source = s.ctx.createBufferSource();
      source.buffer = buffer;
      source.connect(s.ctx.destination);
      source.onended = () => {
        if (p.play !== s) return;
        stopPlay(p);
        render(p);
      };
      source.start();
    } catch {
      playError(p, s);
    }
  }

  window.openRecorder = () => {
    window.closeRecorder();
    const room = window.airRoom();
    if (!room) return;
    show(tr("Диктофон", "Tape recorder"), '<div class="airRack" id="rackLab"></div>');
    const rack = document.getElementById("rackLab");
    const popup = document.getElementById("popup");
    if (!rack || !popup) return;
    const p = panel = { room, rack, popup, items: [] };
    p.observer = new MutationObserver(() => {
      if (panel === p && !current(p)) window.closeRecorder();
    });
    p.observer.observe(popup, { attributes: true, attributeFilter: ["open"], childList: true, subtree: true });
    popup.addEventListener("close", window.closeRecorder);
    if (!send("tapeList", {})) {
      notice(p, tr("Изба недоступна", "The room is unavailable"));
    } else {
      render(p);
    }
  };

  window.tapeEvent = (m) => {
    const p = panel;
    if (!p || !current(p) || m.room !== p.room) return;
    if (m.type === "tapes" && Array.isArray(m.items)) {
      p.items = m.items.filter((item) => item && typeof item.id === "string" &&
        typeof item.name === "string" && Number.isFinite(item.at) &&
        Number.isInteger(item.seconds) && item.seconds > 0 && item.seconds <= 30).slice(0, 6);
      if (p.play?.id && !p.items.some((item) => item.id === p.play.id)) stopPlay(p);
      render(p);
    } else if (m.type === "tapeData" && p.play?.id && p.play.id === m.id) {
      void decode(p, p.play, m.data);
    } else if (m.type === "tapeSaved" && p.saving) {
      clearTimeout(p.timer);
      p.saving = false;
      if (m.ok) p.draft = null;
      notice(p, m.ok ? "" : tr("Не удалось оставить кассету в избе", "Could not leave the tape in the room"));
    }
  };
})();
