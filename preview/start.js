(() => {
  glyphs.Щ = [21, 21, 21, 21, 21, 31, 1];
  glyphs.Ж = [21, 21, 14, 4, 14, 21, 21];
  const map = window.bipMap,
    town = $("town"),
    demo = map.members.map((p) => ({ ...p })),
    original = { ...me };
  const panel = document.createElement("div");
  panel.id = "prologue";
  panel.hidden = true;
  const backdrop = town.querySelector(".sky").outerHTML,
    land = town.querySelector(".land").outerHTML;
  document.body.append(panel);
  const swatches = [
    ["Мандарин", "#ffae69"],
    ["Мята", "#86d9b7"],
    ["Черника", "#b7a4ff"],
    ["Пломбир", "#ffdb93"],
    ["Небо", "#80c9fa"],
    ["Малина", "#ff969b"],
  ];
  const art = {
    home: [
      "      y   ",
      "     yy   ",
      "  rrrr b  ",
      " rrrrrrr  ",
      "rrrrrrrrr ",
      " ooooobo  ",
      " oyyobbo  ",
      " oyyobbo  ",
      " bbbbbbb  ",
    ],
    mail: [
      "          ",
      "  wwwwwww ",
      " wrwwwwwrw",
      " wwrwwwrww",
      " wwwrwrwww",
      " wwwwrwwww",
      " wwwwwwwww",
      " wwwwwwwww",
      "          ",
    ],
    key: [
      "   yyyy    ",
      "  yy  yy   ",
      "  yy  yy   ",
      "   yyyy    ",
      "    yy     ",
      "    yyyy   ",
      "    yy     ",
      "    yyyy   ",
      "           ",
    ],
    seal: [
      "    rr     ",
      "   rrrr    ",
      "  rryyrr   ",
      " rrywwyrr  ",
      "  rryyrr   ",
      "   rrrr    ",
      "  rr  rr   ",
      "  r    r   ",
    ],
  };
  function pixel(id) {
    const colors = {
      w: "#fff4bb",
      r: "#da5a50",
      y: "#ffcc5d",
      o: "#e58c54",
      b: "#663646",
    };
    return (
      '<svg class="stampIcon" aria-hidden="true" viewBox="0 0 11 9" shape-rendering="crispEdges">' +
      art[id]
        .map((row, y) =>
          [...row]
            .map((c, x) =>
              c === " "
                ? ""
                : '<rect x="' +
                  x +
                  '" y="' +
                  y +
                  '" width="1" height="1" fill="' +
                  colors[c] +
                  '"/>',
            )
            .join(""),
        )
        .join("") +
      "</svg>"
    );
  }
  const sample = {
    title: "Пиксельный лес",
    host: "Лера",
    color: "#c7b4ee",
    code: "БИП-ЛЕС",
    demo: true,
  };
  const recentKey = "bipovo.preview.last",
    prefix = "bipovo.preview.post.";
  const memory = new Map();
  function read(k) {
    try {
      return JSON.parse(localStorage.getItem(k)) || memory.get(k);
    } catch {
      return memory.get(k);
    }
  }
  function write(k, v) {
    memory.set(k, v);
    try {
      localStorage.setItem(k, JSON.stringify(v));
    } catch {}
  }
  function find(code) {
    if (code === sample.code) return sample;
    const v = read(prefix + code);
    return v && v.code === code && v.expires > Date.now() ? v : null;
  }
  let place = null,
    role = "",
    back,
    previousFocus,
    draftName = "",
    draftColor = swatches[0][1],
    draftTown = "";
  const saved = () => {
    const v = read(recentKey);
    return v?.title && v?.host ? v : null;
  };
  const bind = (id, fn) => {
    if ($(id)) $(id).onclick = fn;
  };
  const button = (id, label, style = "mainKey") =>
    '<button type="button" class="' +
    style +
    '" id="' +
    id +
    '">' +
    label +
    "</button>";
  function front(kind, body, goBack) {
    if (panel.hidden) previousFocus = document.activeElement;
    panel.dataset.stage = kind;
    back = goBack;
    panel.hidden = false;
    town.inert = true;
    document.querySelector("main").inert = true;
    panel.innerHTML = backdrop + '<div class="gameStage">' + body + "</div>";
    panel.scrollTop = 0;
    bind("gameBack", goBack);
    if (kind !== "menu" && kind !== "atlas")
      panel
        .querySelector("input:not([readonly]),button:not(#gameBack)")
        ?.focus({ preventScroll: true });
  }
  function hide() {
    panel.hidden = true;
    panel.replaceChildren();
    town.inert = false;
    document.querySelector("main").inert = !town.hidden;
    back = null;
    if (previousFocus?.isConnected)
      previousFocus.focus({ preventScroll: true });
  }
  function card(step, title, body, goBack) {
    front(
      step,
      '<div class="farTown">' +
        land +
        '</div><section class="quest"><header>' +
        button("gameBack", step === "post" ? "×" : "←", "backKey") +
        "<h2>" +
        heading(title) +
        '</h2><i></i></header><div class="questBody">' +
        body +
        "</div></section>",
      goBack,
    );
    $("gameBack").setAttribute(
      "aria-label",
      step === "post" ? "Закрыть" : "Назад",
    );
  }

  // A sixteen-bar original loop. Only the title scene owns an audio context.
  function menuMusic() {
    const key = document.createElement("button");
    key.id = "menuTune";
    key.innerHTML =
      '<svg viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M5 3h4V2h5v10h-1v1h-3v-1H9v-2h1V9h2V5H9v1H7v8H6v1H3v-1H2v-2h1v-1h2Z"/><path class="slash" stroke="#ff9578" stroke-width="2" d="M1 1l14 14"/></svg>';
    panel.querySelector(".gameStage").append(key);
    let ctx,
      timer,
      enabled = true;
    try {
      enabled = localStorage.getItem("bipovo.tune") !== "off";
    } catch {}
    function paint() {
      key.setAttribute("aria-pressed", String(enabled));
      key.title = enabled ? "Выключить музыку" : "Включить музыку";
      key.setAttribute("aria-label", key.title);
    }
    function stop() {
      clearTimeout(timer);
      ctx?.close();
      ctx = null;
    }
    function play() {
      if (!enabled || document.hidden || !window.AudioContext) return;
      if (ctx) {
        if (ctx.state === "suspended") ctx.resume().catch(()=>{});
        return;
      }
      const ac = (ctx = new AudioContext()),
        master = ac.createGain();
      master.gain.value = 0.032;
      master.connect(ac.destination);
      function note(n, t, d, v, type = "triangle") {
        if (!n) return;
        const o = ac.createOscillator(),
          a = ac.createGain();
        o.type = type;
        o.frequency.value = 440 * 2 ** ((n - 69) / 12);
        a.gain.setValueAtTime(0, t);
        a.gain.linearRampToValueAtTime(v, t + 0.025);
        a.gain.exponentialRampToValueAtTime(0.0001, t + d);
        o.connect(a).connect(master);
        o.start(t);
        o.stop(t + d);
      }
      const chords = [
        [48, 55, 64, 71],
        [43, 55, 62, 69],
        [45, 52, 60, 67],
        [41, 53, 60, 69],
        [40, 52, 59, 67],
        [45, 52, 60, 67],
        [41, 53, 60, 67],
        [43, 55, 62, 69],
      ];
      const tune = [
        [76, 79, 83, 81],
        [79, 74, 0, 76],
        [72, 76, 79, 0],
        [77, 76, 72, 0],
        [71, 74, 79, 83],
        [81, 76, 72, 74],
        [76, 77, 81, 79],
        [74, 71, 0, 0],
        [79, 83, 86, 83],
        [81, 79, 74, 0],
        [76, 79, 84, 83],
        [81, 77, 76, 0],
        [79, 76, 71, 74],
        [72, 76, 79, 81],
        [77, 76, 74, 71],
        [72, 0, 0, 0],
      ];
      let bar = 0,
        t = ac.currentTime + 0.06;
      function queue() {
        while (t < ac.currentTime + 1) {
          const c = chords[bar % 8];
          note(c[0], t, 2.7, 0.85, "sine");
          [1, 2, 3, 2, 1, 2, 3, 2].forEach((k, i) =>
            note(c[k], t + i * 0.38, 0.87, 0.28),
          );
          tune[bar].forEach((n, i) =>
            note(n, t + [0, 0.76, 1.14, 1.9][i], 1.45, 0.64),
          );
          t += 3.04;
          bar = (bar + 1) % 16;
        }
        timer = setTimeout(queue, 350);
      }
      queue();
    }
    key.onclick = () => {
      enabled = !enabled;
      try {
        localStorage.setItem("bipovo.tune", enabled ? "on" : "off");
      } catch {}
      paint();
      if (enabled) play();
      else stop();
    };
    const wake = (e) => {
      if (!key.contains(e.target)) play();
    };
    function visibility() {
      if (document.hidden) stop();
      else play();
    }
    const observer = new MutationObserver(() => {
      if (key.isConnected && !panel.hidden) return;
      observer.disconnect();
      stop();
      panel.removeEventListener("pointerdown", wake);
      document.removeEventListener("visibilitychange", visibility);
    });
    observer.observe(panel, {
      childList: true,
      attributes: true,
      attributeFilter: ["hidden"],
    });
    panel.addEventListener("pointerdown", wake);
    document.addEventListener("visibilitychange", visibility);
    paint();
    play();
  }
  function start() {
    const last = saved();
    if(atlas.size) atlasMenu(); else front(
      "menu",
      "<h1>" +
        map.logo +
        heading("Бипово") +
        '</h1><p class="tagline">' +
        heading("Деревня удалёнщиков") +
        '</p><div class="townArt">' +
        land +
        '</div><div class="startButtons">' +
        (last
          ? button(
              "resumeTown",
              "Вернуться в «" + esc(last.title) + "»",
              "mainKey resumeKey",
            )
          : "") +
        button("createTown", pixel("home") + "Создать деревню") +
        button("joinTown", pixel("mail") + "У меня приглашение", "aquaKey") +
        "</div>" +
        '<div class="extraStarts">' +
        button("playSolo", "Побыть одному", "bareKey") +
        button("tryCrowd", "Комната на 15 человек", "bareKey") +
        "</div>",
      null,
    );
    menuMusic();
    bind("createTown", () => {
      draftName = "";
      draftTown = "";
      draftColor = swatches[0][1];
      profile(null);
    });
    bind("joinTown", () => letter(""));
    bind("resumeTown", () => activate(last, "host", last.host, last.color));
    bind("tryCrowd", () => window.openLongTable());
    bind("playSolo", () => {
      activate({ title: "Мой дом" }, "solo", "Ты", draftColor);
      map.enter(true);
    });
  }
  function profile(invite, returnTo = start) {
    const guest = !!invite;
    const intro = guest
      ? '<div class="postmark">' +
        pixel("mail") +
        "<div><strong>" +
        esc(invite.title) +
        "</strong><small>Приглашает " +
        esc(invite.host) +
        "</small></div></div>"
      : "";
    card(
      "profile",
      guest ? "Твой персонаж" : "Новая деревня",
      intro +
        '<form id="resident"><div class="spritePick"><div id="heroPc"></div><div><b id="heroName"></b><div id="dyes">' +
        swatches
          .map(
            ([name, color]) =>
              '<button type="button" title="' +
              name +
              '" aria-label="' +
              name +
              '" style="--dye:' +
              color +
              '"></button>',
          )
          .join("") +
        "</div></div></div>" +
        '<label>Твоё имя<input id="nickname" autocomplete="off" maxlength="20" required placeholder="Как тебя зовут?"></label>' +
        (guest
          ? ""
          : '<label>Название деревни<input id="townName" autocomplete="off" required maxlength="30" placeholder="Например, Сосновый бор"></label>') +
        '<p class="gameHint">' +
        (guest
          ? "Имя и цвет компьютера увидят соседи."
          : "Твой компьютер станет сервером. Чтобы коллеги могли зайти, оставь Бипово открытым.") +
        "</p>" +
        '<button class="mainKey" type="submit">' +
        (guest ? "Зайти в деревню" : "Основать деревню") +
        " →</button></form>",
      returnTo,
    );
    const nick = $("nickname");
    nick.value = draftName;
    if (!guest) {
      $("townName").value = draftTown;
      $("townName").oninput = (e) => {
        draftTown = e.target.value;
        e.target.setCustomValidity("");
      };
    }
    function paint() {
      $("heroPc").innerHTML = computer({
        ...original,
        color: draftColor,
        away: false,
        mode: "open",
      });
      $("heroName").textContent = nick.value.trim() || "Это ты";
      [...$("dyes").children].forEach((el, i) =>
        el.setAttribute("aria-pressed", swatches[i][1] === draftColor),
      );
    }
    [...$("dyes").children].forEach(
      (el, i) =>
        (el.onclick = () => {
          draftColor = swatches[i][1];
          paint();
        }),
    );
    nick.oninput = () => {
      draftName = nick.value;
      nick.setCustomValidity("");
      $("heroName").textContent = draftName.trim() || "Это ты";
    };
    paint();
    nick.focus({ preventScroll: true });
    $("resident").onsubmit = (e) => {
      e.preventDefault();
      for (const input of e.target.querySelectorAll("input"))
        if (!input.value.trim()) {
          input.setCustomValidity("Введи название или имя");
          input.reportValidity();
          return;
        }
      draftName = nick.value.trim();
      if (guest) {
        if (!find(invite.code))
          return letter(invite.code, "Срок приглашения истёк. Попроси новое.");
        activate(invite, "guest", draftName, draftColor);
        map.enter(false);
        return;
      }
      const next = {
        title: $("townName").value.trim(),
        host: draftName,
        color: draftColor,
      };
      issue(next);
      post(next, () => activate(next, "host", next.host, next.color), true);
    };
  }
  function issue(v) {
    v.id ??= v.code || crypto.randomUUID();
    v.code =
      "БИП-" +
      crypto
        .getRandomValues(new Uint32Array(2))
        .map((n) => 1000 + (n % 9000))
        .join("-");
    v.expires = Date.now() + 86400000;
    write(prefix + v.code, v);
    write(recentKey, v);
    storeDoor({...hostDoor(v),index:atlas.get(keyOf(v))?.index||0});
  }
  function post(v, done, fresh = false) {
    if (!find(v.code)) issue(v);
    card(
      "post",
      fresh ? "Городок готов" : "Почта Бипово",
      '<div class="envelope">' +
        pixel("seal") +
        "<b>" +
        esc(v.title) +
        "</b><small>Приглашает " +
        esc(v.host) +
        '</small><input id="passCode" readonly aria-label="Код приглашения" value="' +
        esc(v.code) +
        '"><small>Действует до ' +
        new Date(v.expires).toLocaleString("ru-RU", {
          day: "numeric",
          month: "long",
          hour: "2-digit",
          minute: "2-digit",
        }) +
        "</small></div>" +
        button("copyPost", "Скопировать код", "aquaKey") +
        '<p class="gameHint" id="postHint" role="status">В макете код работает в этом браузере.</p>' +
        button("toVillage", fresh ? "На карту →" : "Готово") +
        button("asGuest", "Посмотреть глазами коллеги", "textKey"),
      done,
    );
    bind("toVillage", done);
    bind("copyPost", async () => {
      $("passCode").select();
      let ok = false;
      try {
        ok = document.execCommand("copy");
        if (!ok) {
          await navigator.clipboard.writeText(v.code);
          ok = true;
        }
      } catch {}
      if ($("postHint"))
        $("postHint").textContent = ok
          ? "Код скопирован. Передай его коллеге."
          : "Код выделен. Нажми Ctrl + C.";
    });
    bind("asGuest", () => letter(v.code, "", () => post(v, done, fresh)));
  }
  function letter(code = "", message = "", goBack = start) {
    card(
      "letter",
      "Приглашение",
      '<form id="readPost"><div class="bigLetter">' +
        pixel("mail") +
        '</div><label>Код от коллеги<input id="letterCode" autocomplete="off" spellcheck="false" placeholder="БИП-0000-0000" maxlength="40"></label><p class="gameHint" role="status" id="letterError"></p><button class="mainKey">Открыть письмо →</button></form>' +
        button("exampleLetter", "Попробовать письмо от Леры", "textKey"),
      goBack,
    );
    const field = $("letterCode");
    field.value = code;
    field.focus({ preventScroll: true });
    $("letterError").textContent =
      message || "Вставь код, который тебе прислали.";
    field.oninput = () => {
      $("letterError").textContent = "";
    };
    function accept() {
      const v = find(field.value.trim().toUpperCase());
      if (!v) {
        $("letterError").textContent =
          "Код не найден или устарел. Проверь его или попроси новый.";
        field.focus();
        return;
      }
      draftName = "";
      draftColor = swatches.find((a) => a[1] !== v.color)[1];
      profile(v, () => letter(v.code, "", goBack));
    }
    $("readPost").onsubmit = (e) => {
      e.preventDefault();
      accept();
    };
    bind("exampleLetter", () => {
      field.value = sample.code;
      accept();
    });
  }
  const lastDoor = "bipovo.lastDoor.v1";
  function remember() {
    if (!place || !town.hidden || !panel.hidden || !rooms[me.room]) return;
    const next = {
      place,
      role,
      name: me.name,
      color: me.color,
      index: me.room,
      room: rooms[me.room],
    };
    if (JSON.stringify(read(lastDoor)) !== JSON.stringify(next))
      {write(lastDoor, next); storeDoor(next);}
  }
  new MutationObserver(remember).observe($("rooms"), { childList: true });
  window.addEventListener("pagehide", remember);
  function activate(v, mode, name, color) {
    window.boardTown = v.id || v.code || mode;
    place = v;
    if(mode!=="solo")storeDoor({...atlas.get(keyOf(v)),place:v,role:mode,name,color});
    role = mode;
    const residents =
      mode !== "guest"
        ? []
        : v.demo
          ? demo
          : [
              {
                ...original,
                name: v.host,
                color: v.color,
                room: 0,
                emoji: "👋",
                text: "Добро пожаловать!",
              },
            ];
    const sampleTeam = sampleResidents(v)?.flatMap((names, room) =>
      names.map((name, i) => ({...demo[(room*2+i)%demo.length], name, room, away:false, mode:"open"})));
    map.members.splice(0, map.members.length, ...(sampleTeam ?? residents));
    Object.assign(me, original, {
      name,
      color,
      room: 0,
      mode: "open",
      away: false,
      mute: false,
    });
    $("townLabel").textContent = v.title;
    $("inviteMap").hidden = mode !== "host";
    $("alone").hidden = true;
    hide();
    map.home();
    map.select(0);
  }
  town
    .querySelector("h1")
    .insertAdjacentHTML("afterend", '<b id="townLabel"></b>');
  town
    .querySelector(".townActions")
    .insertAdjacentHTML(
      "beforeend",
      '<div id="townExtras">' +
        button("inviteMap", "Пригласить коллег", "bareKey") +
        button("menuMap", "Мои деревни", "bareKey") +
        "</div>",
    );
  bind("menuMap", start);
  window.openBipPost = () => {
    if (role === "host") post(place, hide);
    else if (role === "guest") notice("Приглашения выдаёт владелец деревни");
    else start();
  };
  bind("inviteMap", window.openBipPost);
  panel.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && back) {
      e.preventDefault();
      back();
    }
  });
  const last = read(lastDoor);
  if (
    location.hash === "#map" ||
    location.hash === "#crowd" ||
    document.documentElement.hasAttribute("data-crowd")
  )
    $("inviteMap").hidden = true;
  else if (
    !location.pathname.endsWith("/Bipovo-online.html") &&
    location.hash !== "#start" &&
    last?.place?.title &&
    ["solo", "guest", "host"].includes(last.role) &&
    typeof last.name === "string" &&
    /^#[a-f0-9]{6}$/i.test(last.color)
  ) {
    activate(last.place, last.role, last.name, last.color);
    const index = rooms.indexOf(last.room);
    map.select(index >= 0 ? index : rooms[last.index] ? last.index : 0);
    map.enter(last.role === "solo");
  } else start();
})();
