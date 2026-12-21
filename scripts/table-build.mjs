export function tableFeatures(source){return source
  .replace(
    "function returnToChest(idx){",
    'function returnToChest(idx){announceToy(layout(me.room).objects[idx]?.id,true);if(layout(me.room).objects[idx]?.id===109){alarms.delete(roomKey(me.room));emit("alarm",{a:null})}',
  )
  .replace(
    "mixMusic();attachLamp();",
    "mixMusic();attachLamp();decorateProps();paintFootball();",
  )
  .replace(
    "  window.racks?.clear();const objectId=",
    "  if(carry(e,g))return;window.racks?.clear();const objectId=",
  )
  .replace(
    'chest.classList.toggle("target",g.drop);',
    'chest.classList.toggle("target",g.drop);edgePreview(e,g);',
  )
  .replace(
    "0,1,2,3,4,5,...collectibles.map",
    "106,109,100,104,0,1,3,4,5,...collectibles.map",
  )
  .replace(
    "  if(d.day&&d.day!==dayKey())",
    "  if(d.objects.some(o=>o.id===2||o.id===102))d.objects=d.objects.filter(o=>o.id!==2&&o.id!==102);if(d.day&&d.day!==dayKey())",
  )
  .replace(
    "arr.push(placed(arr.splice(g.idx,1)[0].id,g.nx,g.ny))",
    "arr.push({...arr.splice(g.idx,1)[0],x:g.nx,y:g.ny})",
  )
  .replace(
    "const rows=collectibles[id-100][1];",
    'const rows=isDaily(id)?dailyToy(id)[2].map(row=>row.replaceAll("."," ")):collectibles[id-100][1];',
  )
  .replace(
    "function itemName(id){return",
    "function itemName(id){if(isDaily(id))return dailyToy(id)[0];return",
  )
  .replace("function art(id){return", "function art(id){if(isParcel(id))return parcelKind(id)===1?flockArt():parcelArt(parcelKind(id));if(isParty(id))return gameArt(gameType(id));return")
  .replace("const ids=[110,", "const ids=[...dailyStock(),110,")
  .replace(
    "document.body.append(box);alignChest();",
    "arrangeChest(box);document.body.append(box);alignChest();",
  )
  .replace(
    "o.id>=100&&collectibles[o.id-100]",
    "isDaily(o.id)||o.id>=100&&collectibles[o.id-100]",
  )

  .replace(
    "window.racks.put(objectId,g.slot);saveRooms()",
    "window.racks.put(objectId,g.slot);announceToy(objectId);saveRooms()",
  )
  .replace("x:g.nx,y:g.ny});", "x:g.nx,y:g.ny});announceToy(objectId);")
  .replace(
    "delete d.slots;delete d.boardTable;",
    "delete d.slots;delete d.boardTable;delete d.deckState;",
  )
  .replace('function sprite(id){','function sprite(id){if(id===4)return bookArt();')
  .replace('"Книги"', '"Книга сказок"')
  .replace('filter(id=>!taken.has(id))','filter(id=>id!==102&&!taken.has(id)&&!d.spent?.includes(id))')
  .replace('day,deckState,slots','day,magicDay,spent,deckState,slots')
  .replace('day,slots:Array.isArray(slots)','day,magicDay,spent:Array.isArray(spent)?spent.filter(Number.isInteger):[],slots:Array.isArray(slots)')
  .replace('delete d.deckState;d.objects=[]','delete d.deckState;delete d.spent;d.objects=[]')
  .replace('<p class="hint" id="toyHint">','<label class="field">По нажатию<select id="toyTrick"><option value="jump">Подпрыгнуть</option><option value="grow">Вырастить</option><option value="lights">Зажечь огоньки</option><option value="boo">Улететь до завтра</option></select></label><p class="hint" id="toyHint">')
  .replace('library.push({title:', 'library.push({trick:$("toyTrick").value,title:')
  .replace("</head>", '<meta name="bipovo-toys"></head>')
  .replace('  Object.assign(me, draft);','  Object.assign(me, draft); window.meetingPause?.();')
  .replace('  const end=Date.now()+seconds*1000;', '  const end=Date.now()+(seconds-(window.sampleElapsed||0))*1000;window.sampleElapsed=0;')
  .replace("let useMic = false,", "let useMic = true,")
  .replace("&&d.objects.length<12", "")
  .replace("objects.length>12||", "")
  .replace(
    /  if\(d.objects.length>=12\).*?\n  const x=\[50,.*?;/,
    "  const auto=freeSpot(d),x=auto.x;",
  )
  .replace(
    "point?.y??75));saveRooms()",
    "point?.y??auto.y));announceToy(id);saveRooms()",
  )
;
}

import fs from 'node:fs';
export function installTable(out){
 const read=p=>fs.readFileSync(p,'utf8').replaceAll('\r\n','\n');
 const scripts=['props','daily','gold','arcade','toy-sounds','tricks','party-engine','party-art','party','parcels','football'];
 const css=['props','daily','tricks','party','parcels','visits','football','status-hover'].map(n=>read('preview/'+n+'.css')).join('\n');
 let toys=scripts.map(n=>read('preview/'+n+'.js')).join('\n;\n')
 .replace('function launchParcel(el, id) {',()=>read("preview/mushroom.js").split("window.prepareVisit =")[0]+'\nfunction launchParcel(el, id) {')
 .replace('if(id===101) m.pos=freeSpot(ensure(layout(to)),to);', `
    if(id===101){
      const shoe=el.querySelector("svg").getBoundingClientRect();
      m.origin={x:shoe.left+shoe.width/2-table.left,bottom:shoe.bottom-table.top,width:shoe.width,large:el.classList.contains("giantToy")};
      m.pos=freeSpot(ensure(layout(to)),to);
      if(!silent(me)){fx??=window.villageAudio();if(fx.state==="suspended")void fx.resume()}
    }`)
 .replace('  if (!tx) toySound(k===3', '  if(k===3)return walkMushroom(m,incoming,area,track);\n  if (!tx) toySound(k===3')
 .replace('  if(m.id===101){\n    moveAcross', '  if(m.id===101&&receiving&&me.room===m.to) mushroomArrival=Date.now()+3300;\n  if(m.id===101){\n    moveAcross')
 .replace('function deliverParcel(m)', 'let mushroomArrival=0;\nfunction deliverParcel(m)')
 .replace('if(d.objects[+el.dataset.object].arrives>Date.now())','if(Math.max(mushroomArrival,d.objects[+el.dataset.object].arrives||0)>Date.now())')
 .replace(/const roomBus =[\s\S]*?const stamps =/, 'const roomBus={postMessage:sendTableEvent}; const scope=()=>"village"; const stamps =')
 .replace(/function allocations\(\) [\s\S]*?function dailyStock/, 'function allocations(){return ensure(layout(0)).transfers||{}}\nfunction dailyStock')
 .replace(/function giveToy\(id, to\)[\s\S]*?function arrangeChest/, 'function giveToy(id,to){(ensure(layout(0)).transfers??={})[id]=to}\nfunction arrangeChest')
 .replace(/if \(hostRoom === from\) \{[^}]*\}/,'if(me.room===from){emitDeck({op:"dj",source:"",clear:true});stopTrack();}')
 .replace('if (playing === from) stopTrack();','')
 .replace('  if (m.kind === "bite") {\n      eatDonut(m.room, true);','  if (m.kind === "bite") {\n      if(m.room===me.room)ding("bite");')
 .replace('run("room:" + to);','renderDecor();')
 .replace('  if(m.parcel===0) storeCrater(m.to);','')
 .replace('  const d = layout(from);','  if(m.parcel===0)ensure(layout(to)).craterX=0.5;\n  const d = layout(from);')
 .replace(/function storeCrater[\s\S]*?  const hole=document/, 'function paintCrater(){const table=document.querySelector(".tableTrack .studio");if(!table)return;table.querySelector(".crater")?.remove();const mark={x:layout(me.room).craterX};if(!Number.isFinite(mark.x))return;const hole=document')
 .replace('  if (me.room === m.from) parade(m, false);','  if(m.parcel===0&&me.room===m.to){const hole=document.querySelector(".crater");if(hole)hole.animate([{opacity:0},{opacity:0}],5900)}\n  if (me.room === m.from) parade(m, false);')
 .replace('  saveRooms();\n  renderDecor();\n  emit("parcel"', '  if(id!==101)saveRooms();\n  renderDecor();\n  emit("parcel"')
 .replace('if(m.id===101){\n    moveAcross','if(m.id===101&&!receiving){\n    moveAcross')
 .replace('autoBots = !partyParams.has("manual")','autoBots = false')
 .replace('role < 0 ? null : team[role]?.name','me.name')
 .replace(/function games\(\) [\s\S]*?function partyStock/, 'function games(){if(!partyCache||partyCache.day!==dayKey())partyCache={day:dayKey(),rounds:{}};return partyCache}\nfunction partyStock')
 .replace(/function partySave\(\) [\s\S]*?function availableBots/, 'function partySave(){if(!model?.solo)bridge("party",{rev:partyRevision,data:games()});lastPanel="";paintParty()}\nfunction partyLock(fn){fn()}\nfunction availableBots')
 .replace(/  window.addEventListener\("storage",[\s\S]*?\n  \}\);/,'')
 .replace('if (m.kind === "knock") ding("knock");','')
 .replace('ding("knock");','')
 .replaceAll('saveRooms();','if(!receiving)saveRooms();')
 .replace('const d = new Date();\n  return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000;', 'return Math.floor(Date.now()/86400000);');
 let panel=tableFeatures(read(out+'panel3.js'))
 .replace('filter(id=>id!==102&&!taken.has(id)', 'filter(id=>id!==102&&(id!==101||!furniture.some(o=>o?.day===dayKey()&&o.objects?.some(t=>t.id===101)))&&!taken.has(id)')
 .replace('  mixMusic();\n}\nconst chestOpen', '  mixMusic();decorateProps();paintFootball();\n}\nconst chestOpen')
 .replace('if(d.day===new Date()', 'd.objects=d.objects.filter(o=>o.id!==2&&o.id!==102);if(d.day===new Date()')
 .replace('delete d.boardTable;', 'delete d.boardTable;delete d.transfers;delete d.craterX;')
 .replace('day,magicDay,spent,deckState','day,transfers,craterX,magicDay,spent,deckState')
 .replace('day,magicDay,spent:Array','day,transfers,craterX,magicDay,spent:Array')
 .replace('if(window.efirReady)sendScene(snapshot());','if(window.efirReady&&!receiving)sendScene(snapshot());')
 .replace('Object.assign(window,{snapshot',()=> 'const goldDemo=false;\n'+toys+'\n;'+read('src/table-bridge.js')+'\nObject.assign(window,{snapshot');
 for(const marker of ['decorateProps();paintFootball()', 'function deliverParcel','function partyStock','...dailyStock()', 'function tableReceive','if(carry(e,g))'])if(!panel.includes(marker))throw Error(marker);
 fs.writeFileSync(out+'panel3.js',panel);
 fs.writeFileSync(out+'index.html',read(out+'index.html').replace('</style>',()=>css+'</style>').replace('</head>','<meta name="bipovo-toys"></head>'));
}
