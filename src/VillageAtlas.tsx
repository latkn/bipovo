import { dom, group, classes } from "./dom";

import { t } from "./locale";
import { signal, watch } from "./signals";
import { invoke } from "@tauri-apps/api/core";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";
import { islandArt } from "./islandArt";
import { isHost } from "./peer";
type Profile = { server: string; office: string; name: string; title: string; id: string };
type Presence = { rooms: string[][]; title: string };
type Host = {
  server: string;
  title: string;
  running: boolean;
  active: boolean;
  online: boolean;
  guests: number;
};
const hosts = signal<Host[]>([]);
const local = (a: Profile) => hosts.value.find((h) => h.server === a.server);
type AtlasProps = { profiles: Profile[]; retryProfile?: string } & {
  onreorder: (a: number, b: number) => void;
  onenter: (p: Profile) => void;
  onforget: (p: Profile) => void;
  onrename: (p: Profile, t: string) => void;
};
let props: AtlasProps;
const presence = signal<Record<string, Presence | null>>({});
const editing = signal<Profile>(),
  box = signal<HTMLDialogElement>(),
  title = signal(""),
  removing = signal(false),
  busy = signal(false),
  message = signal("");
const key = (a: Profile) => [a.server, a.office, a.id].join("|");
const params = (a: Profile) => ({ server: a.server, office: a.office, member: a.id });
let ended = false,
  timer = 0,
  revision = 0,
  unlisten: UnlistenFn | undefined;
async function localRefresh() {
  const rev = ++revision;
  const rows = await invoke<Host[]>("village_hosts").catch(() => []);
  if (ended || rev !== revision || !Array.isArray(rows)) return;
  hosts.value = rows;
  for (const a of props.profiles.filter((p) => isHost(p.server))) {
    const host = local(a);
    if (!host?.running) {
      const copy = { ...presence.value };
      delete copy[key(a)];
      presence.value = copy;
      continue;
    }
    const data = await invoke<Presence>("village_roster", params(a)).catch(() => null);
    if (ended || rev !== revision) return;
    presence.value = { ...presence.value, [key(a)]: data };
  }
}
async function toggleServer(a: Profile) {
  if (busy.value) return;
  busy.value = true;
  message.value = "";
  try {
    await invoke("village_host", { server: a.server, running: !local(a)?.running });
    await localRefresh();
    box.value?.close();
  } catch (e) {
    message.value = String(e);
  } finally {
    busy.value = false;
  }
}
async function refresh() {
  const root = list.value;
  if (!root) return;
  if (!document.hidden) {
    void localRefresh();
    const pending = props.profiles.filter((a) => a.server.startsWith("efir://"));
    async function worker() {
      while (root === list.value && pending.length) {
        const a = pending.shift()!;
        try {
          const r = await invoke<Presence>("village_roster", params(a));
          if (root !== list.value) return;
          if (
            !Array.isArray(r.rooms) ||
            !r.rooms.every((group) => Array.isArray(group) && group.every((n) => typeof n === "string")) ||
            typeof r.title !== "string"
          )
            throw Error();
          presence.value = { ...presence.value, [key(a)]: r };
          if (r.title && r.title !== a.title) props.onrename(a, r.title);
        } catch {
          if (root !== list.value) return;
          presence.value = { ...presence.value, [key(a)]: null };
        }
      }
    }
    await Promise.all([worker(), worker(), worker()]);
  }
  if (root === list.value) timer = window.setTimeout(refresh, 20000);
}
function rosterLabel(names: string[]) {
  return names.length ? t("Онлайн · ", "Online · ") + names.length + " — " + names.join(" · ") : "";
}
function neighbors(a: Profile) {
  if (props.retryProfile === key(a)) return t("↻ Попробовать снова", "↻ Try again");
  if (isHost(a.server)) {
    const host = local(a);
    if (!host?.running) return t("Сервер остановлен", "Server stopped");
    return (
      rosterLabel(presence.value[key(a)]?.rooms.flat() || []) ||
      (host.guests ? t("Гостей · ", "Guests · ") + host.guests : t("Никого онлайн", "Nobody online"))
    );
  }
  if (!a.server.startsWith("efir://")) return t("Внешний сервер", "External server");
  const v = presence.value[key(a)];
  if (v === undefined) return t("Проверяем связь…", "Checking connection…");
  if (!v) return t("Нет данных о соседях", "No presence data");
  return rosterLabel(v.rooms.flat()) || t("Никого онлайн", "Nobody online");
}
function colors(profiles:Profile[]) {
  const used=new Set<number>();
  const tones=new Map<string,number>();
  for(const a of [...profiles].sort((a,b)=>key(a).localeCompare(key(b)))){
    if(tones.size%4===0)used.clear();
    let seed=0;
    for(const char of a.server+a.office) seed=(31*seed+char.charCodeAt(0))>>>0;
    seed=(seed^(seed>>>16))>>>0;
    while(used.has(seed%4))seed++;
    used.add(seed%4);
    tones.set(key(a),seed);
  }
  return tones;
}
function scene(a: Profile,seed:number) {
  const mask=presence.value[key(a)]?.rooms.reduce((m,g,i)=>g.length?m|(1<<(i%3)):m,0)??0;
  return "data:image/svg+xml;charset=utf-8,"+encodeURIComponent(islandArt(seed,mask));
}
const list = signal<HTMLElement>(),
  moving = signal(-1),
  over = signal(-1);
let frame = 0,
  pointerX = 0, pointerY = 0;
function reorder(from: number, to: number) {
  if (from < 0 || to < 0 || from === to || to >= props.profiles.length) return;
  props.onreorder(from, to);
  queueMicrotask(() => list.value?.children[to]?.scrollIntoView({ block: "nearest" }));
}
function track() {
  const root = list.value;
  if (!root || moving.value < 0) return;
  const r = root.getBoundingClientRect();
  const speed = pointerY < r.top + 20 ? -7 : pointerY > r.bottom - 20 ? 7 : 0;
  if (speed) root.scrollTop += speed;
  const rows = Array.from(root.children);
  let best=Infinity;
  rows.forEach((row,i)=>{
    const b=row.getBoundingClientRect();
    const d=Math.hypot(Math.max(b.left-pointerX,0,pointerX-b.right),Math.max(b.top-pointerY,0,pointerY-b.bottom));
    if(d<best){best=d;over.value=i}
  });
  frame = speed ? requestAnimationFrame(track) : 0;
}
function startDrag(e: PointerEvent, index: number) {
  if (e.button || !e.isPrimary || moving.value >= 0) return;
  (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  moving.value = over.value = index;
}
function moveDrag(e: PointerEvent) {
  if (moving.value < 0 || !e.isPrimary) return;
  pointerX = e.clientX; pointerY = e.clientY;
  if (!frame) frame = requestAnimationFrame(track);
}
function stopDrag(e?: PointerEvent) {
  if (e && moving.value >= 0) {
    pointerX = e.clientX; pointerY = e.clientY;
    cancelAnimationFrame(frame);
    track();
    reorder(moving.value, over.value);
  }
  cancelAnimationFrame(frame);
  frame = 0;
  moving.value = over.value = -1;
}
watch(list, async (root, _, cleanup) => {
  if (!root) return;
  ended = false;
  cleanup(() => {
    ended = true;
    revision++;
    clearTimeout(timer);
    unlisten?.();
    unlisten = undefined;
    stopDrag();
  });
  void refresh();
  const off = await listen("village-hosts", () => void localRefresh());
  if (ended || root !== list.value) off();
  else unlisten = off;
});
function edit(a: Profile) {
  editing.value = a;
  title.value = a.title;
  removing.value = false;
  message.value = "";
  box.value?.showModal();
}
async function save() {
  const a = editing.value;
  if (!a || busy.value || (removing.value && local(a)?.running)) return;
  const next = title.value.trim();
  if (!removing.value && (!isHost(a.server) || !next || next === a.title)) return;
  busy.value = true;
  try {
    if (isHost(a.server))
      await invoke("village_edit", {
        ...params(a),
        action: removing.value ? "delete" : "rename",
        title: next,
      });
    if (removing.value) props.onforget(a);
    else {
      const current = presence.value[key(a)];
      if (current) current.title = next;
      props.onrename(a, next);
      void localRefresh();
    }
    box.value?.close();
  } catch (e) {
    message.value = String(e);
  } finally {
    busy.value = false;
  }
}

export default function VillageAtlas(input: AtlasProps) {
  props = input;
  const { profiles, retryProfile } = props;
  const tones=colors(profiles);
  return (
    <>
      <div class="islands villageRows" ref={list} data-total={profiles.length}>
        {profiles.map((a, i) => (
          <div
            class={classes("island", {
              lifted: moving.value === i,
              before: over.value === i && moving.value > i,
              after: over.value === i && moving.value < i,
            })}
            key={key(a)}
          >
            {profiles.length > 1 ? (
              <button
                class="handle"
                aria-label={t("Переместить · ", "Move · ") + a.title}
                onpointerdown={(event) => {
                  startDrag(event, i);
                }}
                onpointermove={(event) => {
                  moveDrag(event);
                }}
                onpointerup={(event) => {
                  stopDrag(event);
                }}
                onlostpointercapture={() => {
                  stopDrag();
                }}
                onkeydown={(event) => {
                  if (["ArrowUp","ArrowDown","ArrowLeft","ArrowRight"].includes(event.key)) {
                    event.preventDefault();
                    reorder(i, i + (["ArrowUp","ArrowLeft"].includes(event.key) ? -1 : 1));
                  }
                }}
              >
                <svg width="12" height="20" viewBox="0 0 12 20" fill="currentColor" aria-hidden="true">
                  <path d="M1 1h3v3H1zM8 1h3v3H8zM1 8h3v3H1zM8 8h3v3H8zM1 15h3v3H1zM8 15h3v3H8z" />
                </svg>
              </button>
            ) : null}
            <button
              class={classes("travel", { retryLogin: retryProfile === key(a) })}
              onclick={() => {
                props.onenter(a);
              }}
            >
              <small data-running={local(a)?.running ? "yes":"no"}>
                {isHost(a.server)
                  ? local(a)?.running
                    ? t("Сервер работает", "Server running")
                    : t("Своя деревня", "Your village")
                  : t("В гостях", "Visiting")}
                {" · "}
                {a.name}
              </small>
              <img class="hamlet" src={scene(a,tones.get(key(a))!)} alt="" draggable="false" />
              <b>{presence.value[key(a)]?.title || a.title}</b>
              <span class="neighbors" data-active={local(a)?.guests || presence.value[key(a)]?.rooms.some(g=>g.length) ? "yes":"no"}>
                {presence.value[key(a)]?.rooms.some((g) => g.length) ? <i /> : null}
                {neighbors(a)}
              </span>
            </button>
            <button
              class="vEdit"
              aria-label={t("Управление · ", "Manage · ") + a.title}
              onclick={() => {
                edit(a);
              }}
            >
              <svg width="20" height="4" viewBox="0 0 20 4" fill="currentColor" aria-hidden="true">
                <path d="M0 0h4v4H0zM8 0h4v4H8zM16 0h4v4h-4z" />
              </svg>
            </button>
          </div>
        ))}
      </div>
      <dialog
        ref={box}
        class="quest atlasEdit"
        aria-labelledby="village-title"
        oncancel={(event) => {
          busy.value && event.preventDefault();
        }}
      >
        {editing.value ? (
          <form
            onsubmit={(event) => {
              event.preventDefault();
              save();
            }}
          >
            <header>
              <h2 id="village-title">{editing.value.title}</h2>
            </header>
            <div class="questBody">
              {removing.value ? (
                <>
                  <p>
                    {isHost(editing.value.server)
                      ? t(
                          "Удалить деревню вместе с избами и приглашениями с этого компьютера? Это нельзя отменить.",
                          "Delete this village, its cabins and invitations from this computer? This cannot be undone.",
                        )
                      : t(
                          "Убрать деревню из списка? Для нового входа понадобится приглашение.",
                          "Remove this village from the list? You will need an invitation to rejoin.",
                        )}
                  </p>
                  <button class="mainKey" disabled={busy.value}>
                    {isHost(editing.value.server)
                      ? t("Удалить деревню", "Delete village")
                      : t("Убрать из списка", "Remove from list")}
                  </button>
                </>
              ) : (
                <>
                  {isHost(editing.value.server) ? (
                    <>
                      <label>
                        {t("Название деревни", "Village name")}
                        <input
                          required={true}
                          maxlength="30"
                          disabled={busy.value}
                          value={title.value}
                          oninput={(event) => {
                            title.value = (event.currentTarget as HTMLInputElement).value;
                          }}
                        />
                      </label>
                      <button
                        class="mainKey"
                        disabled={
                          !title.value.trim() || title.value.trim() === editing.value.title || busy.value
                        }
                      >
                        {t("Переименовать", "Rename")}
                      </button>
                      {!local(editing.value)?.running ? <small>{t("Соседи смогут зайти, а ты останешься в меню.", "Neighbors can join while you stay in the menu.")}</small> : null}
                      {local(editing.value)?.running ? (
                        <button
                          type="button"
                          class="danger"
                          disabled={busy.value}
                          onclick={() => {
                            toggleServer(editing.value!);
                          }}
                        >
                          {t("Остановить сервер", "Stop server")}
                        </button>
                      ) : (
                        <button
                          type="button"
                          class="aquaKey"
                          disabled={busy.value}
                          onclick={() => {
                            toggleServer(editing.value!);
                          }}
                        >
                          {t("Запустить сервер", "Start server")}
                        </button>
                      )}
                    </>
                  ) : null}
                  {!local(editing.value)?.running ? (
                    <button
                      type="button"
                      class="danger"
                      disabled={busy.value}
                      onclick={() => {
                        removing.value = true;
                      }}
                    >
                      {isHost(editing.value.server)
                        ? t("Удалить деревню", "Delete village")
                        : t("Убрать из списка", "Remove from list")}
                    </button>
                  ) : null}
                </>
              )}
              {message.value ? <p role="alert">{message.value}</p> : null}
              <button
                type="button"
                disabled={busy.value}
                onclick={() => {
                  box.value?.close();
                }}
              >
                {t("Отмена", "Cancel")}
              </button>
            </div>
          </form>
        ) : null}
      </dialog>
    </>
  );
}
