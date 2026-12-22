import fs from "node:fs";
const out="release/preview/";
let html=fs.readFileSync(out+"Bipovo-reactions.html","utf8").replaceAll("\r\n","\n");
function patch(a,b){if(!html.includes(a))throw Error(a);html=html.replace(a,()=>b)}
patch(',inventoryKey=', ',inventoryKey="bipovo.petbook.1",unusedInventoryKey=');
patch('function customToy(){',fs.readFileSync("preview/pet-book.js","utf8")+'\nfunction customToy(editIndex){');
patch('icon("plus")+"Свой предмет"', '"Мои предметы"');
patch('case "customToy":customToy()', 'case "customToy":managePets()');
patch('let url;\n  $("toyFile").onchange','let url=library[editIndex]?.url;\n  $("toyFile").onchange');
patch('if(!url||library.length>=24)', 'if(!url||(editIndex===undefined&&library.length>=24))');
patch('library.push({trick:$("toyTrick").value,title:$("toyName").value.trim(),url});saveRooms();furnish()', 'const t={author:"self",trick:$("toyTrick").value,title:$("toyName").value.trim(),url};if(editIndex===undefined)library.push(t);else if(ownToy(library[editIndex]))library[editIndex]=t;else return;saveRooms();renderDecor();managePets()');
patch('try{const data=localStorage.getItem(inventoryKey);','seedPets();try{const data=localStorage.getItem(inventoryKey);');
patch('</head>',`<style>
.petBook{display:grid;gap:12px;text-align:center}.petRow{display:flex;align-items:center;gap:14px;text-align:left}.petRow span{flex:1;overflow-wrap:anywhere}.petRow img,.petPicture{image-rendering:pixelated;width:56px;height:52px;object-fit:contain;margin:auto}.petRow b{font-size:13px}.petRemove{width:100%;margin-top:8px;color:#8f3136!important}.petPicture{display:block}.playDock{display:none!important}.toyPlaque small{display:block!important}
</style></head>`);
fs.writeFileSync(out+"Bipovo-items.html",html);
