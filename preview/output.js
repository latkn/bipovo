(() => {
  const media = navigator.mediaDevices;
  const capable = !!window.AudioContext?.prototype.setSinkId;
  const text = (ru,en) => document.documentElement.lang === "en" ? en : ru;
  let restricted = false, loading = true;
  const key = "bipovo.preview.output";
  const contexts = (window.bipovoAudioContexts ??= new Set());
  const musicContexts = new Set();
  const follow = "@general";
  let music = follow;
  const musicSink = () => music === follow ? selected : music;
  let selected = "",
    devices = [],
    message = "",
    busy = false;
  try {
    selected = localStorage.getItem(key) || "";
    music = localStorage.getItem(key + ".deck") ?? follow;
  } catch {}
  function remember(id) {
    selected = id;
    window.notifyOutput?.(id);
    try {
      localStorage.setItem(key, id);
    } catch {}
  }
  window.villageAudio = (options, deck = false) => {
    const ctx = new AudioContext(options);
    const group = deck ? musicContexts : contexts;
    group.add(ctx);
    ctx.addEventListener("statechange", () => {
      if (ctx.state === "closed") group.delete(ctx);
    });
    const id = deck ? musicSink() : selected;
    if (id && capable) {
      ctx.setSinkId(id).catch(() => {
        if ((deck ? musicSink() : selected) === id && !busy && ctx.state !== "closed")
          choose("", "Устройство недоступно. Включён системный выход.", deck && music !== follow);
      });
    }
    return ctx;
  };
  let effects;
  window.playVillageClip = async (clip) => {
    effects ??= window.villageAudio();
    const source = effects.createMediaElementSource(clip);
    source.connect(effects.destination);
    clip.addEventListener("ended", () => source.disconnect(), { once: true });
    if (effects.state === "suspended") await effects.resume();
    await clip.play();
  };
  function render() {
    for (const box of document.querySelectorAll(".soundOutput")) {
      const select = box.querySelector("select");
      const deck = box.hasAttribute("data-deck-output");
      select.replaceChildren(new Option("Как в системе", ""));
      if (deck) select.prepend(new Option(document.documentElement.lang === "en" ?
        "Same as radio" : "Как у рации", follow));
      devices.forEach((d, i) =>
        select.add(new Option(d.label || "Выход " + (i + 1), d.deviceId)),
      );
      if (capable && media?.selectAudioOutput)
        select.add(new Option("Выбрать другое устройство…", "@pick"));
      else if (restricted)
        select.add(new Option(text("Показать устройства…","Show devices…"), "@access"));
      const current = deck ? music : selected;
      if (restricted && current && current !== follow && !devices.some(d=>d.deviceId===current))
        select.add(new Option(text("Сохранённое устройство","Saved device"),current));
      select.value = deck ? music : selected;
      select.disabled = busy || loading || !capable || select.options.length === 1;
      box.querySelector("button").disabled = busy;
      box.querySelector("small").textContent =
        box.dataset.feedback || (deck || loading ? "" : message || (!capable
          ? text("Выбери устройство в настройках звука системы.","Choose the output in system sound settings.")
          : restricted && !media?.selectAudioOutput
            ? text("Чтобы увидеть список, выбери «Показать устройства…» и разреши доступ к микрофону. Он сразу выключится.","Choose “Show devices…” and allow microphone access. The microphone will switch off immediately.")
            : select.options.length === 1
              ? text("Подключи наушники или колонки и открой список снова.","Connect headphones or speakers and reopen the list.")
              : ""));
    }
  }
  async function list() {
    try {
      const all = await media.enumerateDevices();
      restricted = capable && !!media.getUserMedia && !all.some(d =>
        d.kind === "audiooutput" && d.deviceId && d.deviceId !== "default");
      devices = capable
        ? all.filter(
            (d) =>
              d.kind === "audiooutput" &&
              d.deviceId &&
              d.deviceId !== "default",
          )
        : [];
      if (!restricted && selected && !busy && !devices.some((d) => d.deviceId === selected))
        await choose("", "Устройство недоступно. Включён системный выход.");
      if (!restricted && music && music !== follow && !busy && !devices.some(d => d.deviceId === music))
        await choose(follow, "", true);
    } catch {
      message = "Список устройств недоступен.";
    }
    loading=false;
    render();
  }
  async function reveal() {
    busy=true;
    message=text("Запрашиваем доступ…","Requesting access…");
    render();
    try {
      const stream=await media.getUserMedia({audio:true,video:false});
      stream.getTracks().forEach(track=>track.stop());
      message="";
      await list();
      if(restricted)message=text("Другие выходы не найдены. Проверь подключение наушников или колонок.","No other outputs found. Check your headphones or speakers.");
    } catch (e) {
      message=e.name==="NotAllowedError"
        ? text("Нет доступа к микрофону. Разреши его в настройках конфиденциальности системы и повтори выбор.","Allow microphone access in system privacy settings and try again.")
        : text("Не удалось открыть список. Проверь подключение микрофона.","Could not load devices. Check the microphone connection.");
    } finally {
      busy=false;
      render();
    }
  }
  async function choose(id, note = "", deck = false) {
    if (busy) return;
    if (id === "@access") return reveal();
    busy = true;
    message = note;
    render();
    let probe;
    function save(value) {
      if (!deck) return remember(value);
      music = value;
      try { localStorage.setItem(key + ".deck", music); } catch {}
    }
    function* targets() {
      if (!deck) yield* contexts;
      if (deck || music === follow) yield* musicContexts;
    }
    try {
      if (id === "@pick") {
        const d = await media.selectAudioOutput();
        id = d.deviceId;
        if (!devices.some((item) => item.deviceId === id)) devices.push(d);
      }
      const sink = id === follow ? selected : id;
      if (!targets().next().value && sink) {
        probe = new AudioContext();
        await probe.setSinkId(sink);
      }
      for (const ctx of targets())
        if (ctx.state !== "closed" && capable) await ctx.setSinkId(sink);
      save(id);
    } catch (e) {
      if (e.name !== "AbortError") {
        for (const ctx of targets())
          if (ctx.state !== "closed" && capable)
            await ctx.setSinkId("").catch(() => {});
        save("");
        message = "Не удалось переключить звук. Выбран системный выход.";
      }
    } finally {
      if (probe) await probe.close();
      busy = false;
      render();
    }
  }
  async function test(box,deck = false) {
    let ctx;
    try {
      ctx = new AudioContext();
      await ctx.resume();
      const sink = deck ? musicSink() : selected;
      if (sink) await ctx.setSinkId(sink);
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
      box.dataset.feedback=text("Проверка звука · два коротких сигнала","Sound test · two short tones");
      render();
      setTimeout(() => {void ctx.close();delete box.dataset.feedback;render()}, 1200);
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
        void list();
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
    box.querySelector("button").onclick = () => test(box);
    if (window.notifyOutput && capable) {
      const row = box.cloneNode(true);
      row.dataset.deckOutput = "";
      const label = document.documentElement.lang === "en" ? "Boombox stream" : "Трансляция магнитолы";
      row.querySelector("strong").textContent = label;
      row.querySelector("select").setAttribute("aria-label", label);
      row.querySelector("select").onchange = e => choose(e.target.value, "", true);
      row.querySelector("button").onclick = () => test(row,true);
      box.after(row);
    }
    render();
    void list();
  };
  media?.addEventListener("devicechange", list);
  navigator.permissions?.query({name:"microphone"}).then(permission=>{
    permission.addEventListener("change",()=>{if(!busy)void list()});
  }).catch(()=>{});
})();
