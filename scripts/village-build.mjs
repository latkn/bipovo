import fs from "node:fs";const read=f=>fs.readFileSync("preview/"+f,"utf8");
const icon = read("bipovo.svg");
const url = "data:image/svg+xml;base64," + Buffer.from(icon).toString("base64");
const board = [
  "Флипчарт",
  [
    "      ####",
    "  ############",
    "  #bbbyyybbbb#",
    "  #wwwwwwwwww#",
    "  #wwwwwwwwww#",
    "  #wwwwwwwwww#",
    "  #wwwwwwwwww#",
    "  #wwwwwwwwww#",
    "  #wwwwwwwwww#",
    "  #bbbbbbbbbb#",
    "  ############",
    "    #b#  #b#",
    "   #b#    #b#",
    "  ###      ###",
  ],
];
export function villagePage(app){return app
  .replace(
    '  const chest=document.querySelector(".chest"),r=chest.getBoundingClientRect();',
    '  g.area=g.el.parentNode.getBoundingClientRect();\n  const chest=document.querySelector(".chest"),r=chest.getBoundingClientRect();',
  )
  .replace(
    "  const point=dropPoint(e);\n    pull.ghost.classList",
    "  window.slideProp?.(e);const point=dropPoint(e);\n    pull.ghost.classList",
  )
  .replace("  g.moved=true;", "  window.slideProp?.(e);g.moved=true;")
  .replace(
    "function dropPoint(e){",
    "function dropPoint(e){const slot=window.racks?.hover(e,pull?.id);if(slot!=null)return {slot,x:50,y:75,tapeX:75};",
  )
  .replace(
    "  hideChest();\n  if(id===6)",
    "  hideChest();if(point?.slot!=null)window.racks.put(id,point.slot);\n  if(id===6)",
  )
  .replace(
    "  pull?.ghost?.remove();",
    "  window.racks?.clear();pull?.ghost?.remove();",
  )
  .replace(
    '  chest.classList.toggle("target",g.drop);',
    '  chest.classList.toggle("target",g.drop);g.slot=window.racks?.hover(e,g.tape?6:layout(me.room).objects[g.idx]?.id);',
  )
  .replace(
    "  if(g.drop){if(g.tape)",
    "  window.racks?.clear();const objectId=g.tape?6:layout(me.room).objects[g.idx]?.id;if(!g.drop&&!g.tape)turnDuck(layout(me.room).objects[g.idx]);if(!g.drop&&g.slot!=null){window.racks.put(objectId,g.slot);saveRooms();renderDecor();return}window.racks?.put(objectId,null);if(g.drop){if(g.tape)",
  )
  .replace(
    '  d.deckState="stored";',
    '  window.racks?.put(6,null);d.deckState="stored";',
  )
  .replace(
    "function returnToChest(idx){",
    "function returnToChest(idx){window.racks?.put(layout(me.room).objects[idx].id,null);",
  )
  .replace(
    "if(d.day&&d.day!==dayKey()){",
    "if(d.day&&d.day!==dayKey()){delete d.slots;delete d.boardTable;",
  )

  .replace(
    "  d.day=dayKey();",
    "  if(!d.boardStored&&!d.objects.some(o=>o.id===110)&&d.objects.length<12)d.objects.push(placed(110,100,0));\n  d.day=dayKey();",
  )
  .replace(
    "  layout(me.room).objects.splice(idx,1);",
    "  if(layout(me.room).objects[idx]?.id===110)layout(me.room).boardStored=true;\n  layout(me.room).objects.splice(idx,1);",
  )
  .replace(
    "  d.objects.push(placed(id,",
    "  if(id===110){delete d.boardStored;d.boardTable=point?.slot==null;}\n  d.objects.push(placed(id,",
  )
  .replace(
    "day,deckState} of data.rooms",
    "day,deckState,slots,boardStored,boardTable} of data.rooms",
  )
  .replace(
    "tapeY,day,deckState:[",
    "tapeY,day,slots:Array.isArray(slots)?slots.slice(0,8):[],boardStored:boardStored===true,boardTable:boardTable===true,deckState:[",
  )
  .replace("g.moved=true;", '  g.moved=true;g.el.classList.add("movingProp");')
  .replace(
    "  if(g.tape){\n    Object.assign(layout",
    '  if(g.el.matches(".boardProp"))layout(me.room).boardTable=true;\n  if(g.tape){\n    Object.assign(layout',
  )
  .replace(
    'esc(p.name) + (i ? "" : " · ты")',
    'esc(p.name) + (i || p.name==="Ты" ? "" : " · ты")',
  )
  .replace(
    "function collectible(id){",
    "collectibles.push(" +
      JSON.stringify(board) +
      ");function collectible(id){",
  )
  .replace("const ids=[...(d.deckState", "const ids=[110,...(d.deckState")
  .replace(
    "return ids.filter(id=>!taken.has(id));",
    "return [...new Set(ids)].filter(id=>!taken.has(id));",
  )
  .replace(
    'const cls = "seat" +',
    'const cls = "seat "+(p.offline?"absent":p.onBreak?"resting":p.away?"absent":p.mode)+(i?"":" yourself") +',
  )
  .replace(
    /<link rel="icon".*?<title>.*?<\/title>/,
    '<link rel="icon" href="' +
      url +
      '"><title>Бипово · Вечерняя смена</title>',
  )
  .replace(
    /<header>[\s\S]*?<div class="row" id="tools">/,
    '<header><button id="village" title="Карта Бипово"><img src="' +
      url +
      '" alt=""><span></span></button><div class="grow"></div><div class="row" id="tools">',
  )
  .replace(
    "</style>",
    () =>
      read("bipovo.css") +
      read("cabin.css") +
      read("inventory.css") +
      read("start.css") +
      read("shelves.css") +
      "</style>",
  )
;}