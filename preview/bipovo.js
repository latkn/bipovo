(() => {
  const ink = "#171831",
    gold = "#ffd485",
    mint = "#7de3c0";
  let seed = 48;
  const rnd = (n) =>
    Math.floor(((seed = (seed * 16807) % 2147483647) / 2147483647) * n);
  const r = (x, y, w, h, c, extra = "") =>
    '<rect x="' +
    x +
    '" y="' +
    y +
    '" width="' +
    w +
    '" height="' +
    h +
    '" fill="' +
    c +
    '" ' +
    extra +
    "/>";
  const g = (x, y, s, k = 1) =>
    '<g transform="translate(' +
    x +
    " " +
    y +
    ") scale(" +
    k +
    ')">' +
    s +
    "</g>";
  const svg = (body, cl, v, attr = "") =>
    '<svg aria-hidden="true" class="' +
    cl +
    '" viewBox="0 0 ' +
    v +
    '" shape-rendering="crispEdges" ' +
    attr +
    ">" +
    body +
    "</svg>";
  let stars = "";
  for (let i = 0; i < 165; i++) {
    let x = rnd(450),
      y = rnd(220);
    stars += r(
      x,
      y,
      1,
      1,
      ["#7772ae", "#ffdfab", "#b4c3fa"][i % 3],
      'class="star" style="animation-delay:-' + rnd(30) / 10 + 's"',
    );
    if (i % 14 === 0)
      stars += r(x - 1, y, 3, 1, gold) + r(x, y - 1, 1, 3, gold);
  }
  stars += g(
    369,
    32,
    r(3, 0, 9, 15, "#ffecb1") +
      r(0, 3, 15, 9, "#ffecb1") +
      r(1, 1, 13, 13, "#ffecb1") +
      r(6, -1, 10, 11, "#232046") +
      r(4, 1, 9, 7, "#232046"),
  );

  const season = Math.floor(((new Date().getMonth() + 1) % 12) / 3);
  const winter = season === 0;
  const needles = [
    ["#7192bb", "#accdec", "#f1fbff"],
    ["#286760", "#57a575", "#aad981"],
    ["#23505c", "#30676a", "#39847b"],
    ["#944359", "#ce6246", "#ffb456"],
  ][season];
  let land = "";
  for (let layer = 0; layer < 3; layer++) {
    const color = ["#474674", "#30365e", "#1a2446"][layer];
    for (let x = -100; x < 510; x += 3) {
      const y = Math.round(
        68 +
          layer * 11 +
          6 * Math.sin(x / 22 + layer) +
          4 * Math.cos(x / 13) +
          rnd(3),
      );
      land += r(x, y, 3, 110 - y, color);
    }
  }
  function pine(x, y, k) {
    let s = r(-1, -10, 3, 10, "#38243c");
    for (let i = 0; i < 3; i++)
      for (let j = 0; j < 5; j++) {
        const w = j + 3 - i;
        s +=
          r(-w, -15 - i * 5 + j * 2, w * 2 + 1, 2, ink) +
          r(1 - w, -15 - i * 5 + j * 2, w, 2, needles[i]);
      }
    land += g(x, y, s, k);
  }
  for (let i = 0; i < 55; i++)
    pine(rnd(425) - 12, 100 + rnd(8), [1, 1, 1.5, 2][rnd(4)]);
  for (let y = 0; y < 40; y += 2) {
    const edge = 5 + Math.round((y * y) / 20);
    land += r(
      edge,
      104 + y,
      400 - edge * 2,
      2,
      y < 16
        ? ["#c2d5fa", "#559775", "#30605e", "#a76148"][season]
        : y < 21
          ? "#204051"
          : y < 24
            ? "#141c38"
            : "#20203e",
    );
  }
  for (let i = 0; i < 220; i++) {
    let x = 12 + rnd(375),
      y = 105 + rnd(13);
    land += r(
      x,
      y,
      rnd(4) + 1,
      1,
      [
        ["#fffaff", "#97b4e3", "#aec8ed"],
        ["#ffafcc", "#bddd79", "#fcf6bf"],
        ["#418875", "#224552", "#3d716d"],
        ["#faad5c", "#d87743", "#ffdd78"],
      ][season][i % 3],
    );
  }
  land += r(33, 112, 334, 6, "#a96769") + r(33, 112, 334, 2, "#d49578");
  for (let i = 0; i < 70; i++)
    land += r(35 + rnd(325), 113 + rnd(4), 3, 1, "#e2a982");
  for (let i = 0; i < 46; i++)
    land += r(
      60 + rnd(280),
      129 + rnd(14),
      rnd(13) + 2,
      1,
      ["#373661", "#464679", "#26305b"][i % 3],
    );
  for (let x of [126, 274]) {
    land +=
      r(x - 1, 87, 3, 27, ink) +
      r(x - 3, 85, 7, 9, ink) +
      r(x - 2, 86, 5, 6, gold) +
      r(x - 1, 87, 3, 4, "#fffada") +
      r(x - 2, 112, 5, 2, ink);
  }
  function building(x, i) {
    const roof = ["#df7655", "#5ba8a5", "#aa77ba"][i],
      bright = ["#ffaf67", "#8bddc4", "#e0a1e5"][i];
    let s =
      r(-42, 105, 84, 4, "#203748") +
      r(-36, 70, 72, 37, ink) +
      r(-34, 73, 68, 31, "#633f52");
    for (let j = 0; j < 7; j++) s += r(-33, 77 + j * 4, 66, 3, "#905461");
    s +=
      r(19, 46, 9, 24, ink) +
      r(21, 46, 5, 16, "#bd6e58") +
      r(17, 45, 13, 4, ink) +
      r(18, 45, 11, 2, "#de9270");
    for (let j = 0; j < 3; j++)
      s += r(
        21 + j * 3,
        40 - j * 4,
        4 + j * 2,
        3,
        "#a9a4c4",
        'class="puff" style="animation-delay:-' + j + 's"',
      );
    if (i === 1) {
      s +=
        r(-2, 39, 4, 21, ink) +
        r(-7, 43, 14, 2, ink) +
        r(-2, 38, 4, 4, "#ff8072", 'class="fire"');
    }
    for (let j = 0; j < 11; j++) {
      const w = i === 1 ? 32 + Math.floor(j / 3) * 3 : 10 + j * 3;
      s +=
        r(-w - 2, 52 + j * 2, 2 * w + 4, 5, ink) +
        r(-w, 52 + j * 2, w * 2, 2, j % 3 ? roof : bright);
      if (j > 2) s += r(-w + 4 + rnd(w), 52 + j * 2, 4, 1, bright);
    }
    s += r(-42, 74, 84, 3, ink) + r(-40, 74, 80, 1, bright);
    for (let a of [-30, 12]) {
      s +=
        r(a, 81, 18, 18, ink) +
        r(a + 2, 83, 14, 13, "#ffad63", 'class="windowPane"') +
        r(a + 2, 84, 14, 8, "#ffe49e", 'class="windowReflection"') +
        r(a + 8, 82, 2, 16, "#8e4d4a") +
        r(a, 88, 17, 1, "#8e4d4a") +
        r(a - 1, 98, 20, 2, bright);
    }
    s +=
      r(-9, 80, 18, 27, ink) +
      r(-7, 82, 14, 23, "#443149") +
      r(-5, 84, 10, 9, gold, 'class="windowPane"') +
      r(3, 96, 2, 2, gold) +
      r(-11, 105, 22, 3, "#ce8664") +
      r(-12, 108, 24, 4, "#e9ad78");
    s += r(-12, 56, 24, 16, ink) + r(-10, 58, 20, 12, "#31304b");
    s += '<g data-roof="'+i+'"></g>';
    for (let j = 0; j < 8; j++)
      s += r(
        -35 + j * 10,
        77,
        2,
        2,
        j % 2 ? mint : gold,
        'class="fire" style="animation-delay:-' + j / 4 + 's"',
      );

    if (winter) {
      s += r(17, 44, 13, 2, "#f8fcff") + r(-40, 73, 80, 2, "#d1eaff");
      for (let j = 0; j < 4; j++) {
        const w = i === 1 ? 32 + Math.floor(j / 3) * 3 : 10 + j * 3;
        s += r(-w, 51 + 2 * j, 2 * w, 2, j === 3 ? "#a5c4ed" : "#f4fcff");
      }
      for (let j = -38; j < 40; j += 9)
        s += r(j, 75, 2, 1 + ((j + 38) % 4), "#e2f5ff");
    }
    land += g(x, 0, s).replace("<g ", '<g data-cabin-slot="'+i+'" ');
  }
  [64, 200, 336].forEach(building);
  for (const x of [20, 105, 158, 242, 300, 382]) pine(x, 112, 1);
  for (let x of [46, 82, 181, 222, 316, 357]) {
    land +=
      r(x - 4, 106, 9, 7, ink) +
      r(x - 3, 107, 7, 4, "#344861") +
      r(x - 2, 108, 1, 2, mint) +
      r(x + 1, 108, 1, 2, mint) +
      r(x - 2, 113, 5, 1, ink);
  }

  for (let i = 0; i < (winter ? 110 : 32); i++) {
    const x = rnd(400),
      y = winter ? rnd(112) : 70 + rnd(41);
    land += r(
      x,
      y,
      i % 5 ? 1 : 2,
      1,
      ["#f2fcff", "#ffb6df", "#fff88c", "#ffac55"][season],
      'class="seasonDot" style="animation-delay:-' + (i % 13) + 's"',
    );
  }
  const town = document.createElement("div");
  town.id = "town";
  const logo = $("village").querySelector("img").outerHTML;
  $("village").querySelector("span").innerHTML = heading("Бипово");
  town.innerHTML =
    svg(stars, "sky", "450 280", 'preserveAspectRatio="xMidYMid slice"') +
    "<section><h1>" +
    logo +
    heading("Бипово") +
    '</h1><p id="who"></p><div class="bipLandscape">' +
    svg(land, "land", "400 150") +
    [16, 50, 84]
      .map(
        (x, i) =>
          '<button class="door" style="left:' +
          x +
          '%" data-house="' +
          i +
          '"><span></span></button>',
      )
      .join("") +
    '</div><div class="townActions"><button id="enterTown"></button><button id="alone">Побыть одному</button></div></section>';
  document.body.append(town);
  function paintRoof(slot,index){
    const mount=town.querySelector('[data-roof="'+slot+'"]');
    if(!mount||!window.houseGlyph)return;
    mount.replaceChildren();
    if(index>=rooms.length)return;
    mount.innerHTML=window.houseGlyph(index);
    const icon=mount.firstElementChild;
    for(const [name,value] of Object.entries({x:-10,y:58,width:20,height:12}))
      icon.setAttribute(name,String(value));
    icon.setAttribute("preserveAspectRatio","none");
  }
  const occupants = i => team.filter(p=>!p.offline && p.room===i && (town.hidden || p!==me));
  function showPopulation(i){
    const names=occupants(i).map(p=>p===me?"Я":p.name);
    const total=team.filter(p=>!p.offline && rooms[p.room]!=null).length;
    const inside=names.length
      ? names.slice(0,4).join(", ")+(names.length>4?" и ещё "+(names.length-4):"")
      : "Пока никого. Будешь первым?";
    $("who").textContent="В деревне · "+total+"   /   "+inside;
  }
  function arrangeHouse(door,j,count,occupancy){
    const x=([[],[50],[27,73],[16,50,84]][Math.min(3,count)]||[])[j];
    const house=town.querySelector('[data-cabin-slot="'+j+'"]');
    house.classList.toggle("vacant", !occupancy);
    door.hidden=door.disabled=x==null;
    house.style.display=door.style.display=x==null?"none":"";
    if(x!=null){
      door.style.left=x+"%";
      house.setAttribute("transform","translate("+4*x+" 0)");
    }
  }
  let selected = 0;
  const doors = [...town.querySelectorAll(".door")];
  function select(i) {
    selected = i;
    doors.forEach((b, j) => {
      b.classList.toggle("selected", j === i);
      const count = occupants(j).length;
      arrangeHouse(b,j,rooms.length,count);
      b.classList.toggle("vacant", !count);
      b.querySelector("span").textContent =
        rooms[j] + " · " + count;
      paintRoof(j,j);
    });
    showPopulation(i);
    $("enterTown").textContent = "Зайти в «" + rooms[i] + "»  →";
  }
  const members = team.slice(1);
  function enter(solo) {
    if (solo) team.splice(1);
    town.hidden = true;
    document.querySelector("main").inert = false;
    if (selected !== me.room) run("room:" + selected);
    draw();
    window.scrollTo(0, 0);
  }
  function home() {
    stop();
    team.splice(1, team.length - 1, ...members);
    document.querySelector("main").inert = true;
    town.hidden = false;
    select(Math.min(me.room, 2));
  }
  doors.forEach((b, i) => {
    b.onmouseenter = () => select(i);
    b.onfocus = () => select(i);
    b.onclick = () => {
      select(i);
      enter(false);
    };
  });
  $("enterTown").onclick = () => enter(false);
  $("alone").onclick = () => {
    select(0);
    enter(true);
  };
  $("village").onclick = home;
  document.addEventListener("keydown", (e) => {
    if (town.hidden || town.inert) return;
    if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
      e.preventDefault();
      select((selected + (e.key === "ArrowRight" ? 1 : 2)) % 3);
    }
    if (e.key === "Enter" && e.target === document.body) enter(false);
  });
  home();
  window.bipMap = { members, home, select, enter, logo };
})();
