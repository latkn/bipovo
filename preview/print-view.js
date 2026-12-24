function ownsPrint(id){
  const index=id-8, item=library[index];
  if(!isPrint(item))return false;
  if(typeof sendScene!=="function")return item.author==="self";
  return model.solo || !!(me.id && model.scene?.toyCreators?.[index]===me.id);
}
window.viewPrint=id=>{
  const index=id-8,item=library[index];
  if(!item)return;
  window.openCabinPhoto(item.printView||item.url,!ownsPrint(id)?null:()=>{
    if(library[index]!==item||!ownsPrint(id))return;
    if(typeof sendScene==="function"&&!model.solo){
      return !!sendScene(snapshot(),{toyChange:{index,value:null}});
    }
    const next=structuredClone(snapshot());
    const shift=v=>v>id&&v<8+library.length?v-1:v;
    for(const d of next.rooms){
      if(d.objects)d.objects=d.objects.filter(o=>o.id!==id);
      for(const o of d.objects||[])o.id=shift(o.id);
      if(d.slots)d.slots=d.slots.map(v=>v===id?null:shift(v));
      if(d.spent)d.spent=d.spent.filter(v=>v!==id).map(shift);
    }
    next.library.splice(index,1);
    if(typeof sendScene==="function")return !!sendScene(next);
    for(const [i,d] of next.rooms.entries()){
      Object.assign(layout(i),{objects:d.objects,slots:d.slots,spent:d.spent});
    }
    library=next.library;
    saveRooms();renderDecor();
    window.dispatchEvent(new Event("bipovo-board"));
  });
};
window.openCabinPhoto=(src,remove)=>{
  window.playCabinEffect?.("photo");
  const dialog=document.createElement("dialog"),t=printText;
  dialog.className="printViewer";
  dialog.setAttribute("aria-label",t("Фотография","Photo"));
  dialog.innerHTML=`<div><img alt=""></div>
    <button class="viewClose" aria-label="${t("Закрыть","Close")}">×</button>
    ${remove?'<button class="photoDelete" aria-label="'+t("Удалить снимок","Delete photo")+'"><svg width="20" height="20" viewBox="0 0 16 16" shape-rendering="crispEdges"><path fill="currentColor" fill-rule="evenodd" d="M6 1h4v2h4v2H2V3h4zM3 6h10v8h-1v1H4v-1H3zm2 1v6h1V7zm3 0v6h1V7zm3 0v6h1V7z"/></svg></button>':""}`;
  const img=dialog.querySelector("img"),trash=dialog.querySelector(".photoDelete");
  img.src=src;
  if(trash)trash.onclick=()=>{
    if(!trash.classList.contains("confirm")){
      trash.classList.add("confirm");
      trash.textContent=t("Удалить?","Delete?");
      return;
    }
    if(remove()===false)return;
    window.playCabinEffect?.("discard");
    dialog.close();
  };
  dialog.querySelector(".viewClose").onclick=()=>dialog.close();
  dialog.onclick=e=>{if(e.target===dialog||e.target===img.parentElement)dialog.close()};
  dialog.onclose=()=>dialog.remove();
  dialog.onkeydown=e=>e.stopPropagation();
  document.body.append(dialog);
  dialog.showModal();
  dialog.querySelector(".viewClose").focus({preventScroll:true});
};
// Decode and redraw only pixels. Never serialize the incoming file or its EXIF.
function printImages(bitmap) {
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  const draw = (ratio, border) => {
    const w = Math.max(1, Math.round(bitmap.width * ratio)),
      h = Math.max(1, Math.round(bitmap.height * ratio));
    canvas.width = w + 2 * border;
    canvas.height = h + 2 * border;
    if (border) {
      ctx.fillStyle = "#392d43";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = "#fffae8";
      ctx.fillRect(1, 1, w + 2, h + 2);
    }
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(bitmap, border, border, w, h);
  };
  let url;
  // Keep the frame aligned and preserve the original aspect ratio.
  for(const size of [124,104,88,72]){
    draw(Math.min(1,size/bitmap.width,size/bitmap.height),2);
    url=canvas.toDataURL("image/png");
    if(url.length<=30000)break;
  }
  const longest = Math.max(bitmap.width, bitmap.height);
  for (
    let size = Math.min(1920, longest);
    size >= 1;
    size = Math.floor(size * 0.78)
  ) {
    draw(size / longest, 0);
    for (const quality of [0.87, 0.76]) {
      const printView = canvas.toDataURL("image/webp", quality);
      if (
        printView.length <= 144000 &&
        /^data:image\/(webp|png);base64,/.test(printView)
      )
        return { url, printView };
    }
  }
  throw Error("Image encoding failed");
}
function isPrint(item) {
  // The original printer exported 80×64 PNGs without printView. A name
  // alone also matches ordinary custom items, which must stay in the chest.
  return !!item && (!!item.printView || (
    item.trick === "jump" && /^(Снимок|Photo) \d+$/.test(item.title) &&
    item.url?.startsWith("data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAFAAAABA")
  ));
}
