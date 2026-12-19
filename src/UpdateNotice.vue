<script setup lang="ts">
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
  message.value = "При установке приложение перезапустится. Если ты хост, связь прервётся.";
}
async function check() {
  if (busy.value) return;
  dismissed = "";
  available.value = "";
  message.value = "Проверяю обновления…";
  try {
    const version = await invoke<string | null>("check_update");
    if (version) show(version);
    else message.value = "Установлена последняя версия.";
  } catch {
    message.value = "Не удалось проверить обновления. Попробуй позже.";
  }
}
async function install() {
  if (!available.value || busy.value) return;
  busy.value = true;
  message.value = "Скачиваю обновление и проверяю подпись…";
  try {
    await invoke("install_update", { version: available.value });
    message.value = "Запускаю установку…";
  } catch {
    message.value = "Не удалось установить обновление. Проверь доступность новой версии.";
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
    <strong>{{ available ? "Доступно Бипово " + available : "Обновления Бипово" }}</strong>
    <p>{{ message }}</p>
    <div v-if="!busy">
      <button v-if="available" @click="install">Установить</button>
      <button @click="dismissed=available;message=''">{{ available ? "Позже" : "Закрыть" }}</button>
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
