// Runs in the main cabin only. Tutorial inputs never call press(), send() or getUserMedia().
function cabinGuide(replay=false) {
  if(widgetOnly||restOnly||!model||$("bipGuide"))return;
  const first=localStorage.getItem("bipovo.firstTrip")==="yes";
  if(!first&&!replay&&!model.createdVillage)return;
  const en=document.documentElement.lang==="en";
  const tr=(ru,eng)=>en?eng:ru;
  const guide=document.createElement("dialog");
  guide.id="bipGuide";
  guide.setAttribute("aria-labelledby","bipGuideTitle");
  document.body.append(guide);
  guide.addEventListener("close",()=>guide.remove(),{once:true});
  const stops=[];
  if(model.createdVillage&&!replay)stops.push("invite");
  if(first||replay)stops.push("home","radio","mood","map");
  let page=0,placed=false;
  const hut=(color)=>'<svg viewBox="0 0 52 38" shape-rendering="crispEdges" aria-hidden="true"><path fill="#231d36" d="M37 1h6v12h4v4h3v4h-5v15H7V21H2v-4h3v-4h4V9h5V5h24z"/><path fill="#a45850" d="M9 19h34v15H9z"/><path fill="#733d46" d="M9 22h34v2H9zm0 6h34v2H9z"/><path fill="'+color+'" d="M5 17h3v-4h4V9h5V6h18v3h5v4h4v4h3v2H5z"/><path fill="#fff0bd" d="M16 5h20v3H16zm-4 4h28v2H12z"/><path fill="#472e43" d="M22 22h8v13h-8z"/><path fill="#ffda77" d="M12 23h7v7h-7zm21 0h7v7h-7zm-6 5h2v2h-2z"/><path fill="#fff3dc" d="M4 35h44v2H4z"/></svg>';
  function lesson(){
    const chest=document.querySelector(".deskTray .chest")?.innerHTML || '<svg class="toy" viewBox="0 0 40 32" shape-rendering="crispEdges"><path fill="#38233c" d="M2 9h4V5h28v4h4v21H2z"/><path fill="#be684b" d="M5 10h30v17H5z"/><path fill="#ffbf68" d="M8 7h3v20H8zm21 0h3v20h-3zM4 15h32v3H4zm13-1h6v8h-6z"/></svg>';
    return '<div class="practiceDesk"><button id="practiceChest" aria-label="'+tr("Открыть сундук","Open chest")+'">'+chest+'</button><div id="chestTray" hidden><svg viewBox="0 0 24 20"><path fill="#482c49" d="M2 4h20v10h-5v4H2z"/><path fill="#fff1bc" d="M4 5h12v11H4zm13 1h4v6h-4z"/><path fill="#985746" d="M5 6h10v3H5zm12 2h2v2h-2z"/></svg><button id="duckHandle" aria-label="'+tr("Утёнок","Duckling")+'"><span class="practiceDuck"><svg viewBox="0 0 24 20" shape-rendering="crispEdges" aria-hidden="true"><path fill="#522e43" d="M2 9h8V2h10v4h4v5h-5v5h-3v2H4v-3H2z"/><path fill="#ffcf4c" d="M3 10h8V3h8v7h-2v5h-2v1H5v-2H3z"/><path fill="#ff9046" d="M18 7h5v3h-5zM6 11h7v3H6z"/><path fill="#322135" d="M15 5h2v2h-2z"/></svg></span></button><svg viewBox="0 0 24 20"><path fill="#32645c" d="M5 9V4h3v3h2V1h4v7h2V4h3v7H5z"/><path fill="#89c980" d="M11 2h2v7h-2zM6 4h2v4H6z"/><path fill="#d4764c" d="M5 10h14v4h-2v5H7v-5H5z"/><path fill="#ffc16b" d="M5 10h14v2H5z"/></svg></div><div id="duckSpot" aria-hidden="true"></div></div>';
  }
  function bindChest(){
    const chest=$("practiceChest"),tray=$("chestTray"),key=$("duckHandle"),spot=$("duckSpot"),duck=key.querySelector(".practiceDuck");
    const desk=chest.parentElement,line=guide.querySelector(".guideWords p"),initial=line.textContent;
    chest.setAttribute("aria-expanded","false");
    chest.onclick=()=>{
      tray.hidden=!tray.hidden;
      chest.setAttribute("aria-expanded",String(!tray.hidden));
      line.textContent=tray.hidden?initial:tr("Перетащи утёнка на стол справа.","Drag the duck onto the table on the right.");
      window.playCabinEffect?.("chest");
    };
    let drag;
    const finish=(silent=false)=>{
      placed=true;drag=null;
      desk.classList.add("unpacked");
      duck.style.transform="";
      spot.append(duck);
      tray.hidden=true;chest.disabled=true;chest.setAttribute("aria-expanded","false");
      $("guideNext").hidden=false;
      guide.querySelector(".guideWords p").textContent=tr("Кря! Теперь утёнок живёт на столе.","Quack! Now the duck lives on your desk.");

    };
    if(placed){finish(true);return}
    $("guideNext").hidden=true;
    key.onpointerdown=e=>{
      if(!e.isPrimary||e.button!==0)return;
      key.setPointerCapture(e.pointerId);
      drag={x:e.clientX,y:e.clientY};
      desk.classList.add("pulling");
    };
    key.onpointermove=e=>{
      if(!drag)return;
      duck.style.transform="translate("+(e.clientX-drag.x)+"px,"+(e.clientY-drag.y)+"px)";
    };
    key.onlostpointercapture=key.onpointercancel=()=>{
      drag=null;desk.classList.remove("pulling");duck.style.transform="";
    };
    key.onpointerup=e=>{
      if(!drag)return;
      const moved=Math.hypot(e.clientX-drag.x,e.clientY-drag.y)>6;
      const box=desk.getBoundingClientRect();
      if(moved && (e.clientX>box.left+box.width*.50&&e.clientX<=box.right&&e.clientY>=box.top&&e.clientY<=box.bottom))finish();
    };
    key.onclick=e=>{if(e.detail===0&&!placed)finish()};
  }
  let stopLesson;
  guide.addEventListener("close",()=>stopLesson?.(),{once:true});
  function paint(){
    stopLesson?.();stopLesson=null;
    const step=stops[page];
    const host=step==="invite",radio=step==="radio",mood=step==="mood",map=step==="map";
    const single=rooms.length===1;
    const build=single&&model.canCreate;
    const example=tr("Всем привет! Как день?","Hi everyone! How’s your day?");
    const proposed=tr("Новая изба","New cabin");
    const places=[rooms[me.room]||rooms[0],rooms.find((_,i)=>i!==me.room)||proposed];
    const title=host?tr("Деревня готова!","Your village is ready!"):
      mood?tr("Чем занимаешься?","What are you up to?"):
      radio?tr("Как говорить по рации?","How do I talk?"):
      map?(build?tr("Построим ещё избу?","Build another cabin?"):tr("На улицу!","Let’s step outside!")):tr("Вот и твоя изба!","Here’s your cabin!");
    const line=host?tr("Скопируй приглашение и отправь его в чат.","Copy the invitation and share it in a chat."):
      mood?tr("Выбери значок. Твой статус появится над Бипом.","Pick an icon. Your status will appear above your Bip."):
      radio?tr("Зажми «В эфир», подожди миг и скажи «"+example+"» Потом отпусти кнопку.","Hold Talk, wait a moment and say “"+example+"” Then release the button."):
      map?(build?tr("В каждой избе свой разговор. Построй ещё одну, чтобы поболтать отдельно.","Each cabin has its own conversation. Build another one for a separate chat."):
        single?tr("Нажми на дверь, чтобы вернуться в избу.","Click the door to go back inside."):tr("В каждой избе свой разговор. Нажми на дверь, чтобы заглянуть в гости.","Each cabin has its own conversation. Click a door to visit.")):
      tr("А это твой сундук. Открой его!","And here’s your chest. Open it!");
    const note=host?tr("Приглашение действует сутки. Оставь Бипово запущенным.","The link lasts 24 hours. Keep Bipovo running."):
      mood?tr("Наведи на облачко, чтобы прочитать статус. В избе нажми на него, чтобы сменить.","Hover to read the status. Click the bubble in the cabin to change it."):
      radio?tr("Здесь микрофон выключен. В избе разреши доступ при первом запросе. Тебя слышно, пока держишь кнопку.","Practice is silent. Allow mic access when asked in the cabin. Others hear you only while you hold Talk."):"";
    guide.innerHTML='<div class="guideTalk"><div class="guideBip" aria-hidden="true">'+computer({...me,mode:"open",away:false,onBreak:false})+'</div>'+
      '<div class="guideWords"><h2 id="bipGuideTitle">'+title+'</h2><p>'+line+'</p></div></div>'+
      (step==="home"?lesson():"")+
      (map?'<button id="guideStreet">'+hut("#eb8152")+'<span>··· ➜</span>'+hut("#54b3a5")+'</button>':"")+
      (host?'<div class="guideLetter"><textarea readonly rows="5" id="guideLink" aria-label="'+tr("Приглашение","Invitation")+'" placeholder="'+tr("Готовлю ссылку…","Getting a link…")+'"></textarea><button id="guideCopy"></button></div>':"")+
      (mood?'<div id="guideMoods"></div>':"")+
      (radio?'<button id="guideTalkKey">'+icon("mic")+'<span></span></button>':"")+
      (note?'<p class="guideNote">'+note+'</p>':'')+'<div class="guideActions">'+
      (page>0?'<button id="guidePrev">'+tr("Назад","Back")+'</button>':"")+
      (page<stops.length-1||map?'<button id="guideSkip">'+(map?tr("Останусь здесь","Stay here"):tr("Пропустить","Skip"))+'</button>':"")+
      '<button id="guideNext">'+(map?build?tr("На стройку!","Let’s build!"):tr("Открыть деревню","Open village"):page===stops.length-1?tr("В избу","Enter cabin"):host?tr("Осмотреться","Look around"):radio?tr("Мой статус","My status"):mood?tr("А что за окном?","What’s outside?"):tr("Как говорить?","How do I talk?"))+'</button></div>';
    if(step==="home")bindChest();
    if(mood){
      const face=guide.querySelector(".guideBip"),tray=$("guideMoods");
      const choices=["☕","🎨","🐈","💻","💬"];
      const label=document.createElement("span");
      label.className="mood";
      label.tabIndex=0;
      label.setAttribute("role","status");
      face.removeAttribute("aria-hidden");
      face.prepend(label);
      const apply=document.createElement("button");
      apply.id="guideApplyMood";
      function preview(key){
        const text=presets.get(key);
        label.innerHTML='<span>'+badge(key,"retro")+esc(text)+'</span>';
        label.setAttribute("aria-label",text);
        for(const button of tray.querySelectorAll("[data-mood]"))
          button.setAttribute("aria-pressed",String(button.dataset.mood===key));
        apply.disabled=me.emoji===key&&me.text===text&&me.pack==="retro";
        apply.textContent=apply.disabled?tr("✓ Видно в избе","✓ Shared"):tr("Показать в избе","Show in cabin");
        apply.onclick=()=>{
          if(me.emoji!==key)countChoice(key);
          Object.assign(me,{emoji:key,text,pack:"retro"});
          sendProfile({keepMuted:true});
          draw();
          preview(key);
        };
      }
      for(const key of choices){
        const button=document.createElement("button");
        button.dataset.mood=key;
        button.title=presets.get(key);
        button.setAttribute("aria-label",button.title);
        button.innerHTML=badge(key,"retro");
        button.onclick=()=>preview(key);
        tray.append(button);
      }
      tray.append(apply);
      preview(choices.includes(me.emoji)?me.emoji:choices[0]);
    }
    if(map){
      $("guideStreet").setAttribute("aria-label",tr("На карту","Open map"));
      if(build||!single){
        const street=$("guideStreet");
        const visitor=document.createElement("i");
        visitor.innerHTML=computer({...me,mode:"open",away:false,onBreak:false});
        street.querySelector("span").replaceChildren(visitor);
        street.querySelectorAll(":scope > svg").forEach((house,index)=>{
          const label=document.createElement("b");
          label.textContent=(build&&index===1?"+ ":"")+places[index];
          house.replaceWith(label);
          label.prepend(house);
        });
      }
      if(single&&!build)$("guideStreet").innerHTML=hut("#eb8152");
      $("guideStreet").onclick=()=>$("guideNext").click();
    }
    if(host){
      const input=$("guideLink"),copy=$("guideCopy");
      guide.updateInvite=()=>{
        const message=model.invite ? [
          tr("Приглашаю тебя в Бипово!","Come join me in Bipovo!"),
          "",
          tr("Сначала скачай и установи Бипово","First, download and install Bipovo")+" → https://latkn.github.io/bipovo/",
          "",
          tr("Затем открой приложение, выбери «Меня пригласили» и вставь этот код, чтобы попасть в нашу деревню 👇","Then open the app, choose “Join by invite” and paste this code to join our village 👇"),
          model.invite
        ].join("\n") : "";
        if(message && input.value===message)return;
        input.value=message;
        input.rows=message?10:5;
        copy.textContent=input.value?tr("Скопировать","Copy"):tr("Получить ссылку","Get link");
      };
      guide.updateInvite();
      copy.onclick=async()=>{
        if(!input.value){bridge("invite");return}
        input.select();
        try{
          if(!document.execCommand("copy"))await navigator.clipboard.writeText(input.value);
          copy.textContent=tr("Скопировано!","Copied!");
        } catch {copy.textContent=tr("Выделено","Selected")}
      };
    }else guide.updateInvite=null;
    if(radio){
      const button=$("guideTalkKey"),label=button.querySelector("span");
      label.textContent=tr("Удерживай · В эфир","Hold to talk");
      const face=guide.querySelector(".guideBip"),idle=face.innerHTML;
      let wave,delay;
      const speak=()=>{
        if(wave||delay)return;
        button.classList.add("practice");
        label.textContent=tr("Миг тишины…","Wait a beat…");
        delay=setTimeout(()=>{
          delay=null;
          face.innerHTML=computer({...me,id:"guide-voice",speaking:true,away:false,mode:"open",onBreak:false});
          const levels=[.06,.18,.47,.29,.12,.02,.08,.32,.49,.11,.21,.03,.02,.07];
          let n=0;
          const pulse=()=>paintVoice("guide-voice",levels[n++%levels.length]);
          pulse();
          wave=setInterval(pulse,72);
          label.textContent=example;
        },350);
      };
      const stop=()=>{
        if(!button.classList.contains("practice"))return;
        const short=!!delay;
        clearTimeout(delay);delay=null;
        clearInterval(wave);wave=null;
        paintVoice("guide-voice",0);
        face.innerHTML=idle;
        button.classList.remove("practice");
        label.textContent=short?tr("Подержи чуть дольше","Hold a little longer"):tr("Получилось! Ещё раз?","Got it! Again?");
      };
      stopLesson=stop;
      button.onpointerdown=e=>{
        if(e.button!==0)return;
        button.setPointerCapture(e.pointerId);
        speak();
      };
      button.onpointerup=button.onlostpointercapture=button.onpointercancel=button.onblur=stop;
      button.onkeydown=e=>{if(e.key===" "||e.key==="Enter"){e.preventDefault();speak()}};
      button.onkeyup=stop;
    }
    if($("guidePrev"))$("guidePrev").onclick=()=>{page--;paint()};
    if($("guideSkip"))$("guideSkip").onclick=()=>guide.close();
    $("guideNext").onclick=()=>{
      if(++page<stops.length){paint();return}
      guide.close();
      if(map){$("village").click();if(build)$("buildCabin").focus();}
    };
    if(!guide.open)guide.showModal();
    (radio?$("guideTalkKey"):host?$("guideCopy"):step==="home"&&!placed?$("practiceChest"):$("guideNext")).focus({preventScroll:true});
  }
  paint();
  if(first)localStorage.removeItem("bipovo.firstTrip");
}
