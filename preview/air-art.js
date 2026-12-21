window.tapeArt = (ink="#60d9c6", tape=false) => {
 const r=(x,y,w,h,c)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" fill="'+c+'"/>';
 const dark="#281e36", cream="#fff1bc";
 let body=r(1,5,38,24,dark)+r(3,3,34,28,dark)+r(3,5,34,23,ink)+r(4,5,32,2,cream)+r(4,26,32,3,"#0004");
 if(!tape)body+=r(5,1,7,3,"#ff6a58")+r(14,1,5,3,cream)+r(21,1,5,3,cream)+r(28,1,6,3,cream);
 body+=r(5,8,30,15,dark)+r(7,10,26,11,tape?cream:"#52405b")+r(10,13,20,5,dark);
 for(const x of [12,28])body+='<g class="spool">'+r(x-4,12,8,7,dark)+r(x-2,11,4,9,cream)+r(x-4,13,8,5,cream)+r(x-2,14,4,3,dark)+r(x-1,12,2,2,dark)+'</g>';
 body+=r(10,24,20,3,dark);
 for(let i=12;i<30;i+=3)body+=r(i,24,1,2,ink);
 return '<svg viewBox="0 0 40 32" shape-rendering="crispEdges" aria-hidden="true">'+body+'</svg>';
};
window.airIcons = [
 ["Принято","#69eac0","....aaa..../..aawwwaa../.awaaaaaaa./.waaaaaawa./aaaaaaawwaa/aaawaaawaaa/aaawwawwaaa/.aaawwwaaa./.baaaaaaab./..bbaaa bb../....bbb...."],
 ["Хохочу","#ffc568","..a.....a../.aaa...aaa./.aaaaaaaaa./aaaaaaa aaaa/aa..aaa..aa/a.aa.a.aa.a/apaaaaaaapa/aa.......aa/.aa.rrr.aa./..aaaaaaa../...bbbbb..."],
 ["Люблю","#ff687e",".aaa...aaa./awwwa.aaaaa/awa aaaaaaaa/aaaaaaaaaaa/aaaaaaaaaab/.aaaaaaaab./..a aaa aab../...aaaab.../....aab..../.....b....."],
 ["Огонь","#ff7453",".....a...../....aaa..../....awaa.../..a.aawa.a./.aa aaya aaa./.aaaayyaaa./aa ayyyyaaaa/aaaywwyyaaa/.ayywwyyya./..ayyyyaa../....aaa...."],
 ["Есть вопрос","#7abafa","...aaaaa.../..awwwaaa../.awaaaaaaa./.aaa...aaa./......aaab./.....aaab../....aaab.../....bbb..../.........../....awa..../....bbb...."],
 ["Держи помидор","#fa5b51","......g..../..gg.g..gg./...gggggg../.aaagggaaa./aw agaagaaaa/awwaaaaaaaa/aaaaaaaaaab/aaaaaaaaaab/.aaaaaaaab./..bbbbbbb.."],
 ["Выше звёзд","#ffdb69",".....a...../....awa..../....awa..../aaaaawaaaaa/.awaaaaaaa./..aa.a.aa../..aaaaaaa../..aaabaaa../.aaab.baaa./.aab...baa."],
 ["Кофе?","#ffe3ae","...w..w..../..w..w...../...w..w..../.........../aaaaaaaaaa./awbbbbba.aa/awaaaaaa.aa/awaaaaaaaa./.aaaaaa..../..bbbb...../aaaaaaaaa.."],
 ["Кря!","#ffd059","....aaaa.../...awaaaa../...aaa.aa../...aaaaaooo/a...aaaaoo./aa.aaaaa.../aaa aaa aaaa./aawwwaaaaaa/.aaaaaaaab./..bbbbbbb.."],
 ["Запускаем","#80dcff","........aaa/......aawwa/.....awwwwa/....aw..waa/..raww..wa./.rrwwwawa../rr.awwwr.../...baarrr../.oy..rr..../yy...r...../y.........."],
 ["Вот это идея","#ffce55","....aaa..../..aawwwaa../.aawaaaaaa./.awaaaaaaa./.aaaa waaaa./..aawawaa../...aa aa a.../....aaa..../...wwwww.../...bbbbb.../....www...."],
 ["Залетай","#c39bff","..a.....a../..a.....a../..a...aaa../..a..aaaaa./.aaaaaaaaa./aaa.aaa.aaa/aaaaaaaaaaa/.aaaapaaaa./..aaaaaaa../...a...a.../..aa...aa.."],
 ["Арбуз!","#ff6f80",".....a...../....aaa..../...aa.aa.../...aaaaa.../..a.aaa.a../.aaaa.aaaa./aaaaaaaaaaa/wwaaaaaaaww/ggwwwwwwwgg/.ggggggggg./...ggggg..."],
 ["Обнял","#eea0d4",".aaa...aaa./aaaaa.aaaaa/aaaaaaaaaaa/.aa.aaa.aa./.aawwpwwaa./a.aaaaaaa.a/aa.aaaaa.aa/.aaa...aaa./..aaaaaaa../...bbbbb..."],
 ["Всё вижу","#a7def9",".........../..www.www../.wwww.wwww./awwwwwwwwwa/aww..ww..wa/aww..ww..wa/.wwww.wwww./..aaa.aaa../...b...b..."]
].map(([label,color,art])=>{
 const inks={a:color,b:"#93435a",w:"#fff8da",r:"#ff595a",p:"#ff8d8a",g:"#7ace67",o:"#ff933c",y:"#ffcf53"};
 const tiles=[];
 art.replaceAll(" ","").split("/").forEach((row,y)=>[...row].forEach((c,x)=>{
   if(inks[c])tiles.push([x,y,inks[c]]);
 }));
 const rect=(x,y,n,col)=>'<rect x="'+x+'" y="'+y+'" width="'+n+'" height="'+n+'" fill="'+col+'"/>';
 const svg='<svg viewBox="-1 -1 13 13" aria-hidden="true" shape-rendering="crispEdges">'+tiles.map(([x,y])=>rect(x-1,y-1,3,"#2b1c36")).join("")+tiles.map(([x,y,c])=>rect(x,y,1,c)).join("")+'</svg>';
 return {label,color,svg};
});
