(() => {
  const scene = document.querySelector(".scene");
  const cat = scene.querySelector(".cat");
  const canvas = cat.querySelector("canvas");
  const ctx = canvas.getContext("2d");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");

  // Coordinates follow landSVG.svg. Leave the crossbars visible between panes.
  const pane = "M0 0h6v5H0zM8 0h6v5H8zM0 6h6v7H0zM8 6h6v7H8z";
  const houses = [64, 200, 336].map((x, i) => `
    <g transform="translate(${x} 0)" style="--shift:-${8 + i * 7}s">
      <g class="shutters" opacity="0" fill="#343250">
        <path transform="translate(-28 83)" d="${pane}"/>
        <path transform="translate(14 83)" d="${pane}"/>
        <path d="M-5 84h10v9H-5zM-31 98h20v2h-20zM11 98h20v2H11z"/>
      </g>
      <g class="smoke" transform="translate(23 45)" fill="#cbc4de">
        ${[0,1.5,3].map(delay => `<path opacity="0" style="animation-delay:-${delay+i*.4}s" d="M-3 -1v-2h2v-1h3v1h1v2H1v1h-3v-1z"/>`).join("")}
      </g>
    </g>`).join("");
  cat.insertAdjacentHTML("beforebegin", `<svg class="chimneys" viewBox="0 0 400 150" shape-rendering="crispEdges" aria-hidden="true">${houses}</svg>`);

  function purr() {
    if (!window.AudioContext) return;
    const ac = new AudioContext();
    const rate = ac.sampleRate;
    const sound = ac.createBuffer(1, Math.floor(rate * 1.55), rate);
    const samples = sound.getChannelData(0);
    let phase = 0, air = 0;
    for (let i = 0; i < samples.length; i++) {
      const t = i / rate;
      phase += 2*Math.PI*(24+1.6*Math.sin(t*5))/rate;
      const pulse = (.6+.4*Math.cos(phase))**3;
      air += .09*(Math.random()*2-1-air);
      const tone = Math.sin(phase*5)+.46*Math.sin(phase*8)+.22*Math.sin(phase*11);
      samples[i] = .04*Math.sin(Math.PI*t/1.55)*(.6-.4*Math.cos(8*t))*(.25+.75*pulse)*(tone+air*2);
    }
    const source = ac.createBufferSource();
    source.buffer = sound;
    source.connect(ac.destination);
    source.onended = () => ac.close();
    source.start();
  }

  let x = .32, direction = 1, step = 0, petAt = -Infinity, pauseUntil = 0;
  let visible = false, timer;
  cat.hidden = false;
  function tick() {
    clearTimeout(timer);
    const now = performance.now();
    const pet = now - petAt < 1650;
    const active = visible && !document.hidden;
    scene.classList.toggle("running", active);
    if (!active) return;
    if (!pet && !reduced.matches && now >= pauseUntil && !cat.matches(":focus-visible")) {
      x += direction * .0035;
      if (x >= .94 || x <= .06) direction *= -1;
      step++;
    }
    cat.style.transform = "translateX(" + Math.round((scene.clientWidth-cat.offsetWidth)*x) + "px)";
    canvas.style.transform = "scaleX(" + -direction + ")";
    const pose = pet ? "pet" : reduced.matches ? "curl" : "walk";
    const frame = pet ? Math.min(7, Math.floor((now-petAt)/110)) : step;
    ctx.clearRect(0,0,40,25);
    ctx.drawImage(window.tabbyFrame(pose, frame),0,0);
    if (!reduced.matches || pet) timer = setTimeout(tick, reduced.matches ? 1650 : 80);
  }
  cat.onpointerenter = () => { pauseUntil = performance.now() + 900; };
  cat.onclick = () => {
    if (performance.now()-petAt < 1650) return;
    petAt = performance.now();
    tick();
    purr();
  };
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    tick();
  }).observe(scene);
  document.addEventListener("visibilitychange", tick);
  reduced.addEventListener("change", tick);
  window.addEventListener("resize", tick);
})();
