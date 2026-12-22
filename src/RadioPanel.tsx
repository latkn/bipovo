import { dom, group, classes } from "./dom";
import "./Radio.css";

import { signal, watch } from "./signals";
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
import { Mic, Radio } from "./icons";
type RadioProps = {
  home?: boolean;
  room?: string;
  blocked?: boolean;
  listeners?: number;
} & { onstart: () => void; onmute?: () => void };
function captureShortcut(e: KeyboardEvent) {
  if (e.key === "Tab") return;
  e.preventDefault();
  if (e.repeat || e.metaKey || !(e.ctrlKey || e.altKey || e.shiftKey)) return;
  if (!/^(Key[A-Z]|Digit[0-9]|Space|F([1-9]|1[0-2]))$/.test(e.code)) return;
  roomShortcut.value = [e.ctrlKey && "Ctrl", e.altKey && "Alt", e.shiftKey && "Shift", e.code]
    .filter(Boolean)
    .join("+");
  localStorage.setItem("keys", JSON.stringify([roomShortcut.value]));
}
const canSink = "setSinkId" in HTMLMediaElement.prototype;
const homeChannel = signal("room");
watch(connected, (channels) => {
  if (!channels.includes("hall")) homeChannel.value = "room";
});

export default function RadioPanel({ home, blocked, room, listeners, onstart, onmute }: RadioProps) {
  return (
    <>
      <div class={classes("audio", { console: home, live: transmitting.value || speaker.value })}>
        {home ? (
          <div class="tuner">
            <Radio />
            <b>{room}</b>
            {home && voice.value ? (
              <select
                value={homeChannel.value}
                aria-label={t("Канал рации", "Radio channel")}
                oninput={(event) => {
                  homeChannel.value = (event.currentTarget as HTMLSelectElement).value;
                }}
              >
                <option value="room">{t("Изба", "Cabin")}</option>
                <option value="hall" disabled={!connected.value.includes("hall")}>
                  {t("Весь офис", "Whole office")}
                </option>
              </select>
            ) : null}
            {homeChannel.value === "room" ? (
              <span>
                {t("На приёме", "Connected")}
                {" · "}
                {listeners}
              </span>
            ) : (
              <span>{t("Общий эфир", "Office radio")}</span>
            )}
            {voice.value ? (
              <button
                onclick={() => {
                  onmute?.();
                }}
              >
                {t("Отключить звук", "Mute")}
              </button>
            ) : null}
          </div>
        ) : null}
        <div class="row wrap">
          {!voice.value ? (
            <button
              disabled={blocked}
              onclick={() => {
                onstart?.();
              }}
            >
              <Radio />
              {blocked ? t("Эфир на паузе", "Audio paused") : t("Подключить звук", "Join audio")}
            </button>
          ) : (
            <>
              {(["room", "hall"] as const).map((key, i) => (
                <button
                  class="talk"
                  hidden={!((!privateName.value || i === 0) && (!home || homeChannel.value === key))}
                  disabled={!connected.value.includes(privateName.value ? "private" : key)}
                  oncontextmenu={(event) => {
                    event.preventDefault();
                  }}
                  onpointerdown={(event) => {
                    event.preventDefault();
                    if (event.button === 0) {
                      (event.target as HTMLElement).setPointerCapture(event.pointerId);
                      press(key, "pointer");
                    }
                  }}
                  onlostpointercapture={() => {
                    release("pointer");
                  }}
                  onkeydown={(event) => {
                    if (event.key !== " ") return;
                    event.preventDefault();
                    !event.repeat && !privateName.value && key === "room" && press("room", "space");
                  }}
                  onblur={() => {
                    release("space");
                  }}
                  onkeyup={(event) => {
                    if (event.key !== " ") return;
                    event.preventDefault();
                    release("space");
                  }}
                >
                  {home && !i ? (
                    <span class="wave" aria-hidden="true">
                      {[5, 13, 22, 10, 26, 16, 6].map((v, j) => (
                        <i key={j} style={{ height: Math.max(2, v * microphoneLevel.value) + "px" }} />
                      ))}
                    </span>
                  ) : null}
                  <Mic />
                  {privateName.value || (i ? t("В коридор", "Hallway") : t("В эфир", "Talk"))}
                </button>
              ))}
              {!home ? (
                <button
                  onclick={() => {
                    closeRadio();
                  }}
                >
                  {t("Отключить звук", "Leave audio")}
                </button>
              ) : null}
            </>
          )}
        </div>
        {voice.value ? (
          <small>
            {transmitting.value ||
              speaker.value ||
              (connected.value.length
                ? t("Удерживай кнопку для передачи", "Hold to talk")
                : t("Подключение…", "Connecting…"))}
          </small>
        ) : null}
        <details>
          <summary>{t("Звук и горячие клавиши", "Audio and shortcuts")}</summary>
          <label>
            {t("Горячая клавиша избы", "Cabin shortcut")}{" "}
            <input
              disabled={voice.value}
              readonly={true}
              value={roomShortcut.value.replace(/Key|Digit/g, "")}
              onkeydown={(event) => {
                captureShortcut(event);
              }}
            />
          </label>
          <small>
            {t(
              "Отключи звук и нажми новое сочетание в поле. Передача только в свою избу.",
              "Disconnect audio and press a new combination in the field. Cabin only.",
            )}
          </small>
          <label>
            {t("Громкость", "Volume")}
            <input
              value={volume.value}
              type="range"
              min="0"
              max="100"
              oninput={(event) => {
                volume.value = Number((event.currentTarget as HTMLInputElement).value);
              }}
            />
          </label>
          <button
            onclick={() => {
              refreshDevices();
            }}
          >
            {t("Найти устройства", "Find devices")}
          </button>
          {voice.value ? (
            <button
              onclick={() => {
                resumeAudio();
              }}
            >
              {t("Включить звук", "Enable audio")}
            </button>
          ) : null}
          <label>
            {t("Микрофон", "Microphone")}
            <select
              value={mic.value}
              oninput={(event) => {
                mic.value = (event.currentTarget as HTMLSelectElement).value;
              }}
              onchange={() => {
                stop();
              }}
            >
              <option value="">{t("Системный", "System")}</option>
              {devices.value
                .filter((x) => x.kind === "audioinput" && x.deviceId)
                .map((d, i) => (
                  <option value={d.deviceId}>{d.label || i + 1}</option>
                ))}
            </select>
          </label>
          {canSink ? (
            <label>
              {t("Вывод", "Output")}
              <select
                value={sink.value}
                oninput={(event) => {
                  sink.value = (event.currentTarget as HTMLSelectElement).value;
                }}
              >
                <option value="">{t("Системный", "System")}</option>
                {devices.value
                  .filter((x) => x.kind === "audiooutput" && x.deviceId)
                  .map((d, i) => (
                    <option value={d.deviceId}>{d.label || i + 1}</option>
                  ))}
              </select>
            </label>
          ) : null}
        </details>
      </div>
    </>
  );
}
