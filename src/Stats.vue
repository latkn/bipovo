<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { call, state, cfg, span, t, act, page, type Day } from "./state";
const n = ref(1),
  days = ref<{ date: string; day: Day }[]>([]),
  confirm = ref(false);
async function refresh() {
  days.value = await call("report", n.value);
}
watch(n, refresh, { immediate: true });
const total = computed(() =>
  days.value.reduce(
    (sum, r, i) => {
      const d = i ? r.day : state.value!.day;
      return {
        active: sum.active + d.active,
        rest: sum.rest + d.rest,
        done: sum.done + d.done,
        skipped: sum.skipped + d.skipped,
        longest: Math.max(sum.longest, d.longest),
      };
    },
    { active: 0, rest: 0, done: 0, skipped: 0, longest: 0 },
  ),
);
async function clear() {
  await act("clear");
  await refresh();
  confirm.value = false;
}
</script>
<template>
  <div class="row">
    <button
      v-for="i in [1, 7, 30]"
      :class="{ selected: i === n }"
      @click="n = i"
    >
      {{ i === 1 ? t("Сегодня", "Today") : i + t(" дней", " days") }}
    </button>
  </div>
  <p v-if="!cfg.stats">
    {{ t("Сбор отключён", "Tracking disabled") }}
    <button @click="page = 'settings'">{{ t("Настройки", "Settings") }}</button>
  </p>
  <h2>{{ t("За компьютером", "Computer activity") }}</h2>
  <label
    >{{ t("Активность", "Active") }}<b>{{ span(total.active) }}</b></label
  >
  <label
    >{{ t("Самая длинная сессия", "Longest session")
    }}<b>{{ span(total.longest) }}</b></label
  >
  <label
    >{{ t("Время на экране перерыва", "Timed rest")
    }}<b>{{ span(total.rest) }}</b></label
  >
  <progress
    style="width: 100%"
    :max="total.active + total.rest || 1"
    :value="total.active"
  />
  <label
    >{{ t("Перерывы с учётом естественных", "Breaks including idle")
    }}<b>{{ total.done }}</b></label
  >
  <label
    >{{ t("Пропущено", "Skipped") }}<b>{{ total.skipped }}</b></label
  >
  <p>
    {{
      t(
        "Данные хранятся только на этом устройстве.",
        "Data stays on this device.",
      )
    }}
  </p>
  <button v-if="!confirm" @click="confirm = true">
    {{ t("Удалить статистику", "Clear statistics") }}
  </button>
  <div class="row" v-else>
    <button @click="clear">
      {{ t("Удалить за всё время", "Delete all time") }}</button
    ><button @click="confirm = false">{{ t("Отмена", "Cancel") }}</button>
  </div>
</template>
