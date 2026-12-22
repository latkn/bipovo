import { dom, group } from "./dom";
import "./Settings.css";

import { signal, watch } from "./signals";
import { lang, setLanguage } from "./locale";
import { cfg, act, t, call, error, page, type Config } from "./state";
const selectedLanguage = signal<string>(lang);
const c = signal<Config>(JSON.parse(JSON.stringify(cfg.value))),
  auto = signal<boolean>();
const panel = signal<HTMLDialogElement>();
watch(panel, async (dialog) => {
  if (!dialog) return;
  selectedLanguage.value = lang;
  c.value = structuredClone(cfg.value);
  dialog.showModal();
  try {
    auto.value = await call<boolean>("auto");
  } catch (x) {
    error.value = String(x);
  }
});
async function toggle() {
  try {
    auto.value = await call<boolean>("auto", !auto.value);
  } catch (x) {
    error.value = String(x);
  }
}
const time = (n: number) =>
  String(Math.floor(n / 60)).padStart(2, "0") + ":" + String(n % 60).padStart(2, "0");
function minute(event: Event) {
  const [h, m] = (event.target as HTMLInputElement).value.split(":").map(Number);
  return h * 60 + m;
}
async function save() {
  const { schedule, start, end, tips, stats } = c.value;
  if (
    await act("config", { ...cfg.value, schedule, start, end, tips, stats, lang: selectedLanguage.value })
  ) {
    await setLanguage(selectedLanguage.value);
    page.value = "office";
  }
}

export default function Settings() {
  return (
    <>
      <dialog
        ref={panel}
        class="systemPrefs"
        aria-labelledby="prefsTitle"
        oncancel={(event) => {
          event.preventDefault();
          page.value = "office";
        }}
      >
        <form
          onsubmit={(event) => {
            event.preventDefault();
            save();
          }}
        >
          <h2 id="prefsTitle">{t("Приложение", "Application")}</h2>
          <label>
            <input
              type="checkbox"
              checked={c.value.schedule}
              oninput={(event) => {
                c.value = { ...c.value, schedule: (event.currentTarget as HTMLInputElement).checked };
              }}
            />
            {t("Рабочий день", "Workday")}
            <span />
            <input
              required={true}
              type="time"
              value={time(c.value.start)}
              onchange={(event) => {
                c.value = { ...c.value, start: minute(event) };
              }}
            />
            <input
              required={true}
              type="time"
              value={time(c.value.end)}
              onchange={(event) => {
                c.value = { ...c.value, end: minute(event) };
              }}
            />
          </label>
          <label>
            {t("Язык", "Language")}
            <select
              value={selectedLanguage.value}
              oninput={(event) => {
                selectedLanguage.value = (event.currentTarget as HTMLSelectElement).value;
              }}
            >
              <option value="ru">{"Русский"}</option>
              <option value="en">{"English"}</option>
            </select>
          </label>
          <label>
            <input
              type="checkbox"
              checked={c.value.tips}
              oninput={(event) => {
                c.value = { ...c.value, tips: (event.currentTarget as HTMLInputElement).checked };
              }}
            />
            {t("Советы во время отдыха", "Break tips")}
          </label>
          <label>
            <input
              type="checkbox"
              checked={c.value.stats}
              oninput={(event) => {
                c.value = { ...c.value, stats: (event.currentTarget as HTMLInputElement).checked };
              }}
            />
            {t("Сохранять статистику на устройстве", "Save statistics locally")}
          </label>
          {auto.value !== undefined ? (
            <label>
              <input
                type="checkbox"
                checked={auto.value}
                onchange={() => {
                  toggle();
                }}
              />
              {t("Автозапуск в трее · применяется сразу", "Launch in tray · applies immediately")}
            </label>
          ) : null}
          <div class="sticky row">
            <button class="primary">{t("Сохранить", "Save")}</button>
            <button
              type="button"
              onclick={() => {
                page.value = "office";
              }}
            >
              {t("Отмена", "Cancel")}
            </button>
          </div>
        </form>
      </dialog>
    </>
  );
}
