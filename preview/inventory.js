(() => {
  const boardId = 110,
    colors = ["Лимон", "Мята", "Персик", "Сирень"];
  let color = 0,
    notes = [],
    room = -1,
    editing = -1;
  const date = () => new Date().toLocaleDateString("sv-SE");
  const key = (i) =>
    "bipovo.sticky.v1." + (window.boardTown ? window.boardTown + "." : "") + i;
  function load(i) {
    if (window.sharedBoard) return window.sharedBoard.read(i);
    try {
      const data = JSON.parse(localStorage.getItem(key(i)));
      if (data?.day === date() && Array.isArray(data.notes))
        return data.notes.filter(
          (n) =>
            typeof n?.text === "string" &&
            typeof n.author === "string" &&
            Number.isInteger(n.color) &&
            colors[n.color],
        );
    } catch {}
    return [];
  }
  function persist() {
    if (window.sharedBoard) {
      if (!window.sharedBoard.write(room, notes)) notes = load(room);
      return;
    }
    try {
      localStorage.setItem(key(room), JSON.stringify({ day: date(), notes }));
    } catch {
      notice("Не удалось сохранить стикеры");
    }
    decorate();
  }
  function decorate() {
    const objects = layout(me.room).objects || [];
    const el = document.querySelector(
      '.placed[data-object="' +
        objects.findIndex((o) => o.id === boardId) +
        '"]',
    );
    if (!el) return;
    el.classList.add("boardProp");
    el.classList.toggle("onTable", !!layout(me.room).boardTable);
    el.setAttribute("aria-label", "Открыть флипчарт");
    el.title = "Флипчарт · " + rooms[me.room];
    const items = load(me.room);
    const count = items.length;
    const left = items.filter((n) => !n.done).length;
    const cols = Math.max(3, Math.ceil(Math.sqrt(count * 1.35))),
      rows = Math.max(2, Math.ceil(count / cols));
    const scale = Math.min(1, 30 / (10 * cols), 22 / (11 * rows));
    el.setAttribute(
      "aria-label",
      "Флипчарт · Заметок " + count + " · Осталось " + left,
    );
    el.title = rooms[me.room] + " · Заметок " + count + " · Осталось " + left;
    el.innerHTML =
      '<svg class="standingBoard" aria-hidden="true" viewBox="0 0 42 48" shape-rendering="crispEdges">' +
      '<path fill="#302139" d="M7 34h6v6h-2v5H9v2H3v-4h2v-5h2zm22 0h6v4h2v5h2v4h-6v-2h-2v-5h-2z"/><path fill="#df9656" d="M9 35h2v4H9v5H7v1H5v-1h2v-5h2zm22 0h2v4h2v5h2v1h-2v-1h-2v-5h-2z"/>' +
      '<path fill="#332237" d="M2 3h38v31h2v4H0v-4h2zM14 0h14v4H14z"/><path fill="#bb6f49" d="M3 4h36v31H3z"/><path fill="#fff3d4" d="M5 6h32v27H5z"/><path fill="#ffc16b" d="M1 34h40v2H1zM15 1h12v5H15z"/><path fill="#65414a" d="M17 2h8v2h-8zM7 32h10v2H7z"/><path fill="#dd6353" d="M8 32h5v2H8z"/>' +
      (count
        ? items

            .map(
              (n, i) =>
                '<g transform="translate(' +
                (6 + ((i % cols) * 30) / cols) +
                " " +
                (9 + (22 / rows) * Math.floor(i / cols)) +
                ") scale(" +
                scale +
                ')"><path fill="#bb8462" d="M0 0h9v9H0z"/><path fill="' +
                ["#ffcc39", "#63deb4", "#ff8768", "#b38bfa"][n.color] +
                '" d="M0 0h8v8H0z"/><path fill="#75434a" d="' +
                (n.done
                  ? "M1 3h2v2h2V3h1V2h1v2H6v2H5v1H3V6H2V5H1z"
                  : "M2 2h5v1H2zM2 4h3v1H2z") +
                '"/></g>',
            )
            .join("")
        : '<path fill="#b27c65" d="M20 14h2v4h4v2h-4v4h-2v-4h-4v-2h4z"/>') +
      "</svg>";
    const photo=window.printsForBoard?.().at(-1);
    if(photo){
      const image=document.createElement("img");image.className="boardPhoto";
      image.src=photo.url;image.alt="";el.append(image);
    }
  }
  new MutationObserver(decorate).observe(document.querySelector(".studio"), {
    childList: true,
  });
  decorate();
  window.refreshBoardThumb=decorate;
  let syncOpen;
  window.addEventListener("bipovo-board", () => {
    decorate();
    if ($("board") && $("popup").open) syncOpen?.();
  });
  function openBoard() {
    decorate();
    room = me.room;
    notes = load(room);
    editing = -1;
    color = notes.length % 4;
    show(
      "Флипчарт",
      '<section id="board"><div class="boardTop"><b></b><small>Сегодня</small></div><div id="stickies"></div><form id="pinForm"><textarea required maxlength="160" placeholder="Что важно помнить сегодня?" aria-label="Текст стикера"></textarea><div class="pinBar"><div id="paints">' +
        colors
          .map(
            (c, i) =>
              '<button type="button" class="paint paper' +
              i +
              '" title="' +
              c +
              '" aria-label="' +
              c +
              '"></button>',
          )
          .join("") +
        '</div><button type="button" id="cancelPin" hidden>Отмена</button><button type="submit" class="primary" id="submitPin">Прикрепить</button></div></form></section>',
    );
    const field = $("pinForm").querySelector("textarea");
    const roomKey = window.sharedBoard?.key(room);
    syncOpen = () => {
      if (room !== me.room || roomKey !== window.sharedBoard?.key(room)) {
        close();
        return;
      }
      const updated = load(room);
      if (JSON.stringify(notes) === JSON.stringify(updated)) return;
      if (editing >= 0) {
        editing = -1;
        $("submitPin").textContent = "Прикрепить";
        notice("Флипчарт обновился. Твой текст остался в черновике");
      }
      notes = updated;
      render();
    };
    const prints=document.createElement("div");prints.className="boardPrints";
    $("board").querySelector(".boardTop").after(prints);
    for(const photo of window.printsForBoard?.()||[]){
      const button=document.createElement("button"),img=document.createElement("img");
      img.src=photo.url;img.alt="";
      button.type="button";button.append(img,document.documentElement.lang==="en"?"To desk":"\u041d\u0430 \u0441\u0442\u043e\u043b");
      button.onclick=()=>window.takePrint(photo.id);prints.append(button);
    }
    $("board").querySelector(".boardTop b").textContent = rooms[room];
    function paint(i) {
      color = i;
      $("pinForm").className = "paper" + i;
      [...$("paints").children].forEach((el, j) =>
        el.setAttribute("aria-pressed", j === i),
      );
    }
    function reset() {
      editing = -1;
      field.value = "";
      $("submitPin").textContent = "Прикрепить";
      $("cancelPin").hidden = true;
      paint(notes.length % 4);
    }
    function render() {
      $("board").querySelector(".boardTop small").textContent =
        "Сегодня · " +
        notes.length +
        "   ✓ " +
        notes.filter((n) => n.done).length;
      $("stickies").innerHTML =
        notes
          .map(
            (n, i) =>
              '<article class="sticky paper' +
              n.color +
              (n.done ? " complete" : "") +
              '"><p>' +
              esc(n.text) +
              "</p><footer><small>" +
              esc(n.author) +
              '</small><button aria-label="' +
              (n.done ? "Вернуть в работу" : "Готово") +
              '" aria-pressed="' +
              !!n.done +
              '" data-done="' +
              i +
              '">✓</button><button aria-label="Редактировать" data-edit="' +
              i +
              '">✎</button><button aria-label="Снять стикер" data-remove="' +
              i +
              '">×</button></footer></article>',
          )
          .join("") ||
        '<div class="emptyBoard">Здесь будут записки для всей избы</div>';
    }
    const form = $("pinForm");
    form.insertAdjacentHTML(
      "beforebegin",
      '<button id="takePaper" type="button">＋ Взять стикер</button>',
    );
    const compose = (active) => {
      form.hidden = !active;
      $("takePaper").hidden = active;
      $("cancelPin").hidden = false;
      if (active) {
        field.focus();
        field.scrollIntoView({ block: "nearest" });
      }
    };
    compose(false);
    $("takePaper").onclick = () => {
      reset();
      compose(true);
    };
    $("cancelPin").onclick = () => {
      reset();
      compose(false);
    };
    [...$("paints").children].forEach((b, i) => (b.onclick = () => paint(i)));
    const pad = $("stickies");
    let lift;
    pad.onpointerdown = (e) => {
      const item = e.target.closest(".sticky");
      if (
        !item ||
        e.button !== 0 ||
        e.target.closest("button") ||
        notes.length < 2 ||
        lift
      )
        return;
      lift = { item, x: e.clientX, y: e.clientY, id: e.pointerId };
      pad.setPointerCapture(e.pointerId);
    };
    pad.onpointermove = (e) => {
      if (!lift || lift.id !== e.pointerId) return;
      const { item, x, y } = lift;
      if (Math.hypot(e.clientX - x, e.clientY - y) < 5 && !lift.active) return;
      lift.active = true;
      item.classList.add("lifted");
      item.style.translate = e.clientX - x + "px " + (e.clientY - y) + "px";
      const over = document
        .elementFromPoint(e.clientX, e.clientY)
        ?.closest(".sticky");
      lift.over?.classList.remove("landing");
      lift.over = over;
      over?.classList.add("landing");
    };
    function releaseNote(e) {
      if (!lift || lift.id !== e.pointerId) return;
      const { item, over } = lift;
      lift = null;
      item.classList.remove("lifted");
      item.style.translate = "";
      over?.classList.remove("landing");
      if (!over || e.type !== "pointerup") return;
      const children = [...pad.children],
        from = children.indexOf(item),
        to = children.indexOf(over);
      if (from < 0 || to < 0 || from === to) return;
      const edited = notes[editing];
      notes.splice(to, 0, notes.splice(from, 1)[0]);
      editing = notes.indexOf(edited);
      persist();
      render();
    }
    pad.onpointerup =
      pad.onlostpointercapture =
      pad.onpointercancel =
        releaseNote;
    $("stickies").onclick = (e) => {
      const b = e.target.closest("button");
      if (!b) return;
      const { done, edit, remove } = b.dataset;
      if (edit !== undefined) {
        editing = +edit;
        compose(true);
        field.value = notes[editing].text;
        paint(notes[editing].color);
        $("submitPin").textContent = "Сохранить";
        $("cancelPin").hidden = false;
        field.focus();
        return;
      }
      if (done !== undefined) notes[done].done = !notes[done].done;
      if (remove !== undefined) {
        notes.splice(+remove, 1);
        if (editing === +remove) reset();
        else if (editing > +remove) editing--;
      }
      persist();
      render();
    };
    $("pinForm").onsubmit = (e) => {
      e.preventDefault();
      const text = field.value.trim();
      if (!text) {
        field.focus();
        return;
      }
      if (editing < 0 && notes.length >= 40) {
        notice("На флипчарте уже 40 заметок");
        return;
      }
      if (editing >= 0) Object.assign(notes[editing], { text, color });
      else notes.push({ text, color, author: me.name, done: false });
      persist();
      render();
      reset();
      compose(false);
      $("stickies").scrollTop = $("stickies").scrollHeight;
    };
    field.onkeydown = (e) => {
      if (e.key === "Enter" && (e.ctrlKey || e.metaKey))
        $("pinForm").requestSubmit();
    };
    paint(color);
    render();
  }
  document.addEventListener("click", (e) => {
    if (e.target.closest(".boardProp")) openBoard();
  });
})();
