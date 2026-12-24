// Short mono effects. Each cue has its own pitch contour and rhythm.
function playAirCue(ctx,id,volume,variation=1){
 const start=ctx.currentTime+.008;
 function note(ms,hz,end,len,v=1,wave="sine"){
   const osc=ctx.createOscillator(),amp=ctx.createGain(),t=start+ms/1000,d=len/1000;
   osc.type=wave;
   osc.frequency.setValueAtTime(hz*variation,t);
   osc.frequency.exponentialRampToValueAtTime(end*variation,t+d);
   amp.gain.setValueAtTime(0,t);
   amp.gain.linearRampToValueAtTime(v*volume,t+Math.min(.009,d*.16));
   amp.gain.exponentialRampToValueAtTime(.00001,t+d);
   osc.connect(amp).connect(ctx.destination);osc.start(t);osc.stop(t+d+.005);
 }
 function rustle(ms,center,end,len,v){
   const t=start+ms/1000,d=len/1000,src=ctx.createBufferSource();
   const buf=ctx.createBuffer(1,Math.ceil(ctx.sampleRate*d),ctx.sampleRate);
   const a=buf.getChannelData(0);
   for(let j=0;j<a.length;j++)a[j]=(Math.random()*2-1)*Math.sin(Math.PI*j/a.length)**1.4;
   src.buffer=buf;
   const filter=ctx.createBiquadFilter(),amp=ctx.createGain();
   filter.type="bandpass";filter.Q.value=1.1;
   filter.frequency.setValueAtTime(center,t);filter.frequency.exponentialRampToValueAtTime(end,t+d);
   amp.gain.value=volume*v;
   src.connect(filter).connect(amp).connect(ctx.destination);src.start(t);
 }
 function bell(ms,f,v=1){note(ms,f,f,240,v);note(ms,f*2.01,f*2,110,v*.20)}
 function plop(ms,f,v){note(ms,f,f*2.6,92,v);note(ms,f*.65,f*.4,66,v*.4)}
 switch(id){
   case 0: note(0,510,530,94,.85,"triangle");note(65,765,790,158,.85,"triangle");break; // got it
   case 1: [0,79,148].forEach((t,i)=>note(t,610-i*52,297-i*32,93,.83-i*.12,"triangle"));break;
   case 2: bell(0,523,.75);bell(84,659,.58);bell(156,784,.43);break;
   case 3: rustle(0,370,1350,209,1.35);[15,64,127].forEach((t,i)=>note(t,370+i*150,145,37,.58));break;
   case 4: note(0,320,390,110,.75);note(89,415,903,240,.79,"triangle");break;
   case 5: // soft wet slap and scattered drops
     note(0,220,68,132,1.06);rustle(0,1480,320,112,1.8);
     plop(44,211,.57);plop(86,149,.58);plop(162,364,.35);break;
   case 6: [660,988,1318,1568].forEach((h,i)=>bell(i*43,h,.52-i*.08));break;
   case 7: bell(0,1110,.43);bell(48,845,.5);rustle(97,610,1230,194,.86);break;
   case 8: // two little quacks
     for(const [t,h] of [[0,392],[152,324]]){
       note(t,h,h*.61,135,.88,"triangle");note(t+11,h*2,h*1.17,136,.53,"triangle");
       note(t+14,h*3,h*1.9,93,.2);rustle(t,740,490,92,.79);
     }break;
   case 9: rustle(0,210,1530,345,1.22);note(12,155,1280,405,.89,"triangle");break;
   case 10: note(0,295,160,63,.68);bell(55,1046,.68);break;
   case 11: [0,89,181].forEach((t,i)=>{rustle(t,760,310,95,1.22);note(t,232+i*23,120,77,.53)});break;
   case 12: // hollow rind cracking, then pulp
     note(0,171,84,210,1.07,"triangle");rustle(0,2100,980,53,1.37);
     note(30,343,94,83,.86);rustle(52,870,270,156,1.42);
     [66,100,149,223].forEach((t,i)=>plop(t,[155,275,208,334][i],.52-i*.055));break;
   case 13: [330,415,494].forEach((h,i)=>note(i*40,h*.92,h,298,.51));break;
   case 16: bell(75,660,.48);bell(166,988,.23);break;
   case 17: rustle(0,570,1720,275,.54);plop(90,187,.5);plop(202,235,.35);break;
   case 18: note(0,360,240,480,.46);rustle(0,480,310,500,.33);break;
   case 19: plop(0,370,.42);plop(108,459,.29);break;
   case 20: for(const i of [0,95,215])rustle(i,1750,960,78,.4);break;
   case 29:
     rustle(180,1080,360,485,.55);
     for(const ms of [365,406,472,575,730])plop(ms,190+(ms%103),.34);
     break;
   case 34: note(0,320,405,118,.35);note(130,405,610,175,.42);break;
   case 33: plop(0,290,.48);bell(58,740,.36);break;
   case 14: plop(0,270,.78);plop(106,358,.73);break;
 }
}
function airSounds(){
 let audio,previous=-Infinity;
 let tearClip, fireClip, activeFire, lastFire=-Infinity;
 function ready(id){

   try{
     audio??=window.villageAudio();
     if(id===16&&!tearClip){
       const bytes=Uint8Array.from(atob("__TEAR_MP3__"),c=>c.charCodeAt(0));
       tearClip=audio.decodeAudioData(bytes.buffer).catch(()=>null);
     }
     if(id===3&&!fireClip){
       const bytes=Uint8Array.from(atob("__FIRE_MP3__"),c=>c.charCodeAt(0));
       fireClip=audio.decodeAudioData(bytes.buffer).catch(()=>null);
     }
     if(audio.state==="suspended")void audio.resume().catch(()=>{});
   }catch{}
 }
 return {ready,hit(id){
   if(!audio||audio.state!=="running"||document.hidden||silent(me)||me.away||me.mode!=="open"||tx)return;
   let prefs={};
   try{prefs=JSON.parse(localStorage.getItem("bipovo.sounds.v1")||"{}")||{}}catch{}
   const level=Math.min(100,Math.max(0,Number(prefs.level??35)));
   if(!level||prefs.toys===false)return;
   const now=performance.now(),gap=now-previous;
   if(gap<95&&id!=="flare")return;
   previous=now;
   const duck=(window.demoSpeaker||team.some(p=>p.speaking)||miniEvent?.kind==="voice") ? .53 : 1;
   if(id===16){
     tearClip?.then(buffer=>{
       if(!buffer||performance.now()-now>240||document.hidden||tx||me.away||silent(me)||me.mode!=="open")return;
       const drop=audio.createBufferSource(), gain=audio.createGain();
       drop.buffer=buffer;
       gain.gain.value=.45*level/100*duck;
       drop.connect(gain).connect(audio.destination);
       drop.start();
       playAirCue(audio,16,.068*level/100*duck);
     });

     return;
   }
   if(id==="fire"||id==="flare"){
     const finale=id==="flare";
     if(!finale&&now-lastFire<450)return;
     lastFire=now;
     fireClip?.then(buffer=>{
       if(!buffer||performance.now()-now>240||document.hidden||tx||me.away||silent(me)||me.mode!=="open")return;
       const source=audio.createBufferSource(), gain=audio.createGain();
       source.buffer=buffer;
       source.playbackRate.value=finale ? .82 : 1+Math.random()*.09;
       gain.gain.value=.5*level/100*duck*(gap<350 ? .58 : 1);
       source.connect(gain).connect(audio.destination);
       if(activeFire){
         activeFire.gain.gain.setTargetAtTime(0,audio.currentTime,.018);
         activeFire.source.stop(audio.currentTime+.08);
       }
       activeFire={source,gain};
       source.onended=()=>{if(activeFire?.source===source)activeFire=null};
       source.start();
     });
     return;
   }
   playAirCue(audio,id,.16*level/100*duck*(gap<350 ? .58 : 1),.967+Math.random()*.066);
 }};
}
