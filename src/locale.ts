import { invoke, isTauri } from "@tauri-apps/api/core";

type Language = "ru" | "en";
export let lang: Language = "ru";
export const t = (ru: string, en: string) => lang === "en" ? en : ru;

export async function initializeLanguage() {
  const preferred = isTauri()
    ? await invoke<Language>("get_language").catch(() => undefined)
    : localStorage.getItem("bipovo.language") ?? navigator.language.split("-")[0];
  lang = preferred === "en" ? "en" : "ru";
  document.documentElement.lang = lang;
  document.title = t("Бипово", "Bipovo");
}

export async function setLanguage(next: string) {
  if ((next !== "en" && next !== "ru") || next === lang) return;
  if (isTauri()) await invoke("set_language", { language: next });
  localStorage.setItem("bipovo.language",next);
  window.location.reload();
}

window.addEventListener("storage", event => {
  if (event.key === "bipovo.language" && event.newValue !== lang &&
      (event.newValue === "ru" || event.newValue === "en")) location.reload();
});

// Keep server messages intact on the wire. Localize only known errors.
const errors = new Map<string,string>([
  ["Тихо позвать можно раз в минуту", "You can send a silent nudge once a minute"],
  ["Коллега сейчас недоступен", "This person is unavailable right now"],
  [
    "Восстановить офис может только владелец",
    "Only the owner can restore the village"
  ],
  [
    "Выбери другое название до 48 знаков",
    "Choose a different name up to 48 characters"
  ],
  [
    "Выбери коллегу",
    "Choose a teammate"
  ],
  [
    "Действие недоступно",
    "Action unavailable"
  ],
  [
    "Заполни имя и название",
    "Enter your name and village name"
  ],
  [
    "Канал недоступен",
    "Channel unavailable"
  ],
  [
    "Лимит кабинетов",
    "Cabin limit reached"
  ],
  [
    "Лимит профилей домашнего офиса",
    "Village profile limit reached"
  ],
  [
    "Неизвестный жест",
    "Unknown gesture"
  ],
  [
    "Нужен профиль владельца",
    "Owner profile required"
  ],
  [
    "Подожди пару секунд",
    "Wait a couple of seconds"
  ],
  [
    "Приглашение истекло",
    "Invite expired"
  ],
  [
    "Приглашение недействительно",
    "Invalid invite"
  ],
  [
    "Проверь ключ создания",
    "Check your creation key"
  ],
  [
    "Проверь название",
    "Check the name"
  ],
  [
    "Проверь свою доступность",
    "Check your availability"
  ],
  [
    "Профиль уже подключён",
    "Profile already connected"
  ],
  [
    "Слишком большой файл оформления",
    "Decorations file too large"
  ],
  [
    "Слишком длинный значок",
    "Sign too long"
  ],
  [
    "Сначала отзови старые ссылки",
    "Revoke old links first"
  ],
  [
    "Создание выключено",
    "Creation disabled"
  ],
  [
    "Эфир выключен",
    "Radio off"
  ]
]);
export function serverMessage(message:string) {
  return lang === "en" ? errors.get(message) ?? message : message.replace("Лимит кабинетов", "Лимит изб");
}
