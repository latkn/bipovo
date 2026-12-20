<script setup lang="ts">
import { ref, onMounted } from "vue";
import { lang, setLanguage } from "./locale";
import { cfg, act, t, call, error, page, type Config } from "./state";
const selectedLanguage = ref<string>(lang);
const c = ref<Config>(JSON.parse(JSON.stringify(cfg.value))),
  auto = ref<boolean>();
const panel = ref<HTMLDialogElement>();
onMounted(async () => {
  panel.value?.showModal();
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
  String(Math.floor(n / 60)).padStart(2, "0") +
  ":" +
  String(n % 60).padStart(2, "0");
function minute(event: Event) {
  const [h, m] = (event.target as HTMLInputElement).value
    .split(":")
    .map(Number);
  return h * 60 + m;
}
async function save() {
  const {schedule,start,end,tips,stats} = c.value;
  if (await act("config", {...cfg.value,schedule,start,end,tips,stats,lang:selectedLanguage.value})) {
    await setLanguage(selectedLanguage.value);
    page.value = "office";
  }
}
</script>
<template>
  <dialog ref="panel" class="systemPrefs" aria-labelledby="prefsTitle" @cancel.prevent="page='office'">
  <form @submit.prevent="save">
    <h2 id="prefsTitle">{{t('Приложение','Application')}}</h2>
    <label><input type="checkbox" v-model="c.schedule" />{{
        t("Рабочий день", "Workday")
      }}<span></span
      ><input
        required
        type="time"
        :value="time(c.start)"
        @change="c.start = minute($event)" /><input
        required
        type="time"
        :value="time(c.end)"
        @change="c.end = minute($event)"
    /></label>
    <label>{{t("Язык", "Language")}}<select v-model="selectedLanguage">
        <option value="ru">Русский</option>
        <option value="en">English</option>
      </select></label
    >
    <label
      ><input type="checkbox" v-model="c.tips" />{{
        t("Советы во время отдыха", "Break tips")
      }}</label
    >
    <label
      ><input type="checkbox" v-model="c.stats" />{{
        t("Сохранять статистику на устройстве", "Save statistics locally")
      }}</label
    >
    <label v-if="auto !== undefined"
      ><input type="checkbox" :checked="auto" @change="toggle" />{{
        t(
          "Автозапуск в трее · применяется сразу",
          "Launch in tray · applies immediately",
        )
      }}</label
    >
    <div class="sticky row">
      <button class="primary">{{ t("Сохранить", "Save") }}</button><button
        type="button"
        @click="page = 'office'"
      >
        {{ t("Отмена", "Cancel") }}</button
      >
    </div>
  </form>
  </dialog>
</template>
<style scoped>
.systemPrefs {width:min(450px,92vw);max-height:90vh;padding:0;border:4px solid #271b30;border-radius:6px;background:#fff0ca;color:#3a2736;box-shadow:0 6px #160f24}
.systemPrefs::backdrop{background:#12112db3;backdrop-filter:blur(3px)}
.systemPrefs form{padding:18px;display:grid;gap:14px}
.systemPrefs h2{margin:-18px -18px 0;padding:16px;background:#814445;color:#ffefb7;box-shadow:inset 0 4px #b26a4f;font-size:19px}
.systemPrefs label{display:flex;align-items:center;gap:9px;flex-wrap:wrap;color:inherit;font-weight:600}
.systemPrefs input,.systemPrefs select,.systemPrefs button{background:#fff9e4;color:#442638;border:2px solid #884b43;border-radius:3px;accent-color:#337568}
.systemPrefs input[type=checkbox]{width:18px;height:18px}
.systemPrefs .row{position:static;background:none;padding:6px 0}
.systemPrefs button{box-shadow:0 3px #884b43}
.systemPrefs .primary{background:#ffcb78}
.systemPrefs button:hover{background:#ffe5a7}
</style>
