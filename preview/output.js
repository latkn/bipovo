(() => {
  const media = navigator.mediaDevices;
  const capable = !!window.AudioContext?.prototype.setSinkId;
  const key = "bipovo.preview.output";
  const contexts = new Set();
  let selected = "",
    devices = [],
    message = "",
    busy = false;
  try {
    selected = localStorage.getItem(key) || "";
  } catch {}
  function remember(id) {
    selected = id;
    window.notifyOutput?.(id);
    try {
      localStorage.setItem(key, id);
    } catch {}
  }
  window.villageAudio = () => {
    const ctx = new AudioContext();
    contexts.add(ctx);
    ctx.addEventListener("statechange", () => {
      if (ctx.state === "closed") contexts.delete(ctx);
    });
    if (selected && capable) {
      const id = selected;
      ctx.setSinkId(id).catch(() => {
        if (selected === id && !busy)
          choose("", "Устройство недоступно. Включён системный выход.");
      });
    }
    return ctx;
  };
  function render() {
    for (const box of document.querySelectorAll(".soundOutput")) {
      const select = box.querySelector("select");
      select.replaceChildren(new Option("Как в системе", ""));
      devices.forEach((d, i) =>
        select.add(new Option(d.label || "Выход " + (i + 1), d.deviceId)),
      );
      if (capable && media?.selectAudioOutput)
        select.add(new Option("Выбрать другое устройство…", "@pick"));
      select.value = selected;
      select.disabled = busy || select.options.length === 1;
      box.querySelector("button").disabled = busy;
      box.querySelector("small").textContent =
        message ||
        (select.options.length === 1
          ? "Браузер показывает только системный выход."
          : "");
    }
  }
  async function list() {
    try {
      const all = await media.enumerateDevices();
      devices = capable
        ? all.filter(
            (d) =>
              d.kind === "audiooutput" &&
              d.deviceId &&
              d.deviceId !== "default",
          )
        : [];
      if (selected && !busy && !devices.some((d) => d.deviceId === selected))
        return choose("", "Устройство недоступно. Включён системный выход.");
    } catch {
      message = "Список устройств недоступен.";
    }
    render();
  }
  async function choose(id, note = "") {
    if (busy) return;
    busy = true;
    message = note;
    render();
    let probe;
    try {
      if (id === "@pick") {
        const d = await media.selectAudioOutput();
        id = d.deviceId;
        if (!devices.some((item) => item.deviceId === id)) devices.push(d);
      }
      if (!contexts.size && id) {
        probe = new AudioContext();
        await probe.setSinkId(id);
      }
      for (const ctx of contexts)
        if (ctx.state !== "closed" && capable) await ctx.setSinkId(id);
      remember(id);
    } catch (e) {
      if (e.name !== "AbortError") {
        for (const ctx of contexts)
          if (ctx.state !== "closed" && capable)
            await ctx.setSinkId("").catch(() => {});
        remember("");
        message = "Не удалось переключить звук. Выбран системный выход.";
      }
    } finally {
      if (probe) await probe.close();
      busy = false;
      render();
    }
  }
  async function test() {
    let ctx;
    try {
      ctx = new AudioContext();
      await ctx.resume();
      if (selected) await ctx.setSinkId(selected);
      for (const [offset, hz] of [
        [0, 523],
        [0.16, 784],
      ]) {
        const o = ctx.createOscillator(),
          g = ctx.createGain(),
          t = ctx.currentTime + offset;
        o.frequency.value = hz;
        g.gain.setValueAtTime(0, t);
        g.gain.linearRampToValueAtTime(0.055, t + 0.016);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.4);
        o.connect(g).connect(ctx.destination);
        o.start(t);
        o.stop(t + 0.41);
      }
      setTimeout(() => ctx.close(), 800);
    } catch {
      if (ctx) void ctx.close();
      message = "Не удалось воспроизвести сигнал.";
      render();
    }
  }
  window.outputPanel = (anchor) => {
    const box = document.createElement("section");
    box.className = "soundOutput";
    box.innerHTML =
      '<strong>Куда выводить звук</strong><select aria-label="Устройство вывода"></select><button type="button" aria-label="Проверить звук" title="Проверить звук"><svg viewBox="0 0 16 16" width="16" height="16" fill="currentColor"><path d="M3 1h2v1h2v2h2v1h2v2h2v2h-2v2H9v1H7v2H5v1H3z"/></svg></button><small role="status"></small>';
    anchor.before(box);
    box.querySelector("select").onchange = (e) => choose(e.target.value);
    box.querySelector("button").onclick = test;
    render();
    void list();
  };
  media?.addEventListener("devicechange", list);
})();
