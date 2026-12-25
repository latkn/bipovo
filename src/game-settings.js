const word=(ru,en)=>document.documentElement.lang==="en"?en:ru;
const buildVersion="__VERSION__";
function prefs(){
  const personal=model.villageMode==="today"?word("До завтра без пауз","Off until tomorrow"):
    restMode==="quiet"?word("Общаюсь","Just chatting"):word("Работаю","Working");
  show(word("Настройки","Settings"),'<div class="gamePrefs">'+
    action("myBip","widget",word("Мой Бип","My Bip"),me.name)+
    action("sound","audio",word("Общение","Voice chat"),word("Рация, микрофон и динамики","Radio, microphone and speakers"))+
    action("myDay","time",word("Работа и отдых","Work and rest"),personal+" · "+model.title)+
    action("atmosphere","room",word("Атмосфера","Atmosphere"),word("Погода, свет и музыка","Weather, lighting and music"))+
    action("tones","audio",word("Звуки","Sounds"),word("Предметы, реакции и сигналы","Items, reactions and alerts"))+
    action("manage","room",word("Избы и доступ","Cabins and access"),word("Приглашения и связь","Invites and connection"))+
    action("appPrefs","gear",word("Приложение","Application"),word("Клавиши, язык и обновления","Shortcuts, language and updates"))+
    action("aboutBip","downloadGrid",word("Об игре","About"),"Бипово "+buildVersion)+"</div>");
}
function gameSetting(op){
  const open=(title,body)=>show(title,body,"settings");
  switch(op){
    case "myBip":
      open(word("Мой Бип","My Bip"),caseEditor()+action("person:0","widget",me.name,word("Изменить статус","Change status")));
      $("caseColor").oninput=e=>paintCase(e.target.value);
      $("resetCase").onclick=()=>paintCase("#ffbb79");
      break;
    case "myDay":today();break;
    case "atmosphere":{
      open(word("Атмосфера","Atmosphere"),'<div id="atmosphere"></div><label class="awayOption">'+word("Музыка в деревне","Village music")+'<input id="tunePref" type="checkbox"></label><label class="awayOption">'+word("Экономить ресурсы","Save resources")+'<input id="economy" type="checkbox"></label>');
      window.dispatchEvent(new Event("bipovo-atmosphere"));
      const tune=$("tunePref"),effects=$("atmosphere").querySelector(".visualSwitch");
      tune.checked=localStorage.getItem("bipovo.tune")!=="off";
      tune.onchange=()=>localStorage.setItem("bipovo.tune",tune.checked?"on":"off");
      const eco=$("economy");
      eco.disabled=!effects;
      if(effects){
        eco.checked=!effects.checked;
        effects.onchange=()=>eco.checked=!effects.checked;
        eco.onchange=()=>{if(eco.checked===effects.checked)effects.click()};
      }
      break;
    }
    case "tones":open(word("Звуки","Sounds"),'<div id="toneAnchor"></div>');break;
    case "appPrefs":{
      open(word("Приложение","Application"),
        action("widgetSize","widget",word("Размер виджета","Widget size"),sizes[sizeMode])+
        action("desktop","gear",word("Системные настройки","System settings"),word("Автозапуск, расписание и язык","Startup, schedule and language"))+
        action("checkUpdates","downloadGrid",word("Проверить обновления","Check for updates"),"Бипово "+buildVersion)+
        action("diagnostics","downloadGrid",word("Диагностика","Diagnostics"),word("Журнал ошибок на этом устройстве","Local error log")));
      bindShortcut();
      break;
    }
    case "aboutBip":open("Бипово "+buildVersion,
      action("guide","room",word("Знакомство с Бипово","Meet Bipovo"),word("Изба, рация и деревня","Cabin, radio and village"))+
      '<p class="modeHint">'+word("В этой версии появились интерактивные избы, фотопринтер, рисунки на стикерах и новые реакции.","This version adds interactive cabins, photo printing, drawings on notes and new reactions.")+"</p>");break;
    default:return false;
  }
  return true;
}
