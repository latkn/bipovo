<script setup lang="ts">
import {t} from "./locale";
import { onMounted, onUnmounted, ref } from "vue";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";

const available = ref("");
const message = ref("");
const busy = ref(false);
let dismissed = "";
let unlisten: (() => void) | undefined;

function show(version: string) {
  if (busy.value || !/^\d+\.\d+\.\d+$/.test(version)) return;
  available.value = version;
  message.value = t("При установке приложение перезапустится. Если ты хост, связь прервётся.", "Installing will restart the app. If you host the office, connections will be interrupted.");
}
async function check() {
  if (busy.value) return;
  dismissed = "";
  available.value = "";
  message.value = t("Проверяю обновления…", "Checking for updates…");
  try {
    const version = await invoke<string | null>("check_update");
    if (version) show(version);
    else message.value = t("Установлена последняя версия.", "You have the latest version.");
  } catch {
    message.value = t("Не удалось проверить обновления. Попробуй позже.", "Could not check for updates. Try again later.");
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
    message.value = t("Не удалось установить обновление. Проверь доступность новой версии.", "Could not install the update. Check that the new version is available.");
    busy.value = false;
  }
}
onMounted(async () => {
  window.addEventListener("bipovo-check", check);
  unlisten = await listen<string>("bipovo-update", ({payload}) => {
    if (payload !== dismissed) show(payload);
  });
});
onUnmounted(() => { unlisten?.(); window.removeEventListener("bipovo-check", check); });
</script>
<template>
  <aside v-if="message" role="status" class="update-card">
    <strong>{{ available ? t("Доступно Бипово ", "Bipovo update available ") + available : t("Обновления Бипово", "Bipovo updates") }}</strong>
    <p>{{ message }}</p>
    <div v-if="!busy">
      <button v-if="available" @click="install">{{t("Установить", "Install")}}</button>
      <button @click="dismissed=available;message=''">{{ available ? t("Позже", "Later") : t("Закрыть", "Close") }}</button>
    </div>
  </aside>
</template>
<style scoped>
.update-card{position:fixed;z-index:100000;inset:auto 16px 16px auto;width:min(340px,calc(100vw - 32px));padding:16px;background:#ffefc9;color:#3c2942;border:3px solid #392540;border-radius:6px;box-shadow:0 4px #a66342;font:600 14px/1.45 Manrope,system-ui,sans-serif}
.update-card p{color:inherit;font:inherit;margin:7px 0 11px}
.update-card div{display:flex;gap:8px}
.update-card button{background:#ffcf80;color:#382338;border:2px solid #593441;box-shadow:0 2px #864b38;border-radius:4px;padding:6px 12px;font-weight:800;cursor:pointer}
.update-card button:last-child{background:#f4dfb4}
</style>
