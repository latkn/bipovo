import { chromium } from "@playwright/test";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  channel: "msedge",
  args: ["--mute-audio"],
});
try {
  const p = await browser.newPage({ viewport: { width: 980, height: 740 } });
  const errors = [];
  p.on("pageerror", (e) => {
    errors.push(e.message);
    console.error(e.stack);
  });
  p.setDefaultTimeout(16000);
  await p.goto(
    pathToFileURL("release/preview/Bipovo-Village-Pixi.html").href + "#map",
  );
  const map = () => p.waitForSelector("#town.pixi-town .pixi-map");
  const cabin = () => p.waitForSelector(".studio:not(.pixi-away) .web-layer");
  await map();

  await p.locator(".door").nth(1).click();
  await cabin();
  await p.click(".chest");
  const src = p.locator('[data-act="toy:112"]');
  await src.scrollIntoViewIfNeeded();
  const mat = await p.locator(".playmat").boundingBox();
  await src.hover();
  await p.mouse.down();
  await p.mouse.move(mat.x + mat.width * 0.5, mat.y + mat.height * 0.65, {
    steps: 10,
  });
  await p.mouse.up();
  async function checkViewer() {
    await p.waitForFunction(
      () => document.querySelector(".printViewer img")?.naturalWidth === 900,
    );
    assert.equal(
      await p.locator(".printViewer img").evaluate((img) => img.naturalHeight),
      600,
    );
    const metadata = await p.locator(".printViewer img").evaluate((img) => {
      const binary = atob(img.src.split(",")[1]);
      return [
        img.src.length,
        binary.includes("BIPOVO-CAMERA-METADATA"),
        img.getBoundingClientRect().width,
      ];
    });
    assert(metadata[0] <= 144000 && !metadata[1] && metadata[2] > 500);
    assert.notEqual(await p.locator(".printViewer img").evaluate(img=>getComputedStyle(img).cursor),"zoom-in");
    assert((await p.locator(".photoDelete").boundingBox()).height<(await p.locator(".viewClose").boundingBox()).height);
    await p.click(".viewClose");
    await p.waitForSelector(".printViewer", { state: "detached" });
  }
  const printer = p.locator('.placed[data-prop="112"]');
  for (const [kind, dest] of [
    ["paste", "shelf"],
    ["drop", "board"],
    ["file", "desk"],
  ]) {
    await printer.click();
    await p.waitForSelector(".photoLab");
    if (dest === "shelf")
      await p
        .locator(".photoLab")
        .screenshot({ path: ".tmp-printer-preview.png" });
    await p.evaluate(async (kind) => {
      const canvas = document.createElement("canvas");
      canvas.width = 900;
      canvas.height = 600;
      const c = canvas.getContext("2d");
      c.fillStyle = "#237f73";
      c.fillRect(0, 0, 900, 600);
      const data = new DataTransfer();
      // A test JPEG with a comment segment. The shared copy must not contain it.
      const jpeg = await new Promise((resolve) =>
        canvas.toBlob(resolve, "image/jpeg"),
      );
      const marker = new TextEncoder().encode("BIPOVO-CAMERA-METADATA");
      data.items.add(
        new File(
          [
            jpeg.slice(0, 2),
            new Uint8Array([255, 254, 0, marker.length + 2]),
            marker,
            jpeg.slice(2),
          ],
          "test.jpg",
          { type: "image/jpeg" },
        ),
      );
      const target = document.querySelector(".photoDrop");
      if (kind === "paste")
        target.dispatchEvent(
          new ClipboardEvent("paste", { clipboardData: data, bubbles: true }),
        );
      else if (kind === "drop")
        target.dispatchEvent(
          new DragEvent("drop", { dataTransfer: data, bubbles: true }),
        );
      else {
        const input = document.querySelector(".photoLab input");
        input.files = data.files;
        input.dispatchEvent(new Event("change"));
      }
    }, kind);
    assert.equal(await p.locator("[data-place]").count(), 0);
    await p.waitForSelector(".photoDrop img:visible");
    assert.equal(await p.locator(".photoDrop span:visible,.paperFeed img").count(),0);
    assert.doesNotMatch(await p.locator(".photoLab p").innerText(),/900 × 600/);
    if(kind==="paste")await p.locator(".photoLab").screenshot({path:".tmp-loaded.png"});
    await p.click(".photoLab .primary");
    await p.waitForSelector(".photoLab", { state: "hidden" });
    const id = { shelf: 8, board: 9, desk: 10 }[dest];
    const shot = p.locator('.placed[data-prop="' + id + '"]');
    await shot.waitFor();
    await p.waitForSelector(".freshPrint", { state: "attached" });
    const sheet=await shot.locator("img").boundingBox();
    const printerBox=await printer.boundingBox();
    assert.equal(printerBox.width,72);
    assert(sheet.width>30 && sheet.width<=printerBox.width*.5 && sheet.height<=29);
    if (dest === "shelf") {
      await p.waitForTimeout(520);
      const b = await printer.boundingBox();
      await p.screenshot({
        path: ".tmp-printer-sheet.png",
        clip: { x: b.x - 70, y: b.y - 30, width: 210, height: 140 },
      });
    }
    assert(await shot.evaluate((el) => !el.matches(".onRack,.pinnedPrint")));
    await p.waitForSelector(".freshPrint", { state: "detached" });
    const output=await shot.boundingBox(), machine=await printer.boundingBox();
    assert.equal((await shot.locator("img").boundingBox()).width,sheet.width);
    assert(Math.abs(output.x+output.width/2-machine.x-machine.width/2)<2);
    assert(output.y+output.height/2>machine.y+machine.height/2);
    assert.equal(await shot.locator(".toyPlaque").count(),0);
    assert.equal(await shot.getAttribute("title"),null);
    if (dest !== "desk") {
      const target = await (
        dest === "shelf"
          ? p.locator(".rackGuides i").first()
          : p.locator(".boardProp")
      ).boundingBox();
      await shot.hover();
      await p.mouse.down();
      await p.mouse.move(output.x+output.width/2+12,output.y+output.height/2,{steps:3});
      assert((await shot.locator("img").boundingBox()).width>sheet.width);
      await p.mouse.move(
        target.x + target.width / 2,
        target.y + target.height / 2,
        { steps: 10 },
      );
      await p.mouse.up();
      await p.waitForSelector(
        '.placed[data-prop="' +
          id +
          '"]' +
          (dest === "shelf" ? ".onRack" : ".pinnedPrint"),
        { state: "attached" },
      );
    }
    if(dest==="shelf"){
      await p.waitForTimeout(300);
      assert.equal(await shot.evaluate(el=>getComputedStyle(el,"::after").height),"5px");
      await p.screenshot({path:".tmp-photo-frame.png"});
    }
    if (dest === "board") {
      await p.click(".boardProp");
      await p.locator("#board").screenshot({ path: ".tmp-board-print.png" });
      await p.click(".boardPrints .viewPhoto");
      await checkViewer();
      assert.equal(
        await p.locator(".boardPrints button:not(.viewPhoto)").count(),
        0,
      );
      const thumb = p.locator(".boardPrints .viewPhoto");
      const b = await thumb.boundingBox();
      assert(b.width <= 64 && b.height <= 60);
      await thumb.hover();
      await p.mouse.down();
      await p.mouse.move(b.x + 5, b.y + 5, { steps: 5 });
      await p.mouse.up();
      assert(await thumb.isVisible());
      await thumb.hover();
      await p.mouse.down();
      const mat=await p.locator(".playmat").boundingBox();
      const dropX=mat.x+mat.width*.83;
      await p.mouse.move(dropX,mat.y+mat.height+8,{steps:14});
      await p.mouse.up();
      await p.waitForSelector("#board", { state: "hidden" });
      await p.waitForSelector('.placed[data-prop="9"]:not(.pinnedPrint)');
      const landed=await shot.boundingBox();
      assert(Math.abs(landed.x+landed.width/2-dropX)<2);
      assert(Math.abs(landed.y+landed.height/2-mat.y-mat.height)<2);
      await p.waitForSelector(".placed:not(.onRack) img");
    }
    if (dest !== "board") {
      await p.click(
        dest === "shelf" ? '.placed[data-prop="8"]' : '.placed[data-prop="10"]',
      );
      await checkViewer();
    }
    console.log(kind, dest, "OK");
  }
  assert.equal(await p.locator(".placed img:first-child").count(), 3);
  if(process.argv.includes("--wire")){
    const wire=async(id,fraction)=>{
      const photo=p.locator('.placed[data-prop="'+id+'"]');
      const point=await p.locator(".timber").evaluate((svg,f)=>{
        const m=svg.getScreenCTM(), x=f*svg.viewBox.baseVal.width;
        return [m.e+x*m.a,m.f+(3+8*Math.abs(Math.sin(x*Math.PI/80)))*m.d];
      },fraction);
      await photo.hover();await p.mouse.down();
      await p.mouse.move(...point,{steps:14});
      await p.waitForSelector(".printPeg:visible",{timeout:2000});
      const peg=await p.locator(".printPeg").boundingBox();
      await p.mouse.up();
      await p.waitForTimeout(800);
      assert(await photo.evaluate(el=>el.matches(".onWire:not(.onRack,.web-rendered)")));
      const box=await photo.boundingBox();
      assert(Math.abs(box.x-peg.x)<3&&Math.abs(box.y-peg.y)<3);
      return box;
    };
    const a=await wire(8,.34), b=await wire(10,.34);
    assert(Math.abs(a.x-b.x)>=a.width);
    await wire(9,.70);
    await p.screenshot({path:".tmp-wire.png"});
    await p.locator(".onWire").first().click();await checkViewer();
    await p.setViewportSize({width:760,height:740});
    await p.waitForTimeout(450);
    const pair=await p.locator(".onWire").evaluateAll(nodes=>nodes.map(el=>el.getBoundingClientRect()).sort((a,b)=>a.x-b.x));
    assert(pair[0].right<=pair[1].left+1);
    await p.setViewportSize({width:1100,height:790});
    await p.waitForTimeout(400);
    const photo=p.locator('.onWire[data-prop="10"]');
    await photo.hover();await p.mouse.down();
    const desk=await p.locator(".playmat").boundingBox();
    await p.mouse.move(desk.x+desk.width*.26,desk.y+desk.height*.42,{steps:15});
    await p.waitForTimeout(300);await p.mouse.up();
    await p.waitForSelector('.placed[data-prop="10"]:not(.onWire)');
    assert.equal(await p.locator(".onWire").count(),2);
    console.log("garland OK");
  }
  if(process.argv.includes("--delete")){
    await p.click(".chest");
    assert.equal(await p.locator('[data-act="toy:113"]').count(),0);
    await p.keyboard.press("Escape");
    await p.click('.placed[data-prop="8"]');
    await p.waitForSelector(".photoDelete");
    await p.screenshot({path:".tmp-view.png"});
    await p.click(".photoDelete");
    await p.click(".photoDelete.confirm");
    await p.waitForSelector(".printViewer",{state:"detached"});
    assert.equal(await p.locator(".printPhoto").count(),2);
    await p.evaluate(()=>{
      const state=JSON.parse(localStorage['bipovo.rooms.v1']);
      state.library[0].author="other";
      localStorage['bipovo.rooms.v1']=JSON.stringify(state);
    });
    await p.reload();
    await map();
    await p.locator(".door").nth(1).click();
    await cabin();
    await p.click('.placed[data-prop="8"]');
    await p.waitForSelector(".printViewer");
    assert.equal(await p.locator(".photoDelete").count(),0);
    console.log("Deleted own photo, protected peer photo");
  }else if(process.argv.includes("--bin")){
    const photo=p.locator('.placed[data-prop="10"]');
    const bin=p.locator('.placed[data-prop="113"]');
    async function dropOn(from,to){
      await from.hover();
      const box=await to.boundingBox();
      await p.mouse.down();
      await p.mouse.move(box.x+box.width/2,box.y+box.height/2,{steps:18});
      await p.mouse.up();
    }
    await dropOn(photo,p.locator(".chest"));
    await photo.waitFor();
    await p.click(".chest");
    const basket=p.locator('[data-act="toy:113"]');
    await basket.hover();
    await p.mouse.down();
    await p.mouse.move(mat.x+mat.width*.25,mat.y+mat.height*.6,{steps:12});
    await p.mouse.up();
    await bin.waitFor();
    const b=await bin.boundingBox();
    await photo.hover();
    await p.mouse.down();
    await p.mouse.move(b.x+b.width+14,b.y+b.height/2,{steps:10});
    await p.waitForSelector(".binOpen:not(.binTarget)");
    await p.mouse.move(b.x+b.width/2,b.y+b.height/2,{steps:5});
    await p.waitForSelector(".binTarget");
    await p.waitForTimeout(200);
    await p.screenshot({path:".tmp-bin.png",clip:{x:b.x-95,y:b.y-85,width:250,height:185}});
    await p.mouse.move(b.x+b.width+60,b.y+b.height/2,{steps:10});
    assert.equal(await p.locator(".binOpen").count(),0);
    await p.mouse.move(b.x+b.width/2,b.y+b.height/2,{steps:6});
    await p.evaluate(()=>window.dispatchEvent(new Event("blur")));
    await p.mouse.up();
    assert.equal(await p.locator(".binOpen").count(),0);
    await photo.waitFor();
    await dropOn(photo,bin);
    await photo.waitFor({state:"detached"});
    assert.equal(await p.evaluate(()=>JSON.parse(localStorage['bipovo.rooms.v1']).library.length),2);
    await dropOn(printer,bin);
    await printer.waitFor({state:"detached"});
    await p.evaluate(()=>{
      const channel=new BroadcastChannel("bipovo.table.preview.v1");
      const photo={id:"test",room:me.room,scope:window.boardTown||"demo",x:65,y:65,pixels:new ImageData(360,300)};
      channel.postMessage({kind:"photo",room:photo.room,scope:photo.scope,day:new Date().toDateString(),photo});
      channel.close();
    });
    const instant=p.locator(".instantPrint");
    await dropOn(instant,p.locator(".chest"));
    await instant.waitFor();
    await dropOn(instant,bin);
    await instant.waitFor({state:"detached"});
    await p.click(".chest");
    assert.equal(await p.locator('[data-act="toy:112"]').count(),0);
    assert.deepEqual(errors,[]);
    console.log("Chest rejected photo, basket removed print and consumed printer");
  } else {
  await p.reload();
  await p.locator(".door").nth(1).click();
  await cabin();
  if(process.argv.includes("--wire"))assert.equal(await p.locator(".onWire").count(),2);
  await p.click('.placed[data-prop="8"]');
  await checkViewer();
  await p.click("#nextHouse");
  await p.waitForFunction(()=>me.room===2);
  await p.click(".chest");
  await p.waitForSelector("#chestBox .toys button");
  assert.equal(await p.locator(".placed.printPhoto").count(),0);
  assert.equal(await p.locator('[data-act="toy:8"],[data-act="toy:9"],[data-act="toy:10"]').count(),0);
  await p.keyboard.press("Escape");
  await p.click("#prevHouse");
  await p.waitForFunction(()=>me.room===1);
  await p.evaluate(()=>{
    const d=layout(me.room);
    delete d.objects.find(o=>o.id===9).wireX;
    d.objects.find(o=>o.id===9).pinnedPrint=true;
    saveRooms();
    const scene=JSON.parse(localStorage['bipovo.rooms.v1']);
    const paper=document.createElement("canvas");
    paper.width=80;paper.height=64;
    scene.library.push({title:"Снимок 4",trick:"jump",url:paper.toDataURL()});
    scene.rooms[1].objects.push({id:11,x:50,y:60});
    scene.library.push({title:"Photo 123",trick:"jump",url:scene.library[0].url});
    localStorage['bipovo.rooms.v1']=JSON.stringify(scene);
  });
  await p.reload();
  await map();
  await p.locator(".door").nth(2).click();
  await cabin();
  await p.click(".chest");
  await p.waitForSelector('#chestBox [data-act="toy:12"]');
  assert.equal(await p.locator('#chestBox [data-act="toy:11"]').count(),0);
  await p.keyboard.press("Escape");
  await p.click("#prevHouse");
  await p.waitForSelector('.placed.printPhoto[data-prop="11"]');
  const tomorrow=await p.evaluate(()=>Date.now()+86400000);
  await p.clock.setFixedTime(new Date(tomorrow));
  await p.evaluate(()=>window.dispatchEvent(new Event("focus")));
  await p.waitForFunction(()=>!JSON.parse(localStorage['bipovo.rooms.v1']).library.some(t=>t.printView));
  await p.reload();
  await map();
  assert.deepEqual(await p.evaluate(()=>JSON.parse(localStorage['bipovo.rooms.v1']).library.map(t=>t.title)),["Photo 123"]);
  assert(await p.evaluate(()=>JSON.parse(localStorage['bipovo.rooms.v1']).rooms.every(r=>!(r.objects||[]).some(o=>o.id>=8&&o.id<=10))));
  console.log("single-use photos and daily cleanup OK");
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
