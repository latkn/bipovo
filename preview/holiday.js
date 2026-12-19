(() => {
  let beforeMeeting;
  window.meetingPause=()=>{
    if(me.mode==="meeting" && beforeMeeting===undefined){
      beforeMeeting=restMode;
      setMode("paused",false);
    }else if(me.mode!=="meeting" && beforeMeeting!==undefined){
      setMode(beforeMeeting,false);
      beforeMeeting=undefined;
    }
  };
  if(new URLSearchParams(location.search).has("longBreak")){
    setTimeout(()=>{window.sampleElapsed=295;restScene("active",600)},350);
  }
  window.breakBell = (kind) => {
    if (restMode === "normal") window.playVillageCue?.(kind, true);
  };
  window.breakView = (active) => {
    const scene = document.querySelector(".restScene");
    const art = scene.querySelector(".restArt");
    art.replaceChildren($("town").querySelector(".land").cloneNode(true));
    const sky = $("town").querySelector(".sky").cloneNode(true);
    sky.setAttribute("aria-hidden", "true");
    art.setAttribute("aria-hidden", "true");
    scene.prepend(sky);
    scene.querySelector("h2").innerHTML = heading(
      active ? "Бипово отдыхает" : "С возвращением!",
    );
    scene.classList.toggle("morning", !active);
    window.breakBell(active ? "breakStart" : "breakEnd");
  };
  if (new URLSearchParams(location.search).has("rest")) {
    setTimeout(() => {
      show(
        "Перерыв в Бипово",
        '<div class="actions"><button id="sampleRest" class="primary">Послушать и посмотреть</button></div>',
      );
      $("sampleRest").onclick = () => {
        close();
        startDue(10);
        const snapshot = due;
        setTimeout(() => {
          if (due === snapshot && !$("popup").open) run("rest:active");
        }, 10020);
      };
    }, 350);
  }
})();

;(() => {
  const sample = new URLSearchParams(location.search).has("paused");
  let previous = "normal";
  try {
    if (localStorage.getItem("efir.resumeMode") === "quiet") previous = "quiet";
  } catch {}
  const change = setMode;
  setMode = (mode, persist = true) => {
    if (mode === "paused" && restMode !== mode) {
      previous = restMode;
      if (persist && !sample) try {localStorage.setItem("efir.resumeMode",previous)} catch {}
    }
    change(mode, persist && !sample);
  };
  const timer = $("timer");
  const label = "Продолжить таймер";
  function update() {
    if (restMode !== "paused") return;
    for (const button of [timer, mini.querySelector(".miniClock")]) {
      if (!button) continue;
      button.removeAttribute("title");
      if (button.getAttribute("aria-label") !== label) button.setAttribute("aria-label",label);
    }
  }
  const observer = new MutationObserver(update);
  observer.observe(timer,{attributes:true,attributeFilter:["aria-label"],childList:true});
  observer.observe(mini,{childList:true,subtree:true});
  document.addEventListener("click", event => {
    if (restMode !== "paused" || !event.target.closest("#timer,#mini .miniClock")) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    setMode(previous, me.mode !== "meeting");
    if (!due) {
      const [m,s] = clock().split(":").map(Number);
      startDue(m*60+s);
    }
  },true);
  if (sample) {
    setMode("paused",false);
    startDue(754);
  }
  update();
})();
