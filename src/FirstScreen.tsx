import { dom, group, type Child } from "./dom";

import { lang, setLanguage } from "./locale";
import { brand, atlasTitle, starsSVG, landSVG } from "./village.js";
import { t } from "./state";
import logo from "../preview/bipovo.svg";
import "./road-cat";


export default function FirstScreen({
  menu,
  atlas,
  villageCount,
  welcome,
  crossroads,
  children,
}: {
  menu: boolean;
  atlas?: boolean;
  villageCount?: number;
  welcome?: boolean;
  crossroads?: boolean;
  children?: Child;
}) {
  return (
    <>
      <div id="prologue" data-stage={welcome ? "welcome" : atlas ? "atlas" : menu ? "menu" : "form"}>
        {menu ? (
          <button
            class="change-language"
            onclick={() => {
              setLanguage(lang === "ru" ? "en" : "ru");
            }}
          >
            {lang === "ru" ? "English" : "Русский"}
          </button>
        ) : null}
        <div class={localStorage.getItem("bipovo.visuals.v1")==="off"?"stillSky":"menuSky"} art={starsSVG} />
        <div class="gameStage">
          {menu ? (
            <>
              <h1>
                <img src={logo} alt="" />
                <span art={atlas || (menu && !welcome) ? atlasTitle : brand} />
                {atlas && !welcome ? <b class="villageTotal">{villageCount}</b> : null}
              </h1>
            </>
          ) : null}
          {menu && !welcome && !atlas ? <p class="emptyAtlas">{t("Здесь появятся деревни, которые ты создашь или куда тебя пригласят.", "Villages you create or join will appear here.")}</p> : !atlas && !crossroads ? <div class={welcome ? "welcomeTown" : "farTown"} art={landSVG} /> : null}
          {children}
          {menu && !crossroads ? <road-cat role="button" tabindex="0" aria-label={t("Погладить кота","Pet the cat")}/> : null}
        </div>
      </div>
    </>
  );
}
