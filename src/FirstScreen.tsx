import { dom, group, type Child } from "./dom";

import { lang, setLanguage } from "./locale";
import { brand, atlasTitle, subtitle, starsSVG, landSVG } from "./village.js";
import logo from "../preview/bipovo.svg";

export default function FirstScreen({
  menu,
  atlas,
  children,
}: {
  menu: boolean;
  atlas?: boolean;
  children?: Child;
}) {
  return (
    <>
      <div id="prologue" data-stage={atlas ? "atlas" : menu ? "menu" : "form"}>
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
        <div art={starsSVG} />
        <div class="gameStage">
          {menu ? (
            <>
              <h1>
                <img src={logo} alt="" />
                <span art={atlas ? atlasTitle : brand} />
              </h1>
              {!atlas ? <p class="tagline" art={subtitle} /> : null}
            </>
          ) : null}
          {!atlas ? <div class={menu ? "townArt" : "farTown"} art={landSVG} /> : null}
          {children}
        </div>
      </div>
    </>
  );
}
