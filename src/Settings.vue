<script setup lang="ts">
import { ref, onMounted, watch } from "vue";
import { cfg, act, t, names, call, error, page, type Config } from "./state";
const c = ref<Config>(JSON.parse(JSON.stringify(cfg.value))),
  auto = ref<boolean>();
const presets = [
  [900, 3600, 14400],
  [600, 2700, 10800],
  [480, 2100, 7200],
];
const palettes = [
  ["jade", "Нефрит", "Jade", "#14685f"], ["ocean", "Океан", "Ocean", "#176b83"],
  ["lavender", "Лаванда", "Lavender", "#6558a8"], ["rose", "Роза", "Rose", "#a84f70"],
  ["amber", "Янтарь", "Amber", "#9b641b"], ["forest", "Лес", "Forest", "#477247"],
  ["sky", "Небо", "Sky", "#3976a8"], ["coral", "Коралл", "Coral", "#b9503e"],
  ["slate", "Графит", "Slate", "#536575"], ["midnight", "Полночь", "Midnight", "#8473d1"],
  ["plum", "Слива", "Plum", "#965b9e"], ["sand", "Песок", "Sand", "#8c704a"],
];
watch(() => c.value.theme, (theme) => {
  document.documentElement.dataset.theme = theme;
  void act("theme", theme);
}, { flush: "sync" });
watch(() => c.value.palette, (palette) => {
  document.documentElement.dataset.palette = palette;
  void act("palette", palette);
}, { flush: "sync" });
function profile(i: number) {
  c.value.every = [...presets[i]];
  c.value.duration = [30, 300, 1200];
  c.value.enabled = [true, true, true];
  c.value.mode = ["soft", "normal", "strict"][i];
}
onMounted(async () => {
  if (!palettes.some(([id]) => id === c.value.palette)) c.value.palette = "jade";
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
const number = (event: Event) =>
  Number((event.target as HTMLInputElement).value);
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
  if (await act("config", c.value)) page.value = "day";
}
</script>
<template>
  <form @submit.prevent="save">
    <h2>{{ t("Профиль перерывов", "Break profile") }}</h2>
    <div class="row wrap">
      <button
        type="button"
        v-for="(n, i) in [
          t('Мягкий', 'Gentle'),
          t('Сбалансированный', 'Balanced'),
          t('Строгий', 'Strict'),
        ]"
        :class="{
          selected:
            presets[i].join() == c.every.join() &&
            c.mode === ['soft', 'normal', 'strict'][i],
        }"
        @click="profile(i)"
      >
        {{ n }}
      </button>
    </div>
    <p>
      {{
        t(
          "Свой ритм можно задать вручную. Интервал в минутах, отдых в секундах.",
          "Customize intervals in minutes and rest in seconds.",
        )
      }}
    </p>
    <label v-for="(n, i) in names"
      ><input type="checkbox" v-model="c.enabled[i]" />{{ n }}<span></span
      ><input
        :aria-label="n + ' min'"
        type="number"
        min="1"
        max="1440"
        required
        :value="c.every[i] / 60"
        @input="c.every[i] = number($event) * 60" /><input
        :aria-label="n + ' sec'"
        type="number"
        min="5"
        max="7200"
        required
        v-model.number="c.duration[i]"
    /></label>
    <label
      >{{ t("Во время отдыха", "During break")
      }}<select v-model="c.mode">
        <option value="studio">Обычный · студия</option>
        <option value="quiet">Тихо</option>
        <option value="paused">Приостановлено</option>
        <option value="soft">{{ t("Уведомление", "Notification") }}</option>
        <option value="normal">{{ t("На весь экран", "Full screen") }}</option>
        <option value="strict">
          {{ t("Строго · выход Esc", "Strict · Esc exit") }}
        </option>
      </select></label
    >
    <label
      >{{ t("Предупредить за, с", "Warning, sec")
      }}<input type="number" min="0" max="60" required v-model.number="c.warn"
    /></label>
    <label
      >{{ t("Бездействие, с", "Idle threshold, sec")
      }}<input type="number" min="5" max="600" required v-model.number="c.idle"
    /></label>
    <label>Сброс после простоя, секунд (0 — выключен)<input type="number" min="0" max="7200" v-model.number="c.idle_reset" /></label>
    <label
      ><input type="checkbox" v-model="c.schedule" />{{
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
    <h2>{{ t("Приложение", "Application") }}</h2>
    <label>{{ t("Режим", "Appearance") }}<select v-model="c.theme">
      <option value="system">{{ t("Системный", "System") }}</option>
      <option value="light">{{ t("Светлый", "Light") }}</option>
      <option value="dark">{{ t("Тёмный", "Dark") }}</option>
    </select></label>
    <div class="palette-picker">
      <h3>{{ t("Цветовая тема", "Color theme") }}</h3>
      <p>{{ t("Применяется сразу во всех окнах", "Applies immediately in every window") }}</p>
      <div class="palette-grid">
        <button type="button" v-for="[id, ru, eng, color] in palettes" :key="id"
          class="palette-choice" :class="{ selected: c.palette === id }"
          :aria-label="t(ru, eng)" :aria-pressed="c.palette === id"
          @click="c.palette = id">
          <i :style="{ background: color }"></i>{{ t(ru, eng) }}
        </button>
      </div>
    </div>
    <label
      >Язык / Language<select v-model="c.lang">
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
        @click="page = 'day'"
      >
        {{ t("Отмена", "Cancel") }}</button
      ><button type="button" @click="call('widget')">
        {{ t("Виджет", "Widget") }}
      </button>
    </div>
  </form>
</template>
