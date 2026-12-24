(() => {
  const key="bipovo.faults.v1";
  const labels={ui:"Ошибка интерфейса",resource:"Не загрузился ресурс",async:"Сбой фоновой задачи",style:"Заблокирован стиль",connection:"Нет подтверждения связи",scene:"Не сохранена обстановка",service:"Ошибка службы",audio:"Ошибка аудио"};
  labels.sceneLoad="Не удалось загрузить обстановку";
  Object.assign(labels,{
    sceneBall:"Не удалось сохранить положение мяча",
    sceneLibrary:"Не удалось сохранить коллекцию предметов",
    sceneRooms:"Список изб изменился во время сохранения",
    sceneWire:"На гирлянде оказалась недоступная фотография",
    sceneSize:"В избе слишком много изображений для сохранения",
    sceneFormat:"Сервер отклонил данные обстановки избы",
    sceneConflict:"Кто-то изменил обстановку раньше, загружена версия сервера",
    sceneBusy:"Предыдущее изменение стола ещё не подтверждено"
  });
  Object.assign(labels,window.voiceFaultLabels);
  let memory=[], persistent=true;
  const read=()=>{
    if(!persistent)return memory;
    try {
      return JSON.parse(localStorage.getItem(key)||"[]").filter(x=>Number.isSafeInteger(x?.time)&&x.time>Date.now()-7*86400000&&x.time<=Date.now()&&typeof x.code==="string"&&Object.hasOwn(labels,x.code)&&typeof x.version==="string"&&/^\d+\.\d+\.\d+$/.test(x.version)).slice(-100).map(({time,code,version,count})=>({
        time,code,version,count:Number.isSafeInteger(count)&&count>0?count:1
      }));
    } catch {return memory}
  };
  function store(data){
    memory=data;
    try{localStorage.setItem(key,JSON.stringify(data));persistent=true;return true}catch{persistent=false;return false}
  }
  store(read());
  window.bipFault=code=>{
    if(typeof code!=="string"||!Object.hasOwn(labels,code))return;
    const time=Date.now();
    const data=read();
    const repeat=data.find(x=>x.code===code&&x.version==="__VERSION__"&&time-x.time<60000);
    if(repeat){repeat.count++;store(data);return}
    store([...data.slice(-99),{time,code,version:"__VERSION__",count:1}]);
  };
  window.voiceReady?.();
  window.addEventListener("error",event=>window.bipFault(event.target===window?"ui":"resource"),true);
  window.addEventListener("unhandledrejection",()=>window.bipFault("async"));
  document.addEventListener("securitypolicyviolation",e=>{if(e.effectiveDirective.startsWith("style"))window.bipFault("style")});
  window.openDiagnostics=()=>{
    show("Диагностика",'<p>Бипово __VERSION__ · Последние 100 ошибок за 7 дней. Только на этом устройстве.</p><textarea id="faultList" aria-label="Журнал ошибок" rows="7" readonly></textarea><div class="actions"><button id="wipeFaults">Очистить</button><button class="primary" id="copyFaults">Скопировать отчёт</button></div><small id="faultResult" role="status"></small>',"settings");
    const box=$("faultList");
    const refresh=()=>{
      const rows=read();
      const report=window.voiceReport?.();
      box.rows=report?12:7;
      const summary={schema:"bipovo.diagnostics.v2",version:"__VERSION__",persistent,
        errors:rows.length,voice:report||undefined};
      box.value=[summary,...rows.slice().reverse().map(x=>({
        time:new Date(x.time).toISOString(),version:x.version,code:x.code,count:x.count,
        area:x.code.startsWith("scene")?"studio":/^(voice|mic|audio)/.test(x.code)?"audio":"client",
        message:labels[x.code]
      }))].map(row=>JSON.stringify(row)).join("\n");
    };
    refresh();
    $("wipeFaults").onclick=()=>{$("faultResult").textContent=store([])?"Журнал очищен":"Хранилище недоступно";window.voiceReady?.();refresh()};
    $("copyFaults").onclick=async()=>{
      refresh();
      try{await navigator.clipboard.writeText(box.value);$("faultResult").textContent="Скопировано"}
      catch{box.select();$("faultResult").textContent="Нажми Ctrl+C"}
    };
  }
})();
