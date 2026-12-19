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
