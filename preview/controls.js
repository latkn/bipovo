(() => {
  $("village").title = "Деревня Бипово";
  function refresh() {
    const content = $("content");
    const level = content.querySelector('[data-cue="level"]:not(#toneLevel)');
    if (level) window.adaptRange(level);
    for (const input of content.querySelectorAll(
      'input[type="number"]:not(.stepped)',
    )) {
      input.classList.add("stepped");
      const wrap = document.createElement("div");
      wrap.className = "pixelStepper";
      input.before(wrap);
      for (const dir of [-1, 1]) {
        const b = document.createElement("button");
        b.type = "button";
        b.textContent = dir < 0 ? "−" : "+";
        b.ariaLabel = dir < 0 ? "Уменьшить" : "Увеличить";
        b.onclick = (e) => {
          e.preventDefault();
          dir < 0 ? input.stepDown() : input.stepUp();
          input.dispatchEvent(new Event("input", { bubbles: true }));
          input.dispatchEvent(new Event("change", { bubbles: true }));
        };
        wrap.append(b);
        if (dir < 0) wrap.append(input);
      }
    }
  }
  new MutationObserver(refresh).observe($("content"), {
    childList: true,
    subtree: true,
  });
})();
