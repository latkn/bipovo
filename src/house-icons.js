// Use existing grapheme IDs on the wire, so older clients can read the choices.
(() => {
  const motifs = [
    [
      "🏡",
      "Домик",
      "....r..r.../...ror.r.../..rooor..../.rooooor.../rrrrrrrrr../.wyywbbw.../.wyywbbw.../.wwwwbbwg../.gggggggg..",
    ],
    [
      "☕",
      "Кофейня",
      "...w.w...../..w.w....../...w.w...../.wwwwwww.../.wddddwwww./.wwwwwww.w./.wwwwwwwww./..aaaaa..../.aaaaaaaa..",
    ],
    [
      "🍕",
      "Пицца",
      "..ooooooo../.oyyyyyyyo./..yrryyyy../..yrryrry../...yyyrr.../...yryyy..../....yyy..../....yy...../.....y.....",
    ],
    [
      "🌱",
      "Росток",
      ".........../.gggg....../..gggg.ggg./...gggggg../.....ggg.../.....g...../...ooooo.../...ororo.../....rrr....",
    ],
    [
      "🎧",
      "Наушники",
      "...ppppp.../..pp...pp../.pp.....pp./.p.......p./.p.......p./.pbp...pbp./.pbp...pbp./.pbp...pbp./..pp...pp..",
    ],
    [
      "🎵",
      "Музыка",
      "......pppp./...ppppppp./...pp...pp./...pp...pp./...pp...pp./...pp.pppp./.pppp.pppp./.pppp..pp../..pp.......",
    ],
    [
      "🚀",
      "Запуск",
      ".......www./.....wwwww./....wwbbww./...rwwbbw../..rrwwww.../...wwwrr.../..yy.rr..../.oy......../.o.........",
    ],
    [
      "💻",
      "Разработка",
      ".bbbbbbbbb./.bdddddddb./.bdddwwddb./.bddwddwdb./.bdddddddb./.bdaaaaddb./.bbbbbbbbb./wwwwwwwwwww/.aaaaaaaaa.",
    ],
    [
      "🎨",
      "Мастерская",
      "....oooo.../..oyyyryo../.oybyyyryo./.oyyyyyyyo./.oygyywwyo./.oyyypwwyo./..oyyyooo../...oyyo..../....oo.....",
    ],
    [
      "📚",
      "Библиотека",
      "...bbbbbbb./..bwwwwwwb./..bbbbbbbb./.rrrrrrrr../.rwwwwwwr../.rrrrrrrr../..gggggggg./..gwwwwwwg./..gggggggg.",
    ],
    [
      "🎮",
      "Игровая",
      ".........../..pp...pp../.ppppppppp./.ppdpppypp./.pdddppprp./.ppdpppppp./.ppp...ppp./.pp.....pp./...........",
    ],
    [
      "📷",
      "Фотостудия",
      "...aaaa..../..aaaaaa.r./.wwwwwwwww./.dddwwwddd./.ddwbbbwdd./.ddwbdbwdd./.ddwbbbwdd./.dddwwwddd./.aaaaaaaaa.",
    ],
    [
      "🐱",
      "Кот",
      "..o.....o../..oo...oo../..ooooooo../.ooooooooo./.oodooodoo./.oodowodoo./.oowwrwwoo./..owwwwwo../...ooooo...",
    ],
    [
      "🍄",
      "Грибная поляна",
      "....rrr..../..rrrwrrr../.rwwrwwrrr./.rwwrrrwwr./rrrrrrrrrrr/...wwwww.../...wdwdw.../...wwwww.../....aaa....",
    ],
    [
      "🌲",
      "Лес",
      ".....g...../....ggg..../...ggggg.../....ggg..../..ggggggg../...ggggg.../.ggggggggg./....ooo..../....ooo....",
    ],
    [
      "🌙",
      "Ночная смена",
      "....yyy..../..yyyy...y./..yyy...yyy/.yyyy....y./.yyyy....../.yyyyy...../..yyyyyy.y./...yyyyyy../.....yy....",
    ],
    [
      "⭐",
      "Звёздочка",
      ".....y...../....yyy..../....yyy..../yyyyyyyyyyy/.yyyyyyyyy./..yyyyyyy../...yyyyy.../..yyy.yyy../..yy...yy..",
    ],
    [
      "💎",
      "Кристалл",
      "..bbbbbbb../.bwwbbbaab./bwwbbbbaaab/bbbbbbbbbbb/.aabbbbbaa./..aabbbaa../...aabaa.../....aaa..../.....a.....",
    ],
    [
      "💬",
      "Болталка",
      "..wwwwwww../.wwwwwwwww./.wwwwwwwww./.wdwdwdwww./.wwwwwwwww./..wwwwwww../...ww....../..ww......./..w........",
    ],
    [
      "💡",
      "Идеи",
      "....yyy..../...yyyyy.../..yywwyyy../..yywyyyy../..yyyyyyy../...yyyyy.../....yyy..../....aaa..../.....a.....",
    ],
    [
      "📦",
      "Склад",
      "...ooooo.../..ooyyyoo../.oooyyyooo./.rrrrrrrrr./.oooyyyooo./.oooyyyooo./.ooooooooo./.owwoooooo./.rrrrrrrrr.",
    ],
    [
      "🔬",
      "Лаборатория",
      "....aa...../...awwa..../..awwa...../.aaaa..bb../...d....b../.......bb../.wwww.bb.../...bbbbb.../.bbbbbbbbb.",
    ],
    [
      "✉️",
      "Почта",
      ".........../.wwwwwwwww./.arwwwwwra./.awrw w w rwa./.awwwrwwwa./.awwwwwwwa./.awwwwwwwa./.aaaaaaaaa./...........",
    ],
    [
      "🎯",
      "Цели",
      "...rrrrr.../..rwwwwwr../.rwrrrrrwr./.rwrwwwrwr./.rwrwrwrwr./.rwrwwwrwr./.rwrrrrrwr./..rwwwwwr../...rrrrr...",
    ],
  ];
  const teams = [
    ["⌨️","Разработка","......g..../..bb..g.ww./.bb...g..ww/bb...g....w/bb...g....w/.bb.g....ww/..bbg...ww./....g....../..........."],
    ["📣","Маркетинг","........r../......rrr.y/....rrrrr../.wwwrrrrr.y/.wwwrrrrr../....rrrrr.y/..aa..rrr../..bb....r../...bb......"],
    ["🎙️","Поддержка","...bbbbb.../..bb...bb../.bb.....bb./.b.......b./obb.....bbo/obb.....bbo/obb.....bbo/.........b./.....yyybb."],
    ["🏷️","Бренд",".....y...../....yyy..../....yyy..../yyyyyyyyyyy/.yyyyyyyyy./...ooooo.../...yy.yy.../..yy...yy../..y.....y.."],
    ["🖌️","Дизайн","........pp./.......ppy./......ppy../.....ppy.../....wwy..../..rrww...../.rrrr....../.rrr......./rrr........"],
    ["📈","Аналитика",".........gg/.........gg/......bb.gg/......bb.gg/...pp.bb.gg/...pp.bb.gg/yy.pp.bb.gg/yy.pp.bb.gg/wwwwwwwwwww"],
    ["🐞","Тесты","...w...w.../....ddd..../.w.wwwww.w./..rrrdrrr../..rdddrdr../wwrrrdrrrww/..rdrdddr../.wrrrdrrrw./...rrdrr..."],
    ["☁️","DevOps","....bbb..../...bwwwb.../..bwwwwwb../.bwwwwwwwb./bwwwwgwwwwb/bwwwgggwwwb/.bbgggggbb./.....g...../.....g....."],
    ["🛡️","Защита",".....y...../..yyyyyyy../yybbbyaaayy/ybbbbyaaaay/ybbbbyaaaay/.ybbby aaay./..ybbwaay../...ybaay.../....yyy...."],
    ["🧭","Продукт","...yyyyy.../..ywwwwwy../.ywwwwwrry./.ywwwrrrwy./.ywwbdrwwy./.ywbbbwwwy./.ybbwwwwwy./..ywwwwwy../...yyyyy..."],
    ["👥","HR","...bbb..pp./..bbbbbpppp/..bbbbbpppp/...bbb..pp./.........../..bbbbb.ppp/.bbbbbbb.pp/bbbbbbbbb.p/bbbbbbbbb.p"],
    ["💰","Продажи","...ooooo.../..oyyyyyo../.oyyowyyyo./.oyowwyyyo./.oyyywyyyo./.oyyywyyyo./.oyywwwyyo./..oyyyyyo../...ooooo..."],
  ];
  teams.forEach((sign, i) => motifs.splice(i * 3 + 1, 0, sign));
  const palette = {
    w: "#fff3d4",
    d: "#33203d",
    y: "#ffdc63",
    o: "#f29a4e",
    r: "#ef5964",
    g: "#54cf91",
    b: "#77d6fc",
    a: "#7198c7",
    p: "#b797fc",
  };
  const icons = new Map();
  for (const [id, title, pattern] of motifs) {
    const paths = {};
    const pixels = pattern.replaceAll(" ", "").split("/");
    pixels.forEach((row, y) =>
      [...row].forEach((c, x) => {
        if (!palette[c]) return;
        (paths[c] ??= []).push("M" + (x + 1) + " " + (y + 2) + "h1v1h-1Z");
      }),
    );
    const outline = Object.values(paths).flat().join("");
    const svg =
      '<svg aria-hidden="true" class="houseGlyph" viewBox="0 0 13 13" shape-rendering="crispEdges"><path fill="#33203d" stroke="#33203d" stroke-width="1.5" d="' +
      outline +
      '"/>' +
      Object.entries(paths)
        .map(
          ([k, p]) =>
            '<path fill="' + palette[k] + '" d="' + p.join("") + '"/>',
        )
        .join("") +
      "</svg>";
    icons.set(id.replaceAll("\uFE0F", ""), { title, svg });
  }
  // Three colours plus transparent. 42 pixels fit the existing 16-character field.
  const alphabet="ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
  const paints=["#392844","#ffdc82","#71edca","#ff8392"];
  const valid=id=>/^p:[A-Za-z0-9_-]{14}$/.test(id);
  window.customHouseIcon=valid;
  function unpack(id) {
    return valid(id)?[...id.slice(2)].flatMap(ch=>{
      const v=alphabet.indexOf(ch);
      return [v>>4,(v>>2)&3,v&3];
    }):Array(42).fill(0);
  }
  function logo(id){
    const paths=unpack(id).map((v,i)=>v?'<rect x="'+(1+i%7)+'" y="'+(1+Math.floor(i/7))+'" width="1" height="1" fill="'+paints[v]+'"/>':"").join("");
    return {svg:'<svg class="houseGlyph" aria-hidden="true" viewBox="0 0 9 8" shape-rendering="crispEdges"><rect width="9" height="8" fill="#392844"/>'+paths+'</svg>'};
  }
  const lookup = (id) => valid(id) ? logo(id) : icons.get((id || "").replaceAll("\uFE0F", ""));
  const defaults = [
    /кух|коф|чай/i,
    /продукт|проект/i,
    /музык|радио/i,
    /дизайн|арт/i,
    /игр/i,
    /код|разраб/i,
  ];
  function chosen(index) {
    const key = symbols[index];
    const fallback =
      ["☕", "🚀", "🎵", "🎨", "🎮", "💻"][
        defaults.findIndex((re) => re.test(rooms[index]))
      ] || "🏡";
    return lookup(key)?key:fallback;
  }
  window.houseGlyph = index => lookup(chosen(index)).svg;
  window.syncHouseSign?.();
  if (!$("town")?.hidden) window.bipMap?.select?.(me.room);
  library.splice(0, library.length, ...motifs.map(([id]) => id));
  const openEditor = roomEditor;
  roomEditor = (index) => {
    openEditor(index);
    const input = $("roomIcon"),
      grid = document.querySelector("#create .library");
    if (!input || !grid) return;
    input.type = "hidden";
    const preview = document.createElement("span");
    preview.className = "housePreview";
    input.after(preview);
    grid.previousElementSibling.remove();
    grid.classList.add("houseGallery");
    const buttons = [...grid.querySelectorAll("button")];
    buttons.forEach((el, i) => {
      const item = lookup(library[i]);
      el.removeAttribute("title");
      el.setAttribute("aria-label", item.title);
      el.innerHTML = item.svg;
    });
    input.oninput = () => {
      const item = lookup(input.value);
      preview.innerHTML = (item || lookup("🏡")).svg;
      buttons.forEach((el, i) => {
        const checked = item === lookup(library[i]);
        el.classList.toggle("selected", checked);
        el.setAttribute("aria-pressed", String(checked));
      });
    };
    document.querySelector('#create [data-act="noSymbol"]')?.remove();
    if (!lookup(input.value)) input.value = chosen(index);
    input.oninput();
  };
  const openManage = manage;
  manage = () => {
    openManage();
    document.querySelectorAll(".roomList .grow").forEach((el, i) => {
      el.textContent = rooms[i];
      el.insertAdjacentHTML("afterbegin", window.houseGlyph(i));
      el.classList.add("houseLabel");
    });
  };
})();
