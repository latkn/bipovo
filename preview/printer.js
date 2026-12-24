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
  <path fill="#32283a" d="M5 25h5v3H5zM30 25h5v3h-5z"/></svg>`;
}
const printText = (ru, en) =>
  document.documentElement.lang === "en" ? en : ru;
function printSpot() {
  const mat=document.querySelector(".playmat").getBoundingClientRect();
  const printer=document.querySelector('.placed[data-prop="112"]').getBoundingClientRect();
  const clamp=n=>Math.max(0,Math.min(100,n));
  // Keep the sheet on the slot axis, even at the edge of the table.
  return {
    x:clamp(100*(printer.left+printer.width/2-mat.left)/mat.width),
    y:clamp(100*(printer.bottom+18-mat.top)/mat.height)
  };
}
let pendingPrint;
function queuePrint(id, room, url) {
  pendingPrint = { id, room, url };
}
function deliverPrint(el, id) {
  const job = pendingPrint;
  if (!job || id !== job.id) return;
  pendingPrint = null;
  // The host may take several seconds to confirm a photo on a slow link.
  if(job.room!==me.room || job.url!==library[id-8]?.url)return;
  window.playCabinEffect?.("printerFeed");
  if (
    matchMedia("(prefers-reduced-motion: reduce)").matches ||
    document.documentElement.classList.contains("visuals-off")
  )
    return;
  // The actual print is rendered in the same Pixi scene as the printer.
  if (!globalThis.PIXI) return;
  el.classList.add("freshPrint");

}
function openPrinter() {
  const room = me.room,
    t = printText;
  show(
    t("Фотопринтер", "Photo printer"),
    `<section class="photoLab">
    <div class="paperFeed">${printerArt()}</div>
    <button type="button" class="photoDrop" aria-label="${t("Выбрать картинку","Choose image")}"><span>${t("Перетащи картинку сюда", "Drop an image here")}<small>${t("Вставь из буфера или выбери файл", "Paste or choose a file")}</small></span><img hidden draggable="false" alt=""></button>
    <input type="file" accept="image/*" hidden>
    <p role="status"></p>
    <button type="button" class="primary" disabled>${t("Печатать", "Print")}</button></section>`,
  );
  const panel = $("popup").querySelector(".photoLab"),
    drop = panel.querySelector(".photoDrop"),
    input = panel.querySelector("input"),
    preview = panel.querySelector("img"),
    status = panel.querySelector("p"),
    print = panel.querySelector(".primary");
  let serial = 0,
    busy = false,
    printView,
    url;
  const active = () => panel.isConnected && $("popup").open && room === me.room;
  async function load(file) {
    if (busy || !file) return;
    const token = ++serial;
    print.disabled = true;
    preview.hidden = true;
    drop.firstElementChild.hidden = false;
    status.textContent = "";
    url = null;
    let bitmap;
    try {
      if (!file.type.startsWith("image/") || file.size > 20 * 1024 * 1024)
        throw Error();
      bitmap = await createImageBitmap(file);
      if (!active() || token !== serial) return;
      ({ url, printView } = printImages(bitmap));
      preview.src = printView;
      await preview.decode();
      if (!active() || token !== serial) return;
      drop.firstElementChild.hidden = true;
      preview.hidden = false;
      print.disabled = false;
      status.textContent = t(
        "Коллеги увидят снимок в избе до конца дня.",
        "Everyone in the cabin can see this photo until the end of the day.",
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
  print.onclick = () => {
    if (!active() || busy || !url) return;
    busy = true;
    const reject = (message) => {
      status.textContent = message;
      busy = false;
    };
    if (library.length >= 24)
      return reject(
        t(
          "Достигнут лимит в 24 предмета и снимка.",
          "The limit of 24 custom items and photos has been reached.",
        ),
      );
    const d = layout(room);
    if (!d.objects.some((o) => o.id === 112))
      return reject(t("Принтер убрали.", "The printer was removed."));
    const id = 8 + library.length;
    const item = {
      url,
      printView,
      title: t("Снимок", "Photo") + " " + (id - 7),
      trick: "jump",
    };
    const next = snapshot(),
      r = next.rooms[room],
      pos = printSpot();
    next.library = [...library, item];
    const photo = placed(id, pos.x, pos.y);
    if(typeof sendScene!=="function"||model.solo||model.photoChunks)photo.smallPrint=true;
    r.objects = [...d.objects, photo];
    if (new TextEncoder().encode(JSON.stringify(next)).length > 820000)
      return reject(
        t(
          "\u0412 \u0438\u0437\u0431\u0435 \u043d\u0435\u0442 \u043c\u0435\u0441\u0442\u0430 \u0434\u043b\u044f \u0441\u043d\u0438\u043c\u043a\u0430",
          "Not enough room for this print",
        ),
      );
    if (typeof sendScene === "function") {
      if (!sendScene(next))
        return reject(
          t(
            "Стол обновляется. Повтори печать.",
            "The desk is being updated. Try again.",
          ),
        );
      queuePrint(id, room, url);
    } else {
      item.author="self";
      library.push(item);
      d.objects = r.objects;
      queuePrint(id, room, url);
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
window.takePrint = (id, point) => {
  const d = layout(me.room),
    o = d.objects.find((item) => item.id === id && item.pinnedPrint);
  if (!o) return;
  delete o.pinnedPrint;
  const mat = document.querySelector(".playmat").getBoundingClientRect();
  // The mat is inset by half an item. Keep the release coordinate on
  // each axis even when the pointer is over the rim of the desk.
  const drop = point && BipovoCabin.relative(point, mat);
  const clamp = n => Math.max(0, Math.min(100,n));
  const pos = drop ? {x:clamp(drop.x),y:clamp(drop.y)} : freeSpot(d);
  Object.assign(o, pos);
  window.tableContact?.place(d, id);
  saveRooms();
  $("popup").close();
  renderDecor();
};
