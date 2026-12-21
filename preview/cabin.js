(() => {
  const main = document.querySelector("main"),
    studio = document.querySelector(".studio"),
    radio = document.querySelector(".radio");
  main.id = "cabin";
  const ink = "#241c35",
    gold = "#ffd480",
    pale = "#fff2b0",
    mint = "#84e1bd",
    wood = "#995645";
  let seed = 13;
  const random = (n) =>
    Math.floor(((seed = (seed * 16807) % 2147483647) / 2147483647) * n);
  const r = (x, y, w, h, c, cl = "") =>
    '<rect class="' +
    cl +
    '" x="' +
    x +
    '" y="' +
    y +
    '" width="' +
    w +
    '" height="' +
    h +
    '" fill="' +
    c +
    '"/>';
  const svg = (v, s, cl = "") =>
    '<svg class="' +
    cl +
    '" aria-hidden="true" viewBox="0 0 ' +
    v +
    '" preserveAspectRatio="none" shape-rendering="crispEdges">' +
    s +
    "</svg>";
  let vista =
    '<defs><linearGradient id="dusk" x2="0" y2="1"><stop stop-color="#292553"/><stop offset=".58" stop-color="#7662a0"/><stop offset="1" stop-color="#ffac85"/></linearGradient></defs>' +
    r(0, 0, 320, 92, "url(#dusk)");
  for (let i = 0; i < 118; i++)
    vista += r(
      random(320),
      random(61),
      1,
      1,
      i % 3 ? "#e4cdea" : pale,
      i % 3 ? "" : "glimmer",
    );
  vista += '<g id="moon">';
  for (let j = 0; j < 20; j++) {
    const w = Math.round(Math.sqrt(100 - (j - 9.5) ** 2));
    vista += r(255 - w, 12 + j, w * 2, 1, pale);
  }
  vista += "</g>";
  for (let i = 0; i < 14; i++) {
    const x = random(300),
      y = 22 + random(29);
    vista += r(x, y, 17, 1, "#ffb0ac66") + r(x + 6, y - 2, 7, 2, "#ffb0ac66");
  }
  for (let t = 0; t < 3; t++)
    for (let x = 0; x < 320; x += 2) {
      const y = Math.round(
        50 + t * 10 + 6 * Math.sin(x / 17 + t) + 5 * Math.cos(x / 10 + 2 * t),
      );
      vista += r(x, y, 2, 92 - y, ["#775079", "#543c6d", "#32325c"][t]);
    }
  for (let x = 0; x < 320; x += 12) {
    const y = 70 + random(13);
    vista += r(x, y, 11, 92 - y, "#272743") + r(x + 2, y - 2, 6, 2, "#272743");
    for (let j = 0; j < 6; j++)
      if (random(2))
        vista += r(
          x + 1 + (j % 3) * 3,
          y + 2 + 4 * Math.floor(j / 3),
          2,
          2,
          gold,
        );
  }
  for (let i = 0; i < 4; i++)
    vista +=
      r(63 + i * 65, 0, 3, 92, "#412738") + r(66 + i * 65, 0, 1, 92, "#ba7455");
  let wall = "";
  for (let a of [0, 276]) {
    wall += a === 0 ? '<g id="wallLeft">' : '<g id="wallRight">';
    wall += r(a, 0, 44, 92, ink) + r(a + 2, 0, 40, 89, "#75404a");
    for (let j = 0; j < 9; j++)
      wall +=
        r(a + 2, j * 10, 40, 8, "#945047") + r(a + 2, j * 10, 40, 1, "#aa6151");
    wall +=
      r(a + 2, 40, 39, 4, ink) +
      r(a + 2, 40, 39, 2, "#e2965c") +
      r(a + 2, 77, 39, 5, ink) +
      r(a + 2, 77, 39, 2, "#e2965c");
    wall += "</g>";
  }
  wall += '<g id="lights">';
  for (let x = 0; x < 320; x++) {
    const y = Math.round(3 + 8 * Math.abs(Math.sin((x * Math.PI) / 80)));
    wall += r(x, y, 1, 1, ink);
    if (x % 16 === 8) {
      const c = [gold, "#ffa17b", mint, "#ffc275"][((x - 8) / 16) % 4];
      wall +=
        r(x - 1, y, 3, 3, ink) +
        r(x - 4, y + 2, 9, 6, c + "26", "bulbHalo") +
        r(x - 2, y + 2, 5, 4, c, "bulbGlass") +
        r(x - 1, y + 3, 3, 2, pale, "glimmer");
    }
  }
  studio.insertAdjacentHTML(
    "afterbegin",
    svg("320 92", vista, "nightView") + svg("320 92", wall + "</g>", "timber"),
  );
  // Don't let a browser selection turn a table gesture into a native text drag.
  const textFields = 'input,textarea,select,[contenteditable]:not([contenteditable="false"]),pre,code';
  document.addEventListener("pointerdown", e => {
    if (e.button !== 0 || e.target.closest(textFields)) return;
    const selection = window.getSelection();
    if (selection && !selection.isCollapsed) selection.removeAllRanges();
  }, true);
  document.addEventListener("dragstart", e => {
    if (!e.target.closest(textFields)) e.preventDefault();
  }, true);
  const bulbs = studio.querySelector("#lights");
  const lightKey = "bipovo.garland.v1";
  const switcher = document.createElement("button");
  switcher.type = "button";
  switcher.className = "garlandSwitch";
  switcher.setAttribute("aria-label", "Гирлянда");
  function light(on) {
    switcher.setAttribute("aria-pressed", String(on));
    bulbs.classList.toggle("unlit", !on);
  }
  light(true);
  try { light(localStorage.getItem(lightKey) !== "off"); } catch {}
  switcher.onclick = () => {
    const on = bulbs.classList.contains("unlit");
    light(on);
    try { localStorage.setItem(lightKey, on ? "on" : "off"); } catch {}
  };
  studio.append(switcher);
  glyphs.Щ = [21, 21, 21, 21, 21, 31, 1];
  glyphs.Х = [17, 17, 10, 4, 10, 17, 17];

  const header = main.querySelector("header");
  header.insertAdjacentHTML(
    "beforeend",
    '<div class="signboard"><button id="prevHouse" aria-label="Предыдущий дом">◀</button><button id="houseSign" aria-label="Изменить вывеску"></button><button id="houseName"></button><button id="nextHouse" aria-label="Следующий дом">▶</button></div>',
  );
  $("village").innerHTML =
    svg(
      "16 16",
      '<path fill="#ffe1a3" d="M1 4h2V3h3v1h4V3h3V2h2v11h-3v1H9v-1H6v-1H4v1H1z"/><path fill="#a56347" d="M5 4h1v8H5zM10 4h1v9h-1z"/><path fill="#538b72" d="M2 6h2v3H2zM12 8h2v3h-2z"/>',
    ) + "Карта";
  function hint(button, index, prefix) {
    const people=team.filter(p=>p.room===index && !p.offline && p!==me).map(p=>p.name);
    const label=prefix+rooms[index]+" · "+(people.join(", ")||"Пусто");
    button.dataset.roomHint=index;
    button.dataset.hint=label;
    button.setAttribute("aria-label",label);
  }
  window.houseHint=hint;
  const sync = () => {
    main.dataset.room = me.room % 3;
    const single = rooms.length < 2;
    header.querySelector(".signboard").hidden = single;
    if (single) {
      for (const id of ["prevHouse","nextHouse"]) {
        const button = $(id);
        button.disabled = true;
        delete button.dataset.hint;
        delete button.dataset.roomHint;
        button.removeAttribute("aria-label");
      }
      return;
    }
    const title = rooms[me.room];
    $("houseName").innerHTML = heading(title);
    $("houseSign").innerHTML=window.houseGlyph?.(me.room)||"";
    $("houseName").title = "Сменить дом · " + title;
    const n = rooms.length;
    hint($("prevHouse"),(me.room+n-1)%n,"← ");
    hint($("nextHouse"),(me.room+1)%n,"→ ");
    for(const id of ["prevHouse","nextHouse"]) $(id).disabled=n<2;
  };
  window.syncHouseSign=sync;
  $("houseSign").onclick=()=>run("roomEdit:"+me.room);
  new MutationObserver(sync).observe($("rooms"), { childList: true });
  sync();
  $("prevHouse").onclick = () =>
    run("room:" + ((me.room + rooms.length - 1) % rooms.length));
  $("nextHouse").onclick = () => run("room:" + ((me.room + 1) % rooms.length));
  $("houseName").onclick = () => $("village").click();
  const shelf = document.createElement("div");
  shelf.className = "lowShelf";
  main.append(shelf);
  shelf.append(document.querySelector(".timeGroup"), radio);
  $("breakNow").innerHTML =
    svg(
      "20 20",
      '<path fill="#ffefcd" d="M2 8h16v6h-5v2H4v-2H2zM1 17h15v1H1z"/><path fill="#663a46" d="M14 10h2v2h-2zM3 9h9v2H3z"/><path class="steam" fill="#ffd586" d="M4 3h2v4H4zM8 1h2v5H8zM11 4h2v3h-2z"/>',
    ) + "<span>Перерыв</span>";
  const cat = [
    "    #      #                  ",
    "   #o#    #o#                 ",
    "   #po####op#                 ",
    "   #oooboboo#   #######       ",
    "  #oooooooooo###ooooboo##     ",
    "  #oooooooooo#ooooboobooo#    ",
    "  #owwoooowwo#oooobooooooo#   ",
    "  #w##wwww##w#oooooooooooo#   ",
    "  #wwwwppwwww#oooooooooooo#   ",
    "   #wwwwwwww#oooooooooooob#   ",
    "  ##ooooooo##ooooooooooobb#   ",
    " #www###www##oooooooooooo#    ",
    "  ########################    ",
  ];
  let kitty = "";
  cat.forEach((line, y) =>
    [...line].forEach((ch, x) => {
      if (ch !== " ")
        kitty += r(
          x,
          y,
          1,
          1,
          { "#": ink, o: "#ffa45c", w: "#ffebbf", p: "#f27777", b: "#d56845" }[
            ch
          ],
        );
    }),
  );
  kitty +=
    '<g class="tail">' +
    r(18, 9, 11, 4, ink) +
    r(27, 6, 3, 6, ink) +
    r(19, 10, 9, 2, "#ffb15e") +
    r(28, 7, 1, 4, "#ffb15e") +
    r(22, 10, 2, 2, wood) +
    "</g>";
  shelf.insertAdjacentHTML(
    "beforeend",
    '<button id="kitty" aria-label="Погладить кота"><span>z z Z</span>' +
      svg("30 13", kitty) +
      "</button>",
  );
  let hush;
  $("kitty").onclick = () => {
    $("kitty").classList.add("purr");
    $("kitty").querySelector("span").textContent = ["Мур-р-р", "Мяу!", "Пррр…"][
      random(3)
    ];
    clearTimeout(hush);
    hush = setTimeout(() => {
      $("kitty").classList.remove("purr");
      $("kitty").querySelector("span").textContent = "z z Z";
    }, 2200);
  };
})();
