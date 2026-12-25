import { dom, group } from "./dom";
import { signal } from "./signals";
import { act, state, t } from "./state";
import { landSVG } from "./village.js";
import "./Welcome.css";

export const firstTrip = signal(localStorage.getItem("bipovo.firstTrip") === "yes");
const shells = ["#ffbb79","#87e6bf","#d0a6ff","#8fceff","#ff9caa"];
const shell = signal(Math.max(0,shells.indexOf(localStorage.getItem("efir.case") || "")));
const saving = signal(false);

// Small portrait of the player's machine. Its case follows the player into the cabin.
function portrait(color: string) {
  return `<svg viewBox="0 0 64 58" shape-rendering="crispEdges" aria-hidden="true">
  <path fill="#1e1936" d="M5 51h54v5H5zM10 4h44v3h3v34h-3v3H10v-3H7V7h3z"/>
  <path fill="${color}" d="M11 6h42v3h2v30h-2v3H11v-3H9V9h2z"/>
  <path fill="#fff3ca" d="M11 6h42v2H11zM9 9h2v26H9z"/>
  <path fill="#2f183c" opacity=".27" d="M53 10h2v29h-2zm-42 29h42v3H11z"/>
  <path fill="#19273a" d="M15 11h34v2h2v18h-2v2H15v-2h-2V13h2z"/>
  <path fill="#2c4551" d="M16 13h32v17H16z"/>
  <path fill="#4a676e" d="M16 13h15v1H16zM16 14h2v5h-2z"/>
  <path class="helloEyes" fill="#adffdf" d="M23 18h3v5h-3zm15 0h3v5h-3z"/>
  <path fill="#adffdf" d="M28 24h2v2h4v-2h2v3h-2v1h-4v-1h-2z"/>
  <path fill="#ffaba3" d="M20 24h5v2h-5zm19 0h5v2h-5z"/>
  <path fill="#372738" d="M15 35h2v3h-2zm4 0h2v3h-2zm4 0h2v3h-2zm21 0h6v4h-6zM17 44h30v3H17z"/>
  <path fill="#7cffb2" d="M45 36h4v2h-4z"/>
  <path fill="#211935" d="M11 46h42v3h3v7H8v-7h3z"/>
  <path fill="#ffebbc" d="M12 48h40v2h2v4H10v-4h2z"/>
  <path stroke="#b37c66" stroke-width="2" stroke-dasharray="3 1" d="M14 50h36m-38 3h12m16 0h12"/>
  <path fill="#ffc863" d="M59 1h2v3h3v2h-3v3h-2V6h-3V4h3zM2 14h2v2h2v2H4v2H2v-2H0v-2h2z"/>
  </svg>`;
}

const focus = signal(-1);
export function Crossroads({go}:{go:(choice:"host"|"guest"|"solo")=>void}) {
  const doors=[
    t("Создать деревню","Create village"),
    t("Меня пригласили","Join by invite"),
    t("Побыть одному","My own cabin")
  ];
  return <>
    <div class="firstRoad">
      <div art={landSVG}/>
      {(["host","guest","solo"] as const).map((path,i)=>
        <button class="firstDoor" data-door={path} aria-describedby="bipLine"
          onmouseenter={()=>focus.value=i} onmouseleave={()=>focus.value=-1}
          onfocus={()=>focus.value=i} onblur={()=>focus.value=-1}
          onclick={()=>{focus.value=-1;go(path)}}>
          <span>{doors[i]}</span>
        </button>)}
      <road-cat role="button" tabindex="0" aria-label={t("Погладить кота","Pet the cat")}/>
    </div>
    <Welcome askBreaks={false}/>
  </>;
}

export function Welcome({askBreaks}:{askBreaks:boolean}) {
  const hints=[
    t("В каждой избе свой разговор. Создай деревню и получи ссылку для приглашения.","Each cabin has its own conversation. Create a village to get an invite link."),
    t("Вставь ссылку от хозяина деревни. При входе микрофон выключен.","Paste the host’s link. Your mic is off when you join."),
    t("Здесь будет твоя личная изба. Можно расставить вещи и попробовать таймер без подключения к другим.","A private cabin just for you. Arrange the table and try the timer on your own.")
  ];
  return <div class="helloScene">
    {askBreaks?<button class="helloFriend" aria-label={t("Сменить цвет компьютера","Change computer color")} onclick={()=>{
      shell.value=(shell.value+1)%shells.length;
      localStorage.setItem("efir.case",shells[shell.value]);
    }}>
      <span art={portrait(shells[shell.value])}/>
      <small>{t("Сменить цвет","Change color")}</small>
    </button>:<div class="helloFriend" aria-hidden="true"><span art={portrait(shells[shell.value])}/></div>}
    <div class="helloLine" aria-live="polite">
      <strong>{askBreaks?t("Привет! Я твой Бип.","Hi! I’m your Bip."):t("Куда пойдём?","Where shall we go?")}</strong>
      <p id="bipLine">{askBreaks?t("Здесь можно поболтать без созвона в календаре. А за работой я напомню передохнуть, чтобы не переутомиться.","Drop in for a chat without scheduling a call. I can remind you to rest while you work."):
        hints[focus.value] ?? t("Можно создать свою деревню, зайти по приглашению или осмотреться в одиночку.","Start a village, join by invitation or explore on your own.")}</p>
    </div>
  </div>;
}

async function choose(work:boolean) {
  if (saving.value || !state.value) return;
  saving.value=true;
  const cfg=structuredClone(state.value.cfg);
  cfg.choose_breaks=false;
  cfg.mode=work?"studio":"quiet";
  cfg.enabled=[false,work,false];
  cfg.warn=10;
  cfg.every[1]=2700;
  cfg.duration[1]=300;
  try {
    if(await act("config",cfg)){
      localStorage.setItem("bipovo.defaultRhythm",work?"work":"chat");
      firstTrip.value=true;
      localStorage.setItem("bipovo.firstTrip","yes");
    }
  } finally { saving.value=false; }
}

function activity(work:boolean) {
  const prop=work
    ? '<g class="typing"><path fill="#342441" d="M37 24h18v13H37z"/><path fill="#fff1bc" d="M39 26h14v9H39z"/><path fill="#895261" d="M41 28h10v2H41zm0 4h6v1h-6z"/></g>'
    : '<path fill="#853f43" d="M36 25h19v8h-5v4H36z"/><path fill="#fff7d4" d="M37 26h12v9H37zm13 1h3v4h-3z"/><path fill="#9e5341" d="M39 27h8v2h-8z"/><path class="steam" fill="#fff2df" d="M39 18h2v5h-2zm5-3h2v6h-2z"/>';
  return '<svg viewBox="0 0 60 44" shape-rendering="crispEdges" aria-hidden="true"><path fill="#502d46" d="M2 36h56v6H2z"/><path fill="#ad6051" d="M2 36h56v3H2z"/><g transform="translate(0 3) scale(.585)">'+portrait(shells[shell.value]).replace('viewBox=', 'width="64" height="58" viewBox=')+'</g>'+prop+'</svg>';
}

export function BreakChoice(){
  return <>
    <div class="startButtons">
      <button class="aquaKey" disabled={saving.value} onclick={()=>choose(false)}>
        <span art={activity(false)}/>{t("Общаюсь","Just chatting")}
        <small>{t("Болтаем без напоминаний","Chat without reminders")}</small>
      </button>
      <button class="mainKey" disabled={saving.value} onclick={()=>choose(true)}>
        <span art={activity(true)}/>{t("Работаю","Working")}
        <small>{t("45 минут дела, 5 минут отдыха","45 minutes on, 5 minutes off")}</small>
      </button>
    </div>
    <p class="helloHint">{t("Выбери свой ритм. В каждой деревне он может быть разным.","How will we spend our time? Pick a rhythm for each village.")}</p>
  </>;
}
