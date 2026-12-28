import { label } from "./state";
import { dom, group } from "./dom";
import "./UpdateNotice.css";

import { t } from "./locale";
import { signal, watch } from "./signals";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";

let checkId=0;
const card=signal<HTMLDialogElement>();
watch(card, node=>{ if(node?.isConnected && !node.open) node.showModal() });
function dismiss(){
  if(busy.value)return;
  checkId++;
  dismissed=available.value;
  message.value="";
  card.value?.close();
}
const available = signal("");
const message = signal("");
const busy = signal(false);
let dismissed = "";

function show(version: string) {
  if (busy.value || !/^\d+\.\d+\.\d+$/.test(version)) return;
  available.value = version;
  message.value = t(
    "При установке приложение перезапустится. Если ты хост, связь прервётся.",
    "Installing will restart the app. If you host the office, connections will be interrupted.",
  );
}
async function check() {
  if (busy.value) return;
  const id=++checkId;
  dismissed = "";
  available.value = "";
  message.value = t("Проверяю обновления…", "Checking for updates…");
  try {
    const version = await invoke<string | null | { preview: true; version: string | null }>("check_update");
    if (id!==checkId) return;
    if (version && typeof version === "object" && version.preview) {
      message.value = version.version
        ? t("Доступна версия ", "Version ") + version.version +
          t(". Установить её можно в основном приложении Бипово.", " is available. Install it from the main Bipovo app.")
        : t("Новых опубликованных версий нет.", "No newer releases are available.");
    } else if (typeof version === "string" && version) show(version);
    else message.value = t("Установлена последняя версия.", "You have the latest version.");
  } catch {
    if(id!==checkId)return;
    message.value = t(
      "Не удалось проверить обновления. Попробуй позже.",
      "Could not check for updates. Try again later.",
    );
  }
}
async function install() {
  if (!available.value || busy.value) return;
  busy.value = true;
  message.value = t("Скачиваю обновление и проверяю подпись…", "Downloading update and verifying signature…");
  try {
    await invoke("install_update", { version: available.value });
    message.value = t("Запускаю установку…", "Starting installation…");
  } catch {
    message.value = t(
      "Не удалось установить обновление. Проверь доступность новой версии.",
      "Could not install the update. Check that the new version is available.",
    );
    busy.value = false;
  }
}
if (label === "main") {
  window.addEventListener("bipovo-check", check);
  void listen<string>("bipovo-update", ({ payload }) => {
    if (payload !== dismissed) show(payload);
  });
}

export default function UpdateNotice() {
  return (
    <>
      {message.value ? (
        <dialog ref={card} class="update-card" aria-labelledby="updateTitle" oncancel={(event: Event)=>{event.preventDefault();dismiss()}}>
          <strong id="updateTitle">
            {available.value
              ? t("Доступно Бипово ", "Bipovo update available ") + available.value
              : t("Обновления Бипово", "Bipovo updates")}
          </strong>
          <p role="status">{message.value}</p>
          {!busy.value ? (
            <div>
              {available.value ? (
                <button
                  onclick={() => {
                    install();
                  }}
                >
                  {t("Установить", "Install")}
                </button>
              ) : null}
              <button
                onclick={dismiss}
              >
                {available.value ? t("Позже", "Later") : t("Закрыть", "Close")}
              </button>
            </div>
          ) : null}
        </dialog>
      ) : null}
    </>
  );
}
