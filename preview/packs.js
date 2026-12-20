const packNames = new Map([
  ["cute", "Моти"],
  ["retro", "Ностальгия"],
  ["pop", "Пиксель-поп"],
]);
const imports = new Map();
const items =
  "наушники|пицца|кисть|ракета|облако мыслей|росток|кофе|ноутбук|телефон|тающее мороженое|огонь|лампочка|разряженная батарейка|кот|машущая ладонь|волшебная палочка|ромашка|воздушные шары|молния|боксёрская перчатка|дождевое облако|будильник|вулкан|вопросительный знак|солнечные очки|улитка|сердце|праздничный колпак|туман|подушка|шахматный конь|палитра|ноты|книги|геймпад|лупа|мозг|колба|метла|пазл|осьминог|сова|бургер|чай|сигарета|кед|туалетная бумага|градусник|пальма|диван|машина|пиво|кровать|пляжный зонт|растение в горшке|облачко чата|спасательный круг|хлопушка|ухо|луна|радио|пчела|рукопожатие|спутник|конверт|подарок|микрофон|замок|блокнот|кассета|пластинка|компьютер".split(
    "|",
  );
function sheetBadge(sheet, i) {
  const { url, cols, rows } = sheet;
  i = sheet.order[i];
  return (
    '<i class="pixel imported" aria-hidden="true" style="background-image:url(' +
    url +
    ");background-size:" +
    cols * 100 +
    "% " +
    rows * 100 +
    "%;background-position:" +
    (100 * (i % cols)) / (cols - 1) +
    "% " +
    (100 * Math.floor(i / cols)) / (rows - 1) +
    '%"></i>'
  );
}
function packEditor() {
  show(
    "Своя коллекция",
    `<div class="availability" id="routes"><button id="generate">Подготовить промпт</button><button id="upload">Загрузить PNG</button></div>
<p class="hint" id="guide"></p>

 <section id="createPanel"><textarea id="promptText" rows="7" aria-label="Промпт"></textarea>
 <div class="row fileTools"><button id="copyPrompt">${icon("duplicate")}<span aria-live="polite">Скопировать промпт</span></button><button id="getGrid">${icon("downloadGrid")}Скачать сетку</button></div>
 <div class="actions"><button id="ready" class="primary">У меня есть PNG →</button></div></section>
 <section id="uploadPanel" hidden><label class="field">Название<input id="packName" maxlength="32" placeholder="Мой набор"></label>
 <input id="sheetFile" aria-label="Выбрать PNG" type="file" accept="image/png">
 <p id="fileInfo" class="hint" role="status"></p><div id="sample"></div>
 <div class="actions"><button data-act="backEdit">Назад</button><button id="addSheet" class="primary" disabled>Добавить</button></div></section>`,
    "backEdit",
  );
  const file = $("sheetFile"),
    add = $("addSheet"),
    info = $("fileInfo"),
    name = $("packName"),
    sample = $("sample"),
    prompt = $("promptText");
  const categories = Object.keys(collection);
  const keys = [...badgeMap.keys()];
  const positions = categories.map((cat) =>
    collection[cat].map((line) =>
      keys.indexOf(line.split(" ")[0].replaceAll("\uFE0F", "")),
    ),
  );
  const labels = keys.map(
    (k) => [...presets].find(([e]) => e.replaceAll("\uFE0F", "") === k)[1],
  );
  const groups = keys.map((_, i) =>
    categories.filter((_, c) => positions[c].includes(i)).join(" / "),
  );
  let selected = -1,
    category = 0;
  function review() {
    const slots = positions[category].filter((i) => i < sheet.order.length);
    sample.innerHTML =
      '<div class="moodTabs">' +
      categories
        .map((cat, c) =>
          positions[c].some((i) => i < sheet.order.length)
            ? '<button data-group="' +
              c +
              '" class="' +
              (category === c ? "selected" : "") +
              '">' +
              cat +
              "</button>"
            : "",
        )
        .join("") +
      '</div><small class="hint" role="status">' +
      (selected < 0
        ? "Если порядок сбился, нажми на два значка, чтобы поменять их местами."
        : "Выбрано «" +
          esc(labels[selected]) +
          "». Выбери второй значок в любой вкладке.") +
      '</small><div class="reviewGrid">' +
      slots
        .map(
          (i) =>
            '<button data-slot="' +
            i +
            '" aria-pressed="' +
            (selected === i) +
            '" class="' +
            (selected === i ? "selected" : "") +
            '">' +
            sheetBadge(sheet, i) +
            esc(labels[i]) +
            "</button>",
        )
        .join("") +
      "</div>";
  }
  sample.onclick = (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    const grid = sample.querySelector(".reviewGrid"),
      scroll = grid.scrollTop;
    if (b.hasAttribute("data-group")) {
      category = +b.dataset.group;
      review();
      return;
    }
    const i = +b.dataset.slot;
    if (selected < 0) selected = i;
    else {
      const order = sheet.order;
      [order[i], order[selected]] = [order[selected], order[i]];
      selected = -1;
    }
    review();
    sample.querySelector(".reviewGrid").scrollTop = scroll;
    sample
      .querySelector('[data-slot="' + i + '"]')
      .focus({ preventScroll: true });
  };
  let sheet,
    revision = 0;
  function clear() {
    revision++;
    if (sheet) URL.revokeObjectURL(sheet.url);
    sheet = null;
    sample.innerHTML = "";
    add.disabled = true;
    info.textContent = "";
  }
  const cols = 9,
    rows = 8;
  function update() {
    prompt.value =
      "Нарисуй лист пиксельных значков для Бипово. Если приложены референсы, используй их палитру и стиль. Чёткий ступенчатый контур, крупные детали, единый масштаб. Прозрачный PNG " +
      cols * 128 +
      " × " +
      rows * 128 +
      " пикселей. Ровно " +
      cols +
      " столбцов и " +
      rows +
      " рядов. По одному предмету в центре ячейки, поля 12% с каждой стороны. Без линий сетки, текста и рамок. Категории в скобках нужны только для смысла. Не рисуй подписи и не группируй заново. Соблюдай порядок слева направо, сверху вниз.\n" +
      Array.from(
        { length: rows },
        (_, i) =>
          i +
          1 +
          ". " +
          items
            .slice(i * cols, (i + 1) * cols)
            .map((item, j) => item + " (" + groups[i * cols + j] + ")")
            .join(", "),
      ).join("\n");
    $("copyPrompt").querySelector("span").textContent = "Скопировать промпт";
  }
  function route(upload) {
    $("createPanel").hidden = upload;
    $("uploadPanel").hidden = !upload;
    $("generate").setAttribute("aria-pressed", !upload);
    $("upload").setAttribute("aria-pressed", upload);
    $("guide").textContent = upload
      ? "Загрузи PNG с 72 значками в сетке 9 × 8 без линий. Коллекция останется в этой вкладке до перезагрузки."
      : "Чтобы создать 72 значка, скопируй промпт в ChatGPT. Приложи сетку и любые картинки для примера стиля. Готовый PNG загрузи сюда.";
  }
  $("generate").onclick = () => route(false);
  $("upload").onclick = $("ready").onclick = () => route(true);
  route(false);
  update();
  $("copyPrompt").onclick = async (e) => {
    const b = e.currentTarget.querySelector("span");
    try {
      await navigator.clipboard.writeText(prompt.value);
      b.textContent = "Скопировано";
    } catch {
      prompt.select();
      b.textContent = "Нажми Ctrl + C";
    }
  };
  prompt.oninput = () => {
    $("copyPrompt").querySelector("span").textContent = "Скопировать промпт";
  };
  $("getGrid").onclick = () => {
    const c = document.createElement("canvas");
    c.width = 128 * cols;
    c.height = 128 * rows;
    const ctx = c.getContext("2d");
    ctx.strokeStyle = "#708090";
    for (let i = 0; i < cols * rows; i++)
      ctx.strokeRect(
        (i % cols) * 128 + 0.5,
        Math.floor(i / cols) * 128 + 0.5,
        127,
        127,
      );
    const a = document.createElement("a");
    a.href = c.toDataURL();
    a.download = "Bipovo-" + cols + "x" + rows + ".png";
    a.click();
  };
  file.onchange = async () => {
    clear();
    const f = file.files[0];
    if (!f) return;
    const rev = revision;
    const header = new DataView(await f.slice(0, 24).arrayBuffer());
    if (rev !== revision) return;
    if (
      f.size > 12582912 ||
      header.byteLength < 24 ||
      header.getUint32(0) !== 0x89504e47 ||
      header.getUint32(4) !== 0x0d0a1a0a ||
      header.getUint32(16) > 4096 ||
      header.getUint32(20) > 4096
    ) {
      info.textContent = "Нужен PNG до 12 МБ и 4096 пикселей по стороне.";
      return;
    }
    const img = new Image(),
      url = URL.createObjectURL(f);
    img.src = url;
    try {
      await img.decode();
    } catch {
      URL.revokeObjectURL(url);
      info.textContent = "Не удалось открыть PNG.";
      return;
    }
    if (rev !== revision || !file.isConnected) {
      URL.revokeObjectURL(url);
      return;
    }
    if (
      img.width < cols * 16 ||
      Math.abs((img.width * rows) / (img.height * cols) - 1) > 0.02
    ) {
      URL.revokeObjectURL(url);
      info.textContent =
        "Проверь пропорции сетки " +
        cols +
        " × " +
        rows +
        ". Минимум 16 пикселей на значок.";
      return;
    }
    const hash = await crypto.subtle.digest("SHA-256", await f.arrayBuffer());
    if (rev !== revision || !file.isConnected) {
      URL.revokeObjectURL(url);
      return;
    }
    sheet = {
      order: Array.from({ length: cols * rows }, (_, i) => i),
      url,
      cols,
      rows,
      uid: Array.from(new Uint8Array(hash), (n) =>
        n.toString(16).padStart(2, "0"),
      ).join(""),
    };
    selected = -1;
    category = 0;
    review();
    info.textContent =
      "Бипово назначает статусы по месту в сетке. Проверь подписи.";
    add.disabled = false;
  };
  add.onclick = () => {
    const title = name.value.trim();
    if (!title || [...packNames.values()].includes(title)) {
      info.textContent = "Укажи уникальное название.";
      name.focus();
      return;
    }
    const id = "local" + imports.size;
    imports.set(id, sheet);
    sheet = null;
    packNames.set(id, title);
    switchPack(id);
    tab = 1;
    edit();
  };
  const observer = new MutationObserver(() => {
    if (!file.isConnected) {
      clear();
      observer.disconnect();
    }
  });
  observer.observe($("content"), { childList: true });
}
