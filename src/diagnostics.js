(() => {
  const key="bipovo.faults.v1";
  const labels={ui:"Ошибка интерфейса",resource:"Не загрузился ресурс",async:"Сбой фоновой задачи",style:"Заблокирован стиль",connection:"Нет подтверждения связи",scene:"Не сохранена обстановка",service:"Ошибка службы",audio:"Ошибка аудио"};
  labels.sceneLoad="Не удалось загрузить обстановку";
  const read=()=>{
    try {
      return JSON.parse(localStorage.getItem(key)||"[]").filter(x=>Number.isSafeInteger(x?.time)&&x.time>Date.now()-7*86400000&&Object.hasOwn(labels,x.code)&&typeof x.code==="string"&&/^\d+\.\d+\.\d+$/.test(x.version)).slice(-100);
    } catch {return []}
  };
  let memory=read();
  function store(data){
    memory=data;
    try{localStorage.setItem(key,JSON.stringify(data));return true}catch{return false}
  }
  store(memory);
  window.bipFault=code=>{
    if(!Object.hasOwn(labels,code))return;
    const time=Date.now();
    const data=read();
    if(data.some(x=>x.code===code&&time-x.time<60000))return;
    store([...data.slice(-99),{time,code,version:"__VERSION__"}]);
  };
  window.addEventListener("error",event=>window.bipFault(event.target===window?"ui":"resource"),true);
  window.addEventListener("unhandledrejection",()=>window.bipFault("async"));
  document.addEventListener("securitypolicyviolation",e=>{if(e.effectiveDirective.startsWith("style"))window.bipFault("style")});
  window.openDiagnostics=()=>{
    show("Диагностика",'<p>Бипово __VERSION__ · Последние 100 ошибок за 7 дней. Только на этом устройстве.</p><textarea id="faultList" aria-label="Журнал ошибок" rows="7" readonly></textarea><div class="actions"><button id="wipeFaults">Очистить</button><button class="primary" id="copyFaults">Скопировать отчёт</button></div><small id="faultResult" role="status"></small>',"settings");
    const box=$("faultList");
    const refresh=()=>{
      const rows=read();
      box.value="Бипово __VERSION__\n"+(rows.length?rows.reverse().map(x=>new Date(x.time).toISOString()+"  "+x.version+"  "+labels[x.code]).join("\n"):"Ошибок не найдено");
    };
    refresh();
    $("wipeFaults").onclick=()=>{$("faultResult").textContent=store([])?"Журнал очищен":"Хранилище недоступно";refresh()};
    $("copyFaults").onclick=async()=>{
      try{await navigator.clipboard.writeText(box.value);$("faultResult").textContent="Скопировано"}
      catch{box.select();$("faultResult").textContent="Нажми Ctrl+C"}
    };
  }
})();
