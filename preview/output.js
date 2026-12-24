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
  let monitor=null;
  window.micTestActive=()=>!!monitor;
  function micPanel(box){
    const popup=box.closest("dialog");
    if(!popup)return;
    const en=document.documentElement.lang==="en";
    const tr=(ru,eng)=>en?eng:ru;
    const root=document.createElement("section");
    root.className="micCheck";
    root.innerHTML='<button type="button" aria-pressed="false"></button><small role="status"></small>';
    box.after(root);
    if(window.localVoiceAvailable?.()){
      const option=document.createElement("label");
      option.className="fastVoice";
      const input=document.createElement("input");
      input.type="checkbox";
      const hint=document.createElement("small");
      hint.textContent=tr("На стабильной связи следующие реплики слышны быстрее. При резких перебоях возможны паузы.","On a stable connection, later phrases start sooner. Sudden network stalls may cause pauses.");
      option.append(input,tr("Уменьшить задержку голоса","Lower voice latency"),hint);
      root.after(option);
      try {input.checked=localStorage.getItem("bipovo.fastVoice")==="1"}
      catch {input.disabled=true}
      input.onchange=()=>{
        try {localStorage.setItem("bipovo.fastVoice",input.checked?"1":"0")}
        catch {input.checked=!input.checked;input.disabled=true}
      };
    }
    const button=root.querySelector("button"), note=root.querySelector("small");
    const idle=tr("Проверить микрофон","Test microphone");
    const hint=tr("Лучше в наушниках. Только ты услышишь себя, без записи и эфира.","Use headphones. Only you will hear yourself. No recording or broadcast.");
    button.textContent=idle;
    note.textContent=hint;
    button.onclick=async()=>{
      if(monitor){monitor.stop();return}
      if(window.airBusy?.()||window.airRecording?.()||window.micTestBusy?.()||document.querySelector("#ptt.active")){
        note.textContent=tr("Сначала заверши передачу или запись.","Finish transmitting or recording first.");
        return;
      }
      const state=monitor={stop};
      const events=new AbortController();
      const watch=new MutationObserver(()=>{if(!root.isConnected||!popup.open)stop()});
      watch.observe(popup,{childList:true,subtree:true,attributes:true,attributeFilter:["open"]});
      let ctx,stream,timer;
      function stop(message=hint){
        if(monitor!==state)return;
        monitor=null;
        watch.disconnect();
        events.abort();
        clearTimeout(timer);
        stream?.getTracks().forEach(t=>t.stop());
        if(ctx&&ctx.state!=="closed")void ctx.close().catch(()=>{});
        button.textContent=idle;
        button.setAttribute("aria-pressed","false");
        note.textContent=message;
      }
      for(const [target,event] of [[popup,"close"],[window,"pagehide"],[window,"blur"],[document,"visibilitychange"]])
        target.addEventListener(event,()=>stop(),{signal:events.signal});
      button.textContent=tr("Остановить проверку","Stop test");
      button.setAttribute("aria-pressed","true");
      note.textContent=tr("Подключаем микрофон…","Opening microphone…");
      try{
        ctx=window.villageAudio();
        await ctx.resume();
        if(monitor!==state)return;
        const id=window.micTestInput?.();
        stream=await media.getUserMedia({video:false,audio:{
          echoCancellation:true,noiseSuppression:true,...(id?{deviceId:{exact:id}}:{})
        }});
        if(monitor!==state){stream.getTracks().forEach(t=>t.stop());return}
        const track=stream.getAudioTracks()[0];
        if(!track||track.readyState!=="live")throw new Error();
        track.onended=()=>stop(tr("Микрофон отключён.","Microphone disconnected."));
        const gain=ctx.createGain();
        gain.gain.value=.35;
        ctx.createMediaStreamSource(stream).connect(gain).connect(ctx.destination);
        note.textContent=tr("Скажи пару слов. Проверка выключится через 15 секунд.","Say a few words. The test stops after 15 seconds.");
        timer=setTimeout(()=>stop(),15000);
      }catch(e){
        if(monitor!==state)return;
        window.micTestFailure?.(e);
        stop(e.name==="NotAllowedError"?tr("Разреши доступ к микрофону и попробуй снова.","Allow microphone access and try again."):
          tr("Проверь подключение микрофона и устройство вывода.","Check your microphone and output device."));
      }
    };
  }
  window.outputPanel = (anchor) => {
    const box = document.createElement("section");
    box.className = "soundOutput";
    box.innerHTML =
      '<strong>Куда выводить звук</strong><select aria-label="Устройство вывода"></select><button type="button" aria-label="Проверить звук" title="Проверить звук"><svg viewBox="0 0 16 16" width="16" height="16" fill="currentColor"><path d="M3 1h2v1h2v2h2v1h2v2h2v2h-2v2H9v1H7v2H5v1H3z"/></svg></button><small role="status"></small>';
    anchor.before(box);
    micPanel(box);
    box.querySelector("select").onchange = (e) => choose(e.target.value);
    box.querySelector("button").onclick = test;
    render();
    void list();
  };
  media?.addEventListener("devicechange", list);
})();
