(() => {
  const boardId = 110,
    colors = ["Лимон", "Мята", "Персик", "Сирень"];
  let color = 0,
    notes = [],
    room = -1,
    editing = -1;
  const date = () => new Date().toLocaleDateString("sv-SE");
  const en=document.documentElement.lang==="en";
  // Two six-colour pixels per base-36 character. Only the finished image
  // travels with the note. No events or stroke coordinates are stored.
  const W=128,H=64;
  const inks=["","#38253f","#d33750","#1666b2","#197453","#fffbe7"];
  function unpackInk(value){
    const pixels=new Uint8Array(W*H);
    if(typeof value==="string"&&[2304,W*H/2].includes(value.length)&&/^[0-9a-z]+$/.test(value)){
      const legacy=value.length===2304;
      const raw=legacy?new Uint8Array(96*48):pixels;
      for(let i=0;i<value.length;i++){
        const pair=parseInt(value[i],36);
        raw[2*i]=Math.floor(pair/6);
        raw[2*i+1]=pair%6;
      }
      if(legacy)for(let y=0;y<H;y++)for(let x=0;x<W;x++)
        pixels[y*W+x]=raw[Math.floor(y*48/H)*96+Math.floor(x*96/W)];
    }
    return pixels;
  }
  function drawInk(canvas,pixels){
    const ctx=canvas.getContext("2d");
    ctx.clearRect(0,0,W,H);
    pixels.forEach((v,i)=>{
      if(v){ctx.fillStyle=inks[v];ctx.fillRect(i%W,Math.floor(i/W),1,1)}
    });
  }
  function drawingPad(form,field){
    const toggle=document.createElement("button");
    toggle.type="button";
    toggle.id="pinPencil";
    toggle.title=en?"Draw":"Рисовать";
    toggle.setAttribute("aria-label",toggle.title);
    toggle.innerHTML='<svg viewBox="0 0 16 16" width="22" height="22" shape-rendering="crispEdges" aria-hidden="true"><path fill="#38253f" d="M1 15V10L11 0h2l3 3v2L6 15z"/><path fill="#ed745b" d="M10 3l2-2 3 3-2 2z"/><path fill="#ffb535" d="M3 10l6-6 3 3-6 6z"/><path fill="#fff3cd" d="M3 11l2 2H3zm1-1 5-5 1 1-5 5z"/></svg>';
    $("paints").after(toggle);
    const panel=document.createElement("div");
    panel.className="pinSketch";
    panel.innerHTML='<canvas width="128" height="64"></canvas><div class="inkTools"></div>';
    field.after(panel);
    const paper=panel.firstElementChild,tools=panel.lastElementChild;
    const ctx=paper.getContext("2d");
    let pixels,ink=1,stroke;
    const undo=[];
    function tool(label,action){
      const b=document.createElement("button");
      b.type="button";b.title=label;b.setAttribute("aria-label",label);
      b.onclick=action;tools.append(b);return b;
    }
    const pens=[1,2,3,4,5,0].map(k=>{
      const label=(en?["Eraser","Graphite","Red","Blue","Green","White"]:["Ластик","Графит","Красный","Синий","Зелёный","Белый"])[k];
      const b=tool(label,()=>select(k));
      if(k)b.style.setProperty("--ink",inks[k]);
      else b.innerHTML='<svg width="18" height="18" viewBox="0 0 16 16"><path fill="#e88287" stroke="#38253f" d="M1 10l8-8 6 6-6 6H5z"/><path fill="#fff6c9" stroke="#38253f" d="M1 10l4-4 6 6-2 2H5z"/></svg>';
      b.dataset.ink=k;
      return b;
    });
    const back=tool(en?"Undo":"Отменить штрих",()=>{
      if(!undo.length||stroke)return;
      pixels=undo.pop();drawInk(paper,pixels);back.disabled=!undo.length;
    });
    back.textContent="↶";
    function select(k){
      ink=k;
      pens.forEach(b=>b.setAttribute("aria-pressed",+b.dataset.ink===k));
    }
    const textHint=field.placeholder;
    function open(active){
      field.placeholder=active?(en?"Optional caption":"Подпись по желанию"):textHint;
      panel.hidden=!active;
      form.toggleAttribute("data-drawing",active);
      toggle.setAttribute("aria-pressed",active);
      if(active)field.blur();
    }
    toggle.onclick=()=>{
      open(panel.hidden);
      if(panel.hidden)field.focus();
      else form.scrollIntoView({block:"nearest"});
    };
    function line(e){
      const rect=paper.getBoundingClientRect();
      const x=Math.max(0,Math.min(W-1,Math.floor((e.clientX-rect.left)*W/rect.width)));
      const y=Math.max(0,Math.min(H-1,Math.floor((e.clientY-rect.top)*H/rect.height)));
      const dx=x-(stroke.x??x),dy=y-(stroke.y??y);
      const steps=Math.max(1,Math.abs(dx),Math.abs(dy));
      const size=ink?2:5;
      if(ink)ctx.fillStyle=inks[ink];
      for(let i=0;i<=steps;i++){
        const left=Math.round(x-dx*i/steps)-Math.floor(size/2);
        const top=Math.round(y-dy*i/steps)-Math.floor(size/2);
        if(ink)ctx.fillRect(left,top,size,size);
        else ctx.clearRect(left,top,size,size);
        for(let j=Math.max(top,0);j<Math.min(top+size,H);j++)
          pixels.fill(ink,j*W+Math.max(0,left),j*W+Math.min(W,left+size));
      }
      stroke.x=x;stroke.y=y;
    }
    paper.onpointerdown=e=>{
      if(e.button!==0||stroke)return;
      paper.setPointerCapture(e.pointerId);
      if(undo.length>=20)undo.shift();
      undo.push(pixels.slice());back.disabled=false;
      stroke={id:e.pointerId};line(e);
    };
    paper.onpointermove=e=>{if(e.pointerId===stroke?.id)line(e)};
    paper.onpointerup=paper.onpointercancel=paper.onlostpointercapture=e=>{
      if(e.pointerId===stroke?.id)stroke=null;
    };
    return {
      load(value){
        pixels=unpackInk(value);stroke=null;undo.length=0;back.disabled=true;
        select(1);open(!!value);drawInk(paper,pixels);
      },
      save(){
        if(!pixels.some(Boolean))return;
        let result="";
        for(let i=0;i<pixels.length;i+=2)result+=(pixels[i]*6+pixels[i+1]).toString(36);
        return result;
      }
    };
  }
  // Tiny CRTs with separate face and accessory layers, drawn on a 16 px grid.
  const stamps=[
    ["Пиздец","Oh shit","#ff805c",
      '<path fill="#ed4932" d="M3 5V2h2v1h2V1h1V0h2v3h2V2h1v3z"/><path fill="#ffda54" d="M6 5V3h2V2h1v2h2v1z"/>',
      '<path fill="#fff3cd" d="M4 7h3v3H4zm5 0h3v3H9zm-2 4h2v1H7z"/><path fill="#342339" d="M5 8h1v1H5zm5 0h1v1h-1z"/>'],
    ["Люблю","Love","#ff94af","",
      '<path fill="#ff567a" d="M4 8h1V7h2v1h2V7h2v1h1v2h-1v1H9v1H7v-1H5v-1H4z"/><path fill="#fff0d6" d="M5 8h2v1H5z"/>'],
    ["Ору","LOL","#ffc451","",
      '<path fill="#fff3b7" d="M4 8h1V7h1v1h1v1H4zm5 0h1V7h1v1h1v1H9zm-3 2h4v1H9v1H7v-1H6z"/>'],
    ["Плачу","Crying","#89c9ff","",
      '<path fill="#edffff" d="M4 7h3v1H4zm5 0h3v1H9zm-2 3h2v1H7z"/><path fill="#52cfff" d="M5 8h1v5H5zm5 0h1v5h-1z"/>'],
    ["Согласен","Agreed","#78deb0","",
      '<path fill="#93ffe0" d="M4 9h2v1h1V9h1V8h1V7h2v2h-1v1H9v1H8v1H6v-1H5v-1H4z"/>']
  ];
  function stampArt([,,color,top,face]){
    return '<svg viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true">'+top+
      '<path fill="#321e36" d="M2 4h12v1h1v9h-3v1h2v1H2v-1h2v-1H1V5h1z"/>'+
      '<path fill="'+color+'" d="M2 5h12v8H2zm3 9h6v1H5z"/>'+
      '<path fill="#fff0cc" d="M2 5h10v1H2z"/><path fill="#282339" d="M3 6h10v6H3z"/>'+face+'</svg>';
  }
  const who=()=>me.id||window.vistaProfile||"preview";
  const votes=n=>Array.isArray(n.reactions)?n.reactions:[];
  function reactionBar(n,i){
    const label=en?"Add reaction":"Добавить реакцию";
    const reacted=votes(n).some(v=>v?.by===who());
    const buttons=stamps.map((stamp,k)=>{
      const count=votes(n).filter(v=>v?.kind===k).length;
      const mine=votes(n).some(v=>v?.kind===k&&v.by===who());
      const title=(mine?(en?"Remove reaction · ":"Снять реакцию · "):"")+stamp[en?1:0];
      return '<button type="button" data-stamp="'+k+'" title="'+title+'" aria-label="'+title+
        (count?" · "+count:"")+'" aria-pressed="'+mine+'" class="'+(count?"used":"")+'">'+
        stampArt(stamp)+(count?'<span>'+count+'</span>':"")+'</button>';
    }).join("");
    return '<div class="noteReactions" data-index="'+i+'"><button type="button" data-pick '+(reacted?"hidden ":"")+'aria-expanded="false" aria-label="'+label+'" title="'+label+'">'+
      '<svg viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true"><path fill="currentColor" d="M2 3h7v1H2v9h10V8h1v6H1V3zm10-2h1v2h2v1h-2v2h-1V4h-2V3h2zM4 6h1v2H4zm4 0h1v2H8zm-4 4h1v1h3v-1h1v2H4z"/></svg></button>'+buttons+'</div>';
  }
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
    const photos=window.printsForBoard?.()||[];
    const count = items.length+photos.length;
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
    photos.forEach((photo,index)=>{
      const i=items.length+index;
      const image=document.createElement("img");
      image.className="boardPhoto";image.src=photo.url;image.alt="";
      image.style.left=(6+(i%cols)*30/cols)*100/42+"%";
      image.style.top=(9+Math.floor(i/cols)*22/rows)*100/48+"%";
      image.style.width=8*scale*100/42+"%";
      image.style.height=8*scale*100/48+"%";
      el.append(image);
    });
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
  window.addEventListener("storage",e=>{
    if(!window.sharedBoard&&e.key===key(room)&&$("board")&&$("popup").open)syncOpen?.();
  });
  function dragPhoto(button,photo){
    const dialog=$("popup"),board=$("board");
    let start,ghost,moved=false;
    const outside=e=>{
      const r=board.getBoundingClientRect();
      return e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom;
    };
    function reset(){
      start=null;
      ghost?.remove();ghost=null;
      button.classList.remove("dragSource");
      dialog.classList.remove("offBoard");
      dialog.removeEventListener("close",reset);
      window.removeEventListener("blur",reset);
    }
    button.onclick=e=>{
      if(!moved||!e.detail)window.viewPrint(photo.id);
    };
    button.onkeydown=e=>{
      if(e.key==="Delete"||e.key==="Backspace"){e.preventDefault();window.takePrint(photo.id);}
    };
    button.onpointerdown=e=>{
      if(e.button!==0||!e.isPrimary)return;
      moved=false;
      start={id:e.pointerId,x:e.clientX,y:e.clientY};
      button.setPointerCapture(e.pointerId);
      dialog.addEventListener("close",reset);
      window.addEventListener("blur",reset);
    };
    button.onpointermove=e=>{
      if(start?.id!==e.pointerId)return;
      if(!ghost){
        if(Math.hypot(e.clientX-start.x,e.clientY-start.y)<5)return;
        moved=true;
        ghost=button.firstChild.cloneNode();
        ghost.className="photoGhost";dialog.append(ghost);
        button.classList.add("dragSource");
      }
      ghost.style.left=e.clientX-ghost.offsetWidth/2+"px";
      ghost.style.top=e.clientY-ghost.offsetHeight/2+"px";
      dialog.classList.toggle("offBoard",outside(e));
    };
    button.onpointerup=e=>{
      if(start?.id!==e.pointerId)return;
      const release=moved&&outside(e)&&dialog.open&&board.isConnected;
      reset();
      if(release)window.takePrint(photo.id,{x:e.clientX,y:e.clientY});
    };
    button.onlostpointercapture=button.onpointercancel=reset;
  }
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
    field.required=false;
    const sketch=drawingPad($("pinForm"),field);
    sketch.load();
    const roomKey = window.sharedBoard?.key(room);
    syncOpen = () => {
      if (room !== me.room || roomKey !== window.sharedBoard?.key(room)) {
        close();
        return;
      }
      syncPhotos();
      const updated = load(room);
      if (JSON.stringify(notes) === JSON.stringify(updated)) return;
      const samePaper=(a,b)=>a&&b&&["text","color","author","done","drawing"].every(k=>a[k]===b[k]);
      if (editing >= 0 && !samePaper(notes[editing],updated[editing])) {
        editing = -1;
        $("submitPin").textContent = "Прикрепить";
        notice("Флипчарт обновился. Твой текст остался в черновике");
      }
      if(updated.length===notes.length&&updated.every((n,i)=>samePaper(n,notes[i]))){
        const previous=notes;
        notes=updated;
        notes.forEach((n,i)=>{
          if(JSON.stringify(votes(n))!==JSON.stringify(votes(previous[i])))updateReactions(i);
        });
        return;
      }
      notes = updated;
      render();
    };
    const prints=document.createElement("div");prints.className="boardPrints";
    $("board").querySelector(".boardTop").after(prints);
    let currentPhotos=[];
    function syncPhotos(){
      const photos=window.printsForBoard?.()||[];
      if(photos.length===currentPhotos.length&&photos.every((p,i)=>p.id===currentPhotos[i].id&&p.url===currentPhotos[i].url))return;
      currentPhotos=photos;
      prints.replaceChildren();
      for(const photo of photos){
        const zoom=document.createElement("button"),img=document.createElement("img");
        img.src=photo.url;img.alt="";img.draggable=false;
        zoom.className="viewPhoto";zoom.type="button";zoom.append(img);
        zoom.setAttribute("aria-label",document.documentElement.lang==="en"?"Open photo":"\u041e\u0442\u043a\u0440\u044b\u0442\u044c \u0441\u043d\u0438\u043c\u043e\u043a");
        dragPhoto(zoom,photo);
        prints.append(zoom);
      }
    }
    syncPhotos();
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
      sketch.load();
      field.value = "";
      $("submitPin").textContent = "Прикрепить";
      $("cancelPin").hidden = true;
      paint(notes.length % 4);
    }
    function updateReactions(i){
      const row=$("stickies").querySelector('.noteReactions[data-index="'+i+'"]');
      if(!row||!notes[i])return;
      const template=document.createElement("template");
      template.innerHTML=reactionBar(notes[i],i);
      const next=template.content.firstElementChild;
      if(row.classList.contains("choosing")&&!next.querySelector("[data-pick]").hidden){
        next.classList.add("choosing");
        next.querySelector("[data-pick]").setAttribute("aria-expanded","true");
      }
      row.replaceWith(next);
      return next;
    }
    function render(added=false) {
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
              "</p>"+(n.drawing?'<canvas class="noteInk" width="128" height="64" data-note="'+i+'"></canvas>':"")+reactionBar(n,i)+"<footer><small>" +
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
      if(added)$("stickies").querySelector(".sticky:last-child")?.classList.add("newPaper");
      for(const canvas of $("stickies").querySelectorAll(".noteInk"))
        drawInk(canvas,unpackInk(notes[+canvas.dataset.note].drawing));
      for(const sticky of $("stickies").querySelectorAll(".sticky")){
        sticky.onpointerleave=e=>{
          const row=sticky.querySelector(".noteReactions.choosing");
          if(!row||e.pointerType!=="mouse"||row.querySelector(":focus-visible"))return;
          row.classList.remove("choosing");
          row.querySelector("[data-pick]").setAttribute("aria-expanded","false");
        };
      }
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
      const bar=b.closest(".noteReactions");
      if(bar){
        if(b.hasAttribute("data-pick")){
          const expand=!bar.classList.contains("choosing");
          for(const row of pad.querySelectorAll(".noteReactions")){
            const open=expand&&row===bar;
            row.classList.toggle("choosing",open);
            row.querySelector("[data-pick]").setAttribute("aria-expanded",String(open));
          }
          return;
        }
        const i=+bar.dataset.index,kind=+b.dataset.stamp,n=notes[i];
        if(!n||!stamps[kind])return;
        const by=who(),old=votes(n).find(v=>v.by===by);
        const next=votes(n).filter(v=>v.by!==by);
        if(old?.kind!==kind)next.push({by,kind});
        if(next.length)n.reactions=next;
        else delete n.reactions;
        const keyboard=e.detail===0;
        bar.classList.remove("choosing");
        persist();
        if(notes[i]!==n){render();return}
        const row=updateReactions(i);
        const selected=row?.querySelector('[aria-pressed="true"]');
        if(keyboard)(selected||row?.querySelector("[data-pick]"))?.focus({preventScroll:true});
        if(selected&&!document.documentElement.classList.contains("visuals-off")&&!matchMedia("(prefers-reduced-motion: reduce)").matches)
          selected.animate([{scale:".8"},{scale:"1.18"},{scale:"1"}],240);
        return;
      }
      const { done, edit, remove } = b.dataset;
      if (edit !== undefined) {
        editing = +edit;
        compose(true);
        field.value = notes[editing].text;
        sketch.load(notes[editing].drawing);
        paint(notes[editing].color);
        $("submitPin").textContent = "Сохранить";
        $("cancelPin").hidden = false;
        if(!notes[editing].drawing)field.focus();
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
      const drawing=sketch.save();
      if (!text&&!drawing) {
        field.focus();
        return;
      }
      if (editing < 0 && notes.length >= 40) {
        notice("На флипчарте уже 40 заметок");
        return;
      }
      if (editing >= 0) {
        Object.assign(notes[editing], { text, color });
        if(drawing)notes[editing].drawing=drawing;
        else delete notes[editing].drawing;
      } else notes.push({ text, color, author: me.name, done: false, ...(drawing?{drawing}:{}) });
      persist();
      render(editing<0);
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
    if (e.target.closest(".boardProp")) {
      window.playCabinEffect?.("flipchart");
      openBoard();
    }
  });
})();
