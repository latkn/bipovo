import fs from "node:fs";
const read = f=>fs.readFileSync(f,"utf8");
const extra=read("preview/air-extra.js");
const art=read("preview/air-art.js").replace("].map(([label",()=>","+extra.slice(extra.indexOf("[")+1,extra.lastIndexOf("]"))+"].map(([label");
const effects=read("preview/air-effects.js")
 .replace("let mood=moods[id]",'let mood=moods[id]||["giggle","puzzled","hot","calm","hug","watch","nod","hit","sour","blink","dizzy","hit","puzzled","dodge","wow","love","wow","idea"][id-15]')
 .replace("from=me,audible=true","from=me,audible=true,origin=null")
 .replace("const start=locationOf(from);","const start=locationOf(from);if(origin&&start){start.x=origin.x-62*start.k;start.y=origin.y-38*start.k;}")
 .replace("const f={id,to,start","const f={id,to,from,start")
 .replace("f.sounded=true;","f.sounded=true;if(t<240)window.playLanding(f,f.from,effects);")
 .replace("if(t<240&&f.audible)","if(t<240&&f.audible&&f.id!==21&&f.id!==15)")
 .replace("life:still?1200","life:id===15?2220:id===24?3700:id===31?5600:id===27?3850:id===21?2350:still?1200")
 .replace("travel:still?0","travel:still||to===from?0")
 .replace("const melon=f.id===12",`if(f.wipeStart!=null){
     const ms=performance.now()-f.wipeStart;
     if(ms>=560)return;
     ctx.translate(31,22);
     clipWiperGlass(ctx,wipeAngle(ms));
     ctx.translate(-31,-22);
   }
   const melon=f.id===12`)
 .replace("if(f.juicy)splash(f,t);","if(playImpact(f,t,stamp,rect,ctx,sounds))return;else if(f.juicy)splash(f,t);")
 .replace("f.spin*u,1+.12*arc","f.id===21?.28*Math.sin(u*Math.PI*2):f.spin*u,1+.12*arc")
 .replace("17+11*arc","(f.id===25?49:34)+14*arc")
 .replace("18*scale","32*scale").replace("size:rand(8,11)","size:rand(12,15)")
 .replace("x:x+rand(-3,3),y:y+rand(-2,2)", "x:[21,25,27,31].includes(id)?62+rand(-4,4):x+rand(-3,3),y:[21,25,27,31].includes(id)?39+rand(-2,2):y+rand(-2,2)")
 .replace("sounds.hit(f.id)","sounds.hit(f.id<15||[25,27,31].includes(f.id)?f.id:[1,4,3,7,13,10,0,5,12,8,5,13,8,9,12,2,6,10][f.id-15])");
const sounds=read("preview/air-sounds.js").replace("switch(id){",`switch(id){
   case 15:rustle(0,1570,740,64,1.35);rustle(16,2460,900,49,.55);note(0,380,190,49,.44);break;
   case 25:rustle(0,2400,460,79,2.1);note(0,270,66,119,1.2);rustle(80,780,230,71,.52);break;
   case 27:plop(0,148,1);note(62,370,135,180,.7);note(230,150,263,145,.48);note(365,225,164,132,.35);break;
   case 31:[523,659,784,1047].forEach((hz,i)=>bell(i*90,hz,.56));break;`);
export {art,effects,sounds};
