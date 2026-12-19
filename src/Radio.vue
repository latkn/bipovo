<script setup lang="ts">
import { ref, watch } from "vue";
import { t } from "./state";
import {
  connected,
  voice,
  closeRadio,
  transmitting,
  press,
  release,
  stop,
  devices,
  refreshDevices,
  volume,
  mic,
  sink,
  speaker,
  roomShortcut,
  privateName,
  resumeAudio,
  microphoneLevel,
} from "./radio";
import { Mic, Radio } from "lucide-vue-next";
defineProps<{
  home?: boolean;
  room?: string;
  blocked?: boolean;
  listeners?: number;
}>();
defineEmits(["start", "mute"]);
function captureShortcut(e: KeyboardEvent) {
  if (e.key === "Tab") return;
  e.preventDefault();
  if (e.repeat || e.metaKey || !(e.ctrlKey || e.altKey || e.shiftKey)) return;
  if (!/^(Key[A-Z]|Digit[0-9]|Space|F([1-9]|1[0-2]))$/.test(e.code)) return;
  roomShortcut.value = [e.ctrlKey && "Ctrl",e.altKey && "Alt",e.shiftKey && "Shift",e.code].filter(Boolean).join("+");
  localStorage.setItem("keys",JSON.stringify([roomShortcut.value]));
}
const canSink = "setSinkId" in HTMLMediaElement.prototype;
const homeChannel = ref("room");
watch(connected, (channels) => {
  if (!channels.includes("hall")) homeChannel.value = "room";
});
</script>
<template>
  <div class="audio" :class="{ console: home, live: transmitting || speaker }">
    <div v-if="home" class="tuner">
      <Radio /><b>{{ room }}</b>
      <select v-if="home && voice" v-model="homeChannel" :aria-label="t('Канал рации', 'Radio channel')">
        <option value="room">{{ t('Домик', 'Room') }}</option>
        <option value="hall" :disabled="!connected.includes('hall')">{{ t('Весь офис', 'Whole office') }}</option>
      </select
      ><span v-if="homeChannel === 'room'">{{ t("На приёме", "Connected") }} · {{ listeners }}</span><span v-else>{{ t("Общий эфир", "Office radio") }}</span
      ><button v-if="voice" @click="$emit('mute')">
        {{ t("Отключить звук", "Mute") }}
      </button>
    </div>
    <div class="row wrap">
      <button v-if="!voice" :disabled="blocked" @click="$emit('start')">
        <Radio />{{
          blocked
            ? t("Эфир на паузе", "Audio paused")
            : t("Подключить звук", "Join audio")
        }}
      </button>
      <template v-else>
        <button
          class="talk"
          v-for="(key, i) in ['room', 'hall'] as const"
          v-show="(!privateName || i === 0) && (!home || homeChannel === key)"
          :disabled="!connected.includes(privateName ? 'private' : key)"
          @contextmenu.prevent
          @pointerdown.prevent="
            (e) => {
              if (e.button === 0) {
                (e.target as HTMLElement).setPointerCapture(e.pointerId);
                press(key, 'pointer');
              }
            }
          "
          @lostpointercapture="release('pointer')"
          @keydown.space.prevent="!$event.repeat && !privateName && key === 'room' && press('room', 'space')"
          @blur="release('space')"
          @keyup.space.prevent="release('space')"
        >
          <span v-if="home && !i" class="wave" aria-hidden="true"
            ><i
              v-for="(v, j) in [5, 13, 22, 10, 26, 16, 6]"
              :key="j"
              :style="{ height: Math.max(2, v * microphoneLevel) + 'px' }"
            ></i></span
          ><Mic />{{
            privateName || (i ? t("В коридор", "Hallway") : t("В эфир", "Talk"))
          }}
        </button>
        <button v-if="!home" @click="closeRadio">
          {{ t("Отключить звук", "Leave audio") }}
        </button>
      </template>
    </div>
    <small v-if="voice">{{
      transmitting ||
      speaker ||
      (connected.length
        ? t(
            "Удерживай кнопку для передачи · до 30 с",
            "Hold to talk · up to 30 sec",
          )
        : t("Подключение…", "Connecting…"))
    }}</small>
    <details>
      <summary>
        {{ t("Звук и горячие клавиши", "Audio and shortcuts") }}
      </summary>
      <label
        >{{ t("Горячая клавиша домика", "Room shortcut") }}
        <input :disabled="voice" readonly :value="roomShortcut.replace(/Key|Digit/g, '')" @keydown="captureShortcut" /></label>
      <small>{{
        t(
          "Отключи звук и нажми новое сочетание в поле. Передача только в свой домик.",
          "Disconnect audio and press a new combination in the field. Room only.",
        )
      }}</small>
      <label
        >{{ t("Громкость", "Volume")
        }}<input v-model.number="volume" type="range" min="0" max="100"
      /></label>
      <button @click="refreshDevices">
        {{ t("Найти устройства", "Find devices") }}</button><button
        v-if="voice"
        @click="resumeAudio"
      >
        {{ t("Включить звук", "Enable audio") }}
      </button>
      <label
        >{{ t("Микрофон", "Microphone")
        }}<select v-model="mic" @change="stop">
          <option value="">{{ t("Системный", "System") }}</option>
          <option
            v-for="(d, i) in devices.filter(
              (x) => x.kind === 'audioinput' && x.deviceId,
            )"
            :value="d.deviceId"
          >
            {{ d.label || i + 1 }}
          </option>
        </select></label
      >
      <label v-if="canSink"
        >{{ t("Вывод", "Output")
        }}<select v-model="sink">
          <option value="">{{ t("Системный", "System") }}</option>
          <option
            v-for="(d, i) in devices.filter(
              (x) => x.kind === 'audiooutput' && x.deviceId,
            )"
            :value="d.deviceId"
          >
            {{ d.label || i + 1 }}
          </option>
        </select></label
      >
    </details>
  </div>
</template>

<style>
.audio.console {
  background: linear-gradient(115deg, color-mix(in srgb, var(--btn) 55%, #183d40), var(--btn));
  color: #f5fff7;
  padding: 15px 18px;
  border-radius: 22px;
  border: none;
}
.console .tuner {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  font-size: 13px;
  margin-bottom: 12px;
}
.tuner span {
  color: #b4e3ce;
  margin-right: auto;
}
.console .tuner select {
  color: var(--ink);
  background: var(--card);
}
.console .tuner button {
  background: transparent;
  color: #e3f6ed;
  border-color: #ffffff42;
  padding: 5px 9px;
  font-size: 12px;
}
.console .talk {
  height: 68px;
  min-width: 120px;
  border: 0;
  border-radius: 16px;
  background: #d3eee3;
  color: #193e3b;
  font-size: 15px;
  flex: 1;
  box-shadow: inset 0 -4px #0002;
}
.console .talk {
  flex: 2;
  min-width: min(100%, 175px);
  font-size: 22px;
  background: #ffc36f;
  color: #392d20;
  box-shadow:
    inset 0 -5px #d28a3c,
    0 4px 8px #132f342e;
}
.console .talk:disabled {
  opacity: 0.55;
}
.console .talk:active {
  transform: translateY(2px);
  box-shadow: inset 0 2px 6px #0002;
}
.console .talk svg {
  width: 24px;
  height: 24px;
}
.console small,
.console summary {
  color: #d7ede5;
  font-size: 12px;
}
.console > small {
  margin-top: 11px;
}
.office .console details {
  margin: 0;
}
.console summary {
  padding-bottom: 0;
}
.console details[open] {
  background: var(--card);
  color: var(--ink);
  padding: 10px;
  margin-top: 8px;
  border-radius: 10px;
}
.console details[open] :is(summary, small) {
  color: inherit;
}
.wave {
  display: flex;
  gap: 3px;
  align-items: center;
  margin-right: 6px;
  pointer-events: none;
}
.wave i {
  background: currentColor;
  width: 3px;
  border-radius: 4px;
  opacity: 0.65;
}
</style>
