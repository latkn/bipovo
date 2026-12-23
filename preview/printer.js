// Part of the workshop closure. Only the small, confirmed paper copy enters the office.
function printerArt() {
  return `<svg class="toy" viewBox="0 0 40 32" shape-rendering="crispEdges" aria-hidden="true">
  <path fill="#302439" d="M8 0h24v8h5v3h3v16h-9v5H9v-5H0V11h3V8h5z"/>
  <path fill="#fff1ce" d="M10 2h20v7H10z"/>
  <path fill="#bf8467" d="M13 4h14v1H13zM13 6h9v1h-9z"/>
  <path fill="#568489" d="M2 13h36v12H2z"/>
  <path fill="#a5d2bd" d="M4 10h32v3h2v5H2v-5h2z"/>
  <path fill="#fff3cd" d="M5 11h20v1H5z"/>
  <path fill="#302439" d="M6 17h28v6H6zM28 12h7v4h-7z"/>
  <path fill="#ffb951" d="M29 13h2v2h-2z"/><path fill="#83fa99" d="M32 13h2v2h-2z"/>
  <path fill="#fff3d3" d="M11 20h18v10H11z"/>
  <path fill="#e47760" d="M13 21h14v6H13z"/>
  <path fill="#544065" d="M13 25h2v-2h3v2h3v-1h2v1h4v2H13z"/>
  <path fill="#ffe983" d="M22 21h2v2h-2z"/></svg>`;
}
const printText = (ru, en) =>
  document.documentElement.lang === "en" ? en : ru;
function openPrinter() {
  const room = me.room,
    t = printText;
  show(
    t("Фотопринтер", "Photo printer"),
    `<section class="photoLab">
    <div class="paperFeed">${printerArt()}<div class="outlet"><img hidden alt=""></div></div>
    <button type="button" class="photoDrop">${t("Перетащи картинку сюда", "Drop an image here")}<small>${t("Вставь из буфера или выбери файл", "Paste or choose a file")}</small></button>
    <input type="file" accept="image/*" hidden>
    <p role="status"></p>
    <div class="destinations"><button type="button" data-place="desk">${t("На стол", "Desk")}</button><button type="button" data-place="shelf">${t("На полку", "Shelf")}</button><button type="button" data-place="board">${t("На флипчарт", "Flip chart")}</button></div>
    <button type="button" class="primary" disabled>${t("Печатать", "Print")}</button></section>`,
  );
  const panel = $("popup").querySelector(".photoLab"),
    drop = panel.querySelector(".photoDrop"),
    input = panel.querySelector("input"),
    preview = panel.querySelector("img"),
    status = panel.querySelector("p"),
    print = panel.querySelector(".primary");
  let dest = "desk",
    serial = 0,
    busy = false,
    url;
  const active = () => panel.isConnected && $("popup").open && room === me.room;
  const choose = (place) => {
    dest = place;
    for (const button of panel.querySelectorAll("[data-place]"))
      button.setAttribute(
        "aria-pressed",
        String(button.dataset.place === dest),
      );
  };
  for (const button of panel.querySelectorAll("[data-place]"))
    button.onclick = () => choose(button.dataset.place);
  choose("desk");
  async function load(file) {
    if (busy || !file) return;
    const token = ++serial;
    print.disabled = true;
    preview.hidden = true;
    url = null;
    let bitmap;
    try {
      if (!file.type.startsWith("image/") || file.size > 20 * 1024 * 1024)
        throw Error();
      bitmap = await createImageBitmap(file);
      if (!active() || token !== serial) return;
      const paper = document.createElement("canvas");
      paper.width = 80;
      paper.height = 64;
      const ctx = paper.getContext("2d");
      ctx.fillStyle = "#392d43";
      ctx.fillRect(0, 0, 80, 64);
      ctx.fillStyle = "#fffae8";
      ctx.fillRect(2, 2, 76, 60);
      const ratio = Math.min(68 / bitmap.width, 48 / bitmap.height);
      const w = Math.max(1, Math.round(bitmap.width * ratio)),
        h = Math.max(1, Math.round(bitmap.height * ratio));
      ctx.drawImage(
        bitmap,
        Math.floor((80 - w) / 2),
        6 + Math.floor((48 - h) / 2),
        w,
        h,
      );
      url = paper.toDataURL("image/png");
      preview.src = url;
      preview.hidden = false;
      print.disabled = false;
      status.textContent = t(
        "Отпечаток будет виден коллегам в общем сундуке.",
        "The print will be visible in the shared chest.",
      );
    } catch {
      if (token === serial)
        status.textContent = t(
          "Не удалось открыть картинку. Выбери изображение до 20 МБ.",
          "Choose a supported image up to 20 MB.",
        );
    } finally {
      bitmap?.close();
    }
  }
  drop.onclick = () => input.click();
  input.onchange = () => {
    load(input.files[0]);
    input.value = "";
  };
  panel.ondragover = (e) => {
    e.preventDefault();
    drop.classList.add("over");
  };
  panel.ondragleave = () => drop.classList.remove("over");
  panel.ondrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    drop.classList.remove("over");
    load(e.dataTransfer.files[0]);
  };
  panel.closest("dialog").addEventListener("paste", paste);
  function paste(e) {
    if (!active()) return;
    const image = [...e.clipboardData.files].find((f) =>
      f.type.startsWith("image/"),
    );
    if (image) {
      e.preventDefault();
      load(image);
    }
  }
  $("popup").addEventListener(
    "close",
    () => {
      $("popup").removeEventListener("paste", paste);
    },
    { once: true },
  );
  print.onclick = async () => {
    if (!active() || busy || !url) return;
    busy = true;
    const target = dest;
    panel.querySelectorAll("button").forEach((b) => (b.disabled = true));
    const reject = (message) => {
      status.textContent = message;
      busy = false;
      panel.querySelectorAll("button").forEach((b) => (b.disabled = false));
    };
    status.textContent = t("Печатаю…", "Printing…");
    if (
      !matchMedia("(prefers-reduced-motion: reduce)").matches &&
      !document.documentElement.classList.contains("visuals-off")
    ) {
      panel.classList.add("printing");
      await preview
        .animate(
          [{ transform: "translateY(-100%)" }, { transform: "translateY(0)" }],
          { duration: 1250, easing: "steps(24,end)" },
        )
        .finished.catch(() => {});
      panel.classList.remove("printing");
    }
    if (!active()) return;
    if (library.length >= 24)
      return reject(
        t(
          "В сундуке уже 24 своих предмета.",
          "The chest already contains 24 custom items.",
        ),
      );
    const d = layout(room);
    if (!d.objects.some((o) => o.id === 112))
      return reject(t("Принтер убрали.", "The printer was removed."));
    const slot = target === "shelf" ? window.racks.firstFree() : null;
    if (target === "shelf" && slot == null)
      return reject(
        t(
          "На полках нет места. Выбери стол.",
          "Shelves are full. Choose the desk.",
        ),
      );
    if (target === "board" && !d.objects.some((o) => o.id === 110))
      return reject(
        t("Сначала достань флипчарт.", "Take the flip chart out first."),
      );
    const id = 8 + library.length;
    const item = {
      url,
      title: t("Снимок", "Photo") + " " + (id - 7),
      trick: "jump",
    };
    const next = snapshot(),
      r = next.rooms[room],
      pos = freeSpot(d);
    next.library = [...library, item];
    const photo = placed(id, pos.x, pos.y);
    if (target === "board") photo.pinnedPrint = true;
    r.objects = [...d.objects, photo];
    r.slots = [...(d.slots || [])];
    if (slot != null) r.slots[slot] = id;
    if (typeof sendScene === "function") {
      if (!sendScene(next))
        return reject(
          t(
            "Стол обновляется. Повтори печать.",
            "The desk is being updated. Try again.",
          ),
        );
    } else {
      library.push(item);
      d.objects = r.objects;
      d.slots = r.slots;
      saveRooms();
      renderDecor();
    }
    $("popup").close();
  };
}
window.printsForBoard = () =>
  (layout(me.room).objects || [])
    .filter((o) => o.pinnedPrint && library[o.id - 8])
    .map((o) => ({ id: o.id, url: library[o.id - 8].url }));
window.takePrint = (id) => {
  const d = layout(me.room),
    o = d.objects.find((item) => item.id === id && item.pinnedPrint);
  if (!o) return;
  delete o.pinnedPrint;
  Object.assign(o, freeSpot(d));
  window.tableContact?.place(d, id);
  saveRooms();
  $("popup").close();
  renderDecor();
};
