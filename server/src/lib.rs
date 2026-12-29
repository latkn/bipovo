#[cfg(feature = "standalone")]
mod voice;
#[cfg(not(feature = "standalone"))]
mod voice {
    pub fn grant(_: &str, _: &str, _: &str) -> Option<serde_json::Value> {
        None
    }
}
mod play;
mod photo_link;
mod room_air;
pub mod clock;
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use sha2::{Digest, Sha256};
#[cfg(feature = "standalone")]
use std::env;
use std::{
    collections::BTreeMap as Map,
    sync::Arc,
    time::{SystemTime, UNIX_EPOCH},
};
#[cfg(feature = "standalone")]
use tokio::time::timeout;
use tokio::{
    sync::{mpsc, Mutex},
    time::{interval, Duration},
};
fn now() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default()
        .as_secs()
}
fn id() -> String {
    uuid::Uuid::new_v4().simple().to_string()
}
fn hash(s: &str) -> String {
    format!("{:x}", Sha256::digest(s.as_bytes()))
}
fn image(s: &str, toy: bool) -> bool {
    use base64::{engine::general_purpose::STANDARD, Engine};
    let (png, body) = if let Some(b) = s.strip_prefix("data:image/png;base64,") {
        (true, b)
    } else if let Some(b) = s.strip_prefix("data:image/webp;base64,") {
        (false, b)
    } else {
        return false;
    };
    if toy && !png || body.len() > if toy { 30000 } else { 145000 } {
        return false;
    }
    STANDARD.decode(body).is_ok_and(|b| {
        if png {
            b.starts_with(b"\x89PNG\r\n\x1a\n")
        } else {
            b.starts_with(b"RIFF") && b.get(8..12) == Some(b"WEBP")
        }
    })
}

fn valid_ball_spot(d: &Value) -> bool {
    d.get("ballSpot").is_none_or(|spot| {
        spot.as_object().is_some_and(|fields| fields.len() == 2)
            && ["x", "y"].iter().all(|k| {
                spot[*k].as_f64().is_some_and(|v| (0.0..=100.0).contains(&v))
            })
    })
}

fn valid_room(d: &Value, count: u64) -> bool {
    let point = |v: &Value| v.as_f64().is_some_and(|x| (0.0..=100.0).contains(&x));
    d.as_object().is_some_and(|m| {
        m.keys().all(|k| {
            matches!(
                k.as_str(),
                "name"
                    | "symbol"
                    | "objects"
                    | "lampReady"
                    | "ballSpot"
                    | "boardStored"
                    | "boardTable"
                    | "slots"
                    | "stickies"
                    | "picture"
                    | "sky"
                    | "left"
                    | "right"
                    | "day"
                    | "deckState"
                    | "tapeX"
                    | "spent" | "transfers" | "craterX"
                    | "tapeY"
            )
        })
    }) && valid_ball_spot(d) && d["sky"].as_u64().is_some_and(|x| x < 6)
        && ["left", "right"]
            .iter()
            .all(|k| d[*k].as_u64().is_some_and(|x| x < 8))
        && !(d["left"] == 6 && d["right"] == 6)
        && d.get("spent").is_none_or(|v| v.as_array().is_some_and(|a|
            a.len() <= 1500 && a.iter().all(|i|i.as_u64().is_some_and(|n|n<=1483))))
        && d.get("transfers").is_none_or(|v|v.as_object().is_some_and(|a|
            a.len()<=1500 && a.iter().all(|(k,r)|k.parse::<u64>().is_ok_and(|n|n<=1483)
                && r.as_i64().is_some_and(|n|(-1..128).contains(&n)))))
        && ["tapeX", "tapeY", "craterX"]
            .iter()
            .all(|k| d.get(*k).is_none_or(point))
        && d.get("deckState")
            .is_none_or(|v| v == "idle" || v == "stored")
        && d.get("picture")
            .is_none_or(|v| v.as_str().is_some_and(|s| image(s, false)))
        && d.get("day")
            .is_none_or(|v| v.as_str().is_some_and(|s| s.len() <= 32))
        && ["boardStored", "boardTable", "lampReady"].iter().all(|k| d.get(*k).is_none_or(Value::is_boolean))
        && d.get("slots").is_none_or(|v| v.as_array().is_some_and(|a| {
            a.len() <= 12 && a.iter().enumerate().all(|(index, id)| {
                id.is_null() || (!a[..index].contains(id) &&
                    ((id == 6 && d["deckState"] != "stored") ||
                    d["objects"].as_array().is_some_and(|items| items.iter().any(|o| o["id"] == *id))))
            })
        }))
        && d.get("stickies").is_none_or(|v| {
            v.as_object().is_some_and(|o| o.len() == 2) && v["day"].is_u64() &&
            v["notes"].as_array().is_some_and(|a| a.len() <= 40 && a.iter().all(|n| {
                n.as_object().is_some_and(|o| o.len() == 4 + usize::from(o.contains_key("reactions")) + usize::from(o.contains_key("drawing"))) &&
                n.get("drawing").is_none_or(|v| v.as_str().is_some_and(|s|
                    matches!(s.len(), 2304 | 4096) && s.bytes().all(|b| b.is_ascii_digit() || b.is_ascii_lowercase())
                    && s.bytes().any(|b| b != b'0'))) &&
                n.get("reactions").is_none_or(|v| v.as_array().is_some_and(|a| {
                    let mut voters = std::collections::HashSet::new();
                    a.len() <= 128 && a.iter().all(|r|
                        r.as_object().is_some_and(|obj| obj.len() == 2) &&
                        r["by"].as_str().is_some_and(|id| !id.is_empty() && id.len() <= 128 && voters.insert(id)) &&
                        r["kind"].as_u64().is_some_and(|kind| kind < 5))
                })) &&
                n["text"].as_str().is_some_and(|s| (!s.trim().is_empty() || n.get("drawing").is_some()) && s.chars().count() <= 160) &&
                n["author"].as_str().is_some_and(|s| s.chars().count() <= 96) &&
                n["color"].as_u64().is_some_and(|i| i < 4) && n["done"].is_boolean()
            }))
        })
        && d.get("objects").is_none_or(|v| {
            v.as_array().is_some_and(|a| {
                a.len() <= 1500
                    && a.iter().all(|o| {
                        o["id"].as_u64().is_some_and(|i| {
                            i < 6 || (8..8 + count).contains(&i) || (100..=1483).contains(&i)
                        }) && point(&o["x"])
                            && point(&o["y"])
                            && o.as_object().unwrap().iter().all(|(k,v)| match k.as_str(){
                                "id" | "x" | "y" => true,
                                "duckRight" => v.is_boolean() && o["id"].as_u64().is_some_and(|id| id==100 || id==600 || (1100..1484).contains(&id) && (id-1100)%3==1),
                                "pinnedPrint" => v.is_boolean() && o["id"].as_u64().is_some_and(|id| (8..8+count).contains(&id))
                                    && (!v.as_bool().unwrap_or(false) || !d["slots"].as_array().is_some_and(|a| a.contains(&o["id"]))),
                                "wireX" => point(v) && o["id"].as_u64().is_some_and(|id| (8..8+count).contains(&id))
                                    && o["pinnedPrint"] != true && !d["slots"].as_array().is_some_and(|a| a.contains(&o["id"])),
                                "rackX" => point(v),
                                "smallPrint" => v.is_boolean() && o["id"].as_u64().is_some_and(|id| (8..8+count).contains(&id)),
                                "magic" | "spent" => v.is_boolean(),
                                "bites" => v.as_u64().is_some_and(|n|n<=4),
                                "result" | "roll" => v.as_u64().is_some_and(|n|n<125),
                                _ => false,
                            })
                    })
            })
        })
}

const SCENE_BALL: &str = "Не удалось сохранить положение мяча.";
const SCENE_LIBRARY: &str = "Не удалось сохранить коллекцию предметов.";
const SCENE_ROOMS: &str = "Список изб изменился. Обнови деревню.";
const SCENE_WIRE: &str = "На гирлянде можно разместить только распечатанную фотографию.";
const SCENE_SIZE: &str = "Слишком большой файл оформления";
const SCENE_FORMAT: &str = "Не удалось сохранить обстановку. Проверь данные избы.";

fn decorate(o: &Office, src: &Value, import: bool, rev: u64) -> Res<Office> {
    let err = SCENE_FORMAT;
    if src.to_string().len() > 850000 {
        return Err(SCENE_SIZE);
    }
    let library = src["library"].as_array().ok_or(err)?;
    if library.len() > 24
        || !library.iter().all(|i| {
            i["title"]
                .as_str()
                .is_some_and(|s| s.encode_utf16().count() <= 24)
                && i["url"].as_str().is_some_and(|s| image(s, true))
                && i.get("printView").is_none_or(|v| v.as_str().is_some_and(|s| image(s, false)))
                && i.as_object().is_some_and(|obj|
                    obj.keys().all(|k|matches!(k.as_str(),"url"|"title"|"trick"|"printView")))
                && i.get("trick").is_none_or(|v| matches!(v.as_str(),Some("jump"|"grow"|"lights"|"boo")))
        })
    {
        return Err(SCENE_LIBRARY);
    }
    let mut changed = o.clone();
    let mut decor = json!({});
    if import {
        let rooms = src["rooms"].as_array().ok_or(err)?;
        let title = src["title"].as_str().ok_or(err)?.trim();
        if src["version"] != 1
            || title.is_empty()
            || title.encode_utf16().count() > 60
            || !(1..=128).contains(&rooms.len())
        {
            return Err(err);
        }
        changed.name = title.into();
        changed.rooms.clear();
        changed.room_icons.clear();
        changed.alarms.clear();
        let mut names = std::collections::HashSet::new();
        for d in rooms {
            let name = d["name"].as_str().ok_or(err)?.trim();
            let symbol = d["symbol"].as_str().ok_or(err)?;
            if name.is_empty()
                || name.encode_utf16().count() > 48
                || symbol.encode_utf16().count() > 32
                || !names.insert(name.to_lowercase())
            {
                return Err(err);
            }
            let k = id();
            changed.rooms.insert(k.clone(), name.into());
            changed.room_icons.insert(k.clone(), symbol.into());
            decor[k] = d.clone();
        }
        let first = changed.rooms.keys().next().unwrap();
        for m in changed.members.values_mut() {
            m.home = first.clone()
        }
    } else {
        let map = src["byRoom"].as_object().ok_or(err)?;
        if map.len() != o.rooms.len() || !map.keys().all(|k| o.rooms.contains_key(k)) {
            return Err(SCENE_ROOMS);
        }
        decor = src["byRoom"].clone();
    }
    for (k, d) in decor.as_object_mut().unwrap() {
        if !valid_room(d, library.len() as u64) {
            if !valid_ball_spot(d) {
                return Err(SCENE_BALL);
            }
            return Err(err);
        }
        if d["objects"].as_array().is_some_and(|items| items.iter().any(|obj|
            obj.get("wireX").is_some() && obj["id"].as_u64()
                .and_then(|id| id.checked_sub(8))
                .and_then(|i| library.get(i as usize))
                .and_then(|item| item.get("printView")).is_none())) {
            return Err(SCENE_WIRE);
        }
        // Archives contain furnishings only. Never restore an earlier day's messages.
        let today = std::time::UNIX_EPOCH.elapsed().unwrap_or_default().as_secs() / 86400;
        if import || d["stickies"]["day"] != today {
            d.as_object_mut().unwrap().remove("stickies");
        }
        d["name"] = json!(changed.rooms[k]);
        d["symbol"] = json!(changed
            .room_icons
            .get(k)
            .map(String::as_str)
            .unwrap_or_default());
    }
    changed.studio = Some(json!({"title":changed.name,"library":library,"byRoom":decor,"rev":rev}));
    Ok(changed)
}
// Library IDs identify objects across rooms; ordinary room equipment is local.
fn personal_placements(scene: &mut Value, repair: bool) -> Res<std::collections::BTreeSet<u64>> {
    let ids: std::collections::BTreeSet<_> = scene["library"].as_array().into_iter()
        .flatten().enumerate().filter(|(_, item)| item.get("printView").is_none())
        .map(|(i, _)| 8 + i as u64).collect();
    let mut used = std::collections::BTreeSet::new();
    if let Some(rooms) = scene.get_mut("byRoom").and_then(Value::as_object_mut) {
        for room in rooms.values_mut() {
            let mut here = std::collections::BTreeSet::new();
            if let Some(objects) = room.get_mut("objects").and_then(Value::as_array_mut) {
                let mut duplicate = false;
                objects.retain(|o| {
                    let Some(id) = o["id"].as_u64().filter(|n| ids.contains(n)) else { return true };
                    if !used.insert(id) { duplicate = true; return false; }
                    here.insert(id);
                    true
                });
                if duplicate && !repair { return Err("Личный предмет уже стоит в избе"); }
            }
            if let Some(slots) = room.get_mut("slots").and_then(Value::as_array_mut) {
                for slot in slots {
                    if let Some(id) = slot.as_u64().filter(|n| ids.contains(n)) {
                        if !here.remove(&id) { *slot = Value::Null; }
                    }
                }
            }
        }
    }
    Ok(used)
}

// Profile ids come from the authenticated connection, never from scene data.
fn owned_scene(o: &Office, request: &Value, mut data: Value, import: bool, rev: u64,
               uid: &str, name: &str) -> Res<Office> {
    let old = o.studio.as_ref().unwrap_or(&Value::Null);
    let before = old["library"].as_array().map(Vec::as_slice).unwrap_or_default();
    let mut ids: Vec<_> = (0..before.len()).map(|i| old["toyCreators"][i].clone()).collect();
    let mut names: Vec<_> = (0..before.len()).map(|i| old["toyOwners"][i].clone()).collect();
    if let Some(edit) = request.get("toyChange") {
        let i = edit["index"].as_u64().filter(|n| *n < before.len() as u64)
            .ok_or("Предмет не найден")? as usize;
        if import || ids[i].as_str() != Some(uid) { return Err("Изменить предмет может только его автор"); }
        data = old.clone();
        // Room creation and removal need not have triggered a furniture save yet.
        let rooms = data["byRoom"].as_object_mut().ok_or("Нет изб")?;
        rooms.retain(|key,_| o.rooms.contains_key(key));
        for key in o.rooms.keys() {
            rooms.entry(key.clone()).or_insert_with(|| json!({"sky":5,"left":0,"right":6}));
        }
        let value = edit.get("value").ok_or("Нет данных предмета")?;
        if value.is_null() {
            ids.remove(i);
            names.remove(i);
            data["library"].as_array_mut().unwrap().remove(i);
            let id = i as u64 + 8;
            let shift = |v: &mut Value| {
                if let Some(n) = v.as_u64().filter(|n| *n > id && *n < 8 + before.len() as u64) {
                    *v = json!(n - 1);
                }
            };
            for room in data["byRoom"].as_object_mut().ok_or("Нет изб")?.values_mut() {
                if let Some(objects) = room.get_mut("objects").and_then(Value::as_array_mut) {
                    objects.retain(|obj| obj["id"] != id);
                    for obj in objects { shift(&mut obj["id"]); }
                }
                if let Some(spent) = room.get_mut("spent").and_then(Value::as_array_mut) {
                    spent.retain(|v| *v != id);
                    for v in spent { shift(v); }
                }
                if let Some(slots) = room.get_mut("slots").and_then(Value::as_array_mut) {
                    for slot in slots {
                        if *slot == id { *slot = Value::Null; } else { shift(slot); }
                    }
                }
            }
        } else {
            data["library"][i] = value.clone();
        }
    } else {
        // Revision checked before owned_scene. Only expand an unchanged
        // photograph at its original index, never a reference in an import.
        if !import {
            if let Some(items) = data.get_mut("library").and_then(Value::as_array_mut) {
                for (i,(item,original)) in items.iter_mut().zip(before).enumerate() {
                    if original.get("printView").is_some() && *item == json!({"printRef":i}) {
                        *item = original.clone();
                    }
                }
            }
        }
        let items = data["library"].as_array().ok_or("Нет библиотеки")?;
        if !items.starts_with(before) {
            return Err("Нельзя заменять общую коллекцию. Для другой копии создай новую деревню");
        }
        for _ in before.len()..items.len() {
            ids.push(if import {Value::Null} else {json!(uid)});
            names.push(if import {Value::Null} else {json!(name)});
        }
    }
    let mut changed = decorate(o, &data, import, rev)?;
    let scene = changed.studio.as_mut().unwrap();
    let placed = personal_placements(scene, import)?;
    if !import && request.get("toyChange").is_none() {
        for id in placed {
            if ids[id as usize - 8].as_str() == Some(uid) { continue; }
            let on_table = old["byRoom"].as_object().is_some_and(|rooms| rooms.values().any(|room|
                room["objects"].as_array().is_some_and(|items| items.iter().any(|o| o["id"] == id))));
            if !on_table { return Err("Достать личный предмет может только его автор"); }
        }
    }
    scene["toyCreators"] = json!(ids);
    scene["toyOwners"] = json!(names);
    Ok(changed)
}
// Same press, five 20 ms frames behind. Never store audio on the host.
fn valid_repair(current: &[u8], old: &[u8]) -> bool {
    (13..=1287).contains(&old.len()) && old[0] == 128 && old[1] & 127 == 111
        && current[8..12] == old[8..12]
        && u16::from_be_bytes([current[2], current[3]])
            .wrapping_sub(u16::from_be_bytes([old[2], old[3]])) == 5
}
fn field_audio(v: &Value) -> String {
    v["data"]
        .as_str()
        .filter(|s| s.len() <= 3600)
        .unwrap_or_default()
        .to_owned()
}

// Both the hub and the photo link have bounded outgoing queues. Keep room
// for speech ahead of music, and for control traffic ahead of either.
enum AudioKind {
    Music,
    Voice,
}

impl AudioKind {
    fn send(self, tx: &mpsc::Sender<Value>, frame: impl FnOnce() -> Value) -> Result<(), ()> {
        use mpsc::error::TrySendError;
        let reserve = match self {
            Self::Music => 16.min(tx.max_capacity() / 3),
            Self::Voice => 4,
        };
        // Check remaining capacity after claiming a slot. Dropping the
        // permit returns that slot without cloning or queuing stale audio.
        match tx.try_reserve() {
            Ok(slot) if tx.capacity() >= reserve => slot.send(frame()),
            Ok(_) | Err(TrySendError::Full(_)) => {}
            Err(TrySendError::Closed(_)) => return Err(()),
        }
        Ok(())
    }
}

fn field(v: &Value, k: &str) -> String {
    v[k].as_str()
        .unwrap_or("")
        .trim()
        .chars()
        .take(100)
        .collect()
}
#[derive(Serialize, Deserialize, Clone)]
struct Member {
    id: String,
    name: String,
    role: String,
    home: String,
}
#[derive(Serialize, Deserialize, Clone)]
struct Office {
    name: String,
    rooms: Map<String, String>,
    #[serde(default)]
    room_icons: Map<String, String>,
    #[serde(default, skip_serializing_if="Map::is_empty")]
    alarms: Map<String,clock::Alarm>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    studio: Option<Value>,
    members: Map<String, Member>,
    invites: Map<String, u64>,
    open: bool,
}
// A reference addresses an item in exactly one prior scene. Full snapshots
// remain self-contained for joining, recovery, imports and legacy clients.
fn compact_studio(old: Option<&Value>, next: &Value, prior: u64) -> Option<Value> {
    let before = old?.get("library")?.as_array()?;
    let mut scene = next.clone();
    let mut reused = false;
    for (i, item) in scene.get_mut("library")?.as_array_mut()?.iter_mut().enumerate() {
        if item.get("printView").is_none() { continue; }
        // Removing a library item shifts subsequent indices by one.
        if let Some(j) = [i, i + 1].into_iter().find(|&j| before.get(j) == Some(&*item)) {
            *item = json!({"printRef":j});
            reused = true;
        }
    }
    reused.then(|| json!({"type":"studio","photoBase":prior,"data":scene}))
}
#[derive(Serialize)]
struct Peer {
    #[serde(skip)]
    photo_refs: bool,
    id: String,
    name: String,
    role: String,
    room: String,
    availability: String,
    look: String,
    badge: String,
    dj: String,
    mood: String,
    until: u64,
    #[serde(rename = "breakAt")]
    break_at: u64,
    presence: String,
    quiet: bool,
    #[serde(rename = "canNudge")]
    can_nudge: bool,
    #[serde(skip)]
    next_nudge: u64,
    #[serde(skip)]
    nudge_until: u64,
    radio: bool,
    #[serde(skip)]
    hall: bool,
    #[serde(skip)]
    tx: mpsc::Sender<Value>,
    #[serde(skip)]
    last: u64,
    #[serde(skip)]
    last_meow: u64,
    #[serde(skip)]
    air_rate: room_air::Rate,
    #[serde(skip)]
    air: bool,
    #[serde(skip)]
    knock: Option<(String, u64)>,
    rhythm: String,
}
impl Peer {
    fn send(&self, mut v: Value) {
        if !self.air && v["type"] == "studio" && v["data"].is_object() {
            room_air::hide_recorder(&mut v["data"]);
        }
        let _ = self.tx.try_send(v);
    }
    fn accepts(&self, scope: &str, room: &str) -> bool {
        self.radio
            && self.presence != "break"
            && match scope {
                "room" => {
                    self.room == room && matches!(self.availability.as_str(), "available" | "focus")
                }
                "hall" => self.hall && self.availability == "available",
                _ => false,
            }
    }
    fn receptive(&self) -> bool {
        !self.quiet && self.availability == "available" && self.presence == "online"
    }
    fn accepts_nudge(&self, sender: &str, room: &str) -> bool {
        self.can_nudge && !self.quiet && self.presence == "online"
            && self.availability == "dnd"
            && self.id != sender && self.room == room
    }
    fn hears_meow(&self, sender: &str, room: &str) -> bool {
        self.id != sender && self.room == room && self.receptive()
    }
    fn expire(&mut self) -> bool {
        if self.until != 0 && self.until <= now() {
            self.mood.clear();
            self.until = 0;
            true
        } else {
            false
        }
    }
}
// Ephemeral, server-authoritative. Send offsets so client clock skew is irrelevant.
struct CatVisit {
    room: String,
    start: u64,
    rise: u64,
    petted: bool,
}
impl CatVisit {
    fn next(peers: &Map<String, Peer>, cabins: &Map<String, String>, previous: Option<&str>, t: u64) -> Self {
        let mut rooms: Vec<_> = peers.values().map(|p| p.room.as_str()).collect();
        rooms.sort_unstable();
        rooms.dedup();
        if let Some(from) = previous {
            rooms.retain(|r| *r != from);
            if rooms.is_empty() {
                rooms.extend(cabins.keys().map(String::as_str).filter(|id| *id != from));
            }
            if rooms.is_empty() {
                rooms.push(from);
            }
        }
        let seed = uuid::Uuid::new_v4().as_u128();
        let room = rooms[seed as usize % rooms.len()].to_owned();
        let walking = previous.is_some_and(|from| from != room);
        let start = t + if walking { 7 } else { 10 + (seed as u64 % 85) };
        Self {
            room,
            start,
            petted: false,
            rise: start + 43 + ((seed >> 64) as u64 % 260),
        }
    }
    fn frame(&self) -> Value {
        let t = now() as i64;
        json!({"room":self.room,"start": self.start as i64 - t, "rise":self.rise as i64 - t})
    }
}
#[derive(Default)]
pub struct Hub {
    tapes: room_air::Tapes,
    play: Map<String, play::Play>,
    cats: Map<String, CatVisit>,
    local: Option<rusqlite::Connection>,
    #[cfg(feature = "standalone")]
    db: Option<tokio_postgres::Client>,
    offices: Map<String, Office>,
    live: Map<String, Map<String, Peer>>,
}
pub type Shared = Arc<Mutex<Hub>>;
type Res<T> = Result<T, &'static str>;
impl Hub {
    async fn save(&mut self, oid: &str, o: Office) -> Res<()> {
        if let Some(db) = &self.local {
            db.execute(
                "REPLACE INTO office(id,data) VALUES (?1,?2)",
                rusqlite::params![oid, json!(o).to_string()],
            )
            .map_err(|_| "Не удалось сохранить офис")?;
        }
        #[cfg(feature = "standalone")]
        if let Some(db) = &self.db {
            let data = json!(o).to_string();
            timeout(Duration::from_secs(4),db.execute("INSERT INTO efir(id,data) VALUES($1,$2) ON CONFLICT(id) DO UPDATE SET data=excluded.data",&[&oid,&data])).await.map_err(|_|"Тайм-аут базы")?.map_err(|_|"Ошибка сохранения")?;
        }
        self.offices.insert(oid.into(), o);
        Ok(())
    }
    async fn login(&mut self, v: Value, tx: mpsc::Sender<Value>) -> Res<(String, String)> {
        let mut oid = field(&v, "office");
        let mut token = field(&v, "token");
        let name = field(&v, "name");
        let create = v["op"] == "create";
        if create {
            #[cfg(feature = "standalone")]
            if self.local.is_none() {
                if let Ok(key) = env::var("EFIR_CREATE_KEY") {
                    if key.is_empty() || key != field(&v, "key") {
                        return Err("Проверь ключ создания");
                    }
                } else if self.db.is_some() {
                    return Err("Создание выключено");
                }
            }
            oid = id();
        }
        let mut o = if create {
            Office {
                name: field(&v, "title"),
                rooms: Map::from([(id(), "Общий".into())]),
                room_icons: Map::new(), alarms: Map::new(),
                studio: None,
                members: Map::new(),
                invites: Map::new(),
                open: true,
            }
        } else {
            self.offices.get(&oid).ok_or("Офис недоступен")?.clone()
        };
        if create || v["op"] == "join" {
            if self.local.is_some() && o.members.len() >= 256 {
                return Err("Лимит профилей домашнего офиса");
            }
            if name.is_empty() || o.name.is_empty() {
                return Err("Заполни имя и название");
            }
            if !create
                && o.invites
                    .get(&hash(&field(&v, "code")))
                    .copied()
                    .unwrap_or(0)
                    <= now()
            {
                return Err("Приглашение недействительно");
            }
            token = id() + &id();
            o.members.insert(
                hash(&token),
                Member {
                    id: id(),
                    name,
                    role: if create { "owner" } else { "member" }.into(),
                    home: o.rooms.keys().next().unwrap().clone(),
                },
            );
            self.save(&oid, o.clone()).await?;
        }
        let m = o.members.get(&hash(&token)).ok_or("Вход отклонён")?;
        let uid = m.id.clone();
        let peers = self.live.entry(oid.clone()).or_default();
        if peers.contains_key(&uid) {
            return Err("Профиль уже подключён");
        }
        let p = Peer {
            photo_refs: v["photoRefs"] == true,
            air: v["air"] == true,
            id: uid.clone(),
            name: m.name.clone(),
            role: m.role.clone(),
            room: m.home.clone(),
            break_at: 0,
            presence: "online".into(),
            availability: "available".into(),
            look: String::new(),badge:String::new(),
            dj: String::new(),
            mood: String::new(),
            until: 0,
            quiet: true,
            can_nudge: false,
            next_nudge: 0,
            nudge_until: 0,
            tx,
            last: 0,
            last_meow: 0,
            air_rate: Default::default(),
            knock: None, rhythm: String::new(),
            radio: false,
            hall: false,
        };
        let initial_table = v["initialTable"] == true;
        p.send(json!({"type":"welcome","ballSpot":true,"toyEditing":true,"photoChunks":v["photoChunks"]==true,"initialTable":initial_table,"id":uid,"office":oid,"token":token,"title":o.name,"home":m.home,"air":self.local.is_some()}));
        // Queue the saved table before the roster makes the cabin visible.
        if initial_table {
            p.send(json!({"type":"studio","data":o.studio}));
        }
        peers.insert(uid.clone(), p);
        self.snapshot(&oid);
        Ok((oid, uid))
    }
    fn rotate_cat(&mut self, oid: &str) {
        let peers = &self.live[oid];
        if peers.is_empty() {
            self.cats.remove(oid);
            return;
        }
        let t = now();
        let previous = self.cats.get(oid);
        if let Some(cat) = previous {
            if cat.rise + 3 > t && self.offices[oid].rooms.contains_key(&cat.room) {
                return;
            }
        }
        let next = CatVisit::next(peers, &self.offices[oid].rooms, previous.map(|v| v.room.as_str()), t);
        let frame = json!({"type":"catVisit","visit":next.frame()});
        self.cats.insert(oid.into(), next);
        for p in peers.values() {
            p.send(frame.clone());
        }
    }
    fn snapshot(&mut self, oid: &str) {
        self.refresh_play(oid);
        let o = &self.offices[oid];
        let peers = &self.live[oid];
        let mut frame = json!({"type":"snapshot","cat":self.cats.get(oid).map(CatVisit::frame),"title":o.name,"rooms":o.rooms,"roomIcons":o.room_icons,"alarms":o.alarms,"serverNow":now(),"open":o.open,"peers":peers.values().collect::<Vec<_>>()});
        self.play_snapshot(oid,&mut frame);
        for p in peers.values() {
            p.send(frame.clone())
        }
    }
    async fn handle(&mut self, oid: &str, uid: &str, v: Value) -> Res<()> {
        if matches!(v["op"].as_str(), Some("reaction" | "listener" | "tapeList" | "tapePut" | "tapeGet")) {
            return self.room_air(oid, uid, &v);
        }
        let op = field(&v, "op");
        let room = field(&v, "room");
        let target = field(&v, "target");
        let o = &self.offices[oid];
        let peers = self.live.get_mut(oid).ok_or("Нет офиса")?;
        let p = peers.get_mut(uid).ok_or("Нет доступа")?;
        let admin = p.role != "member";
        match op.as_str() {
            "kick" | "party" | "toy" => {
                self.play_event(oid,uid,&v);
                return Ok(());
            }
            "alarmMember" => {
                if !room.is_empty() && !o.alarms.get(&room).is_some_and(|a| !a.draft) { return Err("Unknown alarm"); }
                if p.rhythm==room { return Ok(()); }
                p.rhythm=room;
            }
            "ping" => {
                let rev = o.studio.as_ref().and_then(|s| s["rev"].as_u64()).unwrap_or_default();
                p.send(json!({"type":"pong","tableRev":rev,"nudgeActive":p.nudge_until>now()}));
                if !p.expire() {
                    return Ok(());
                }
            }
            "state" => {
                p.presence = match field(&v, "presence").as_str() {
                    "away" => "away",
                    "break" => "break",
                    _ => "online",
                }
                .into();
                p.break_at = match v["breakIn"].as_u64() {
                    Some(n @ 1..=10) if p.presence == "online" => now() + n,
                    _ => 0,
                };
                p.availability = field(&v, "availability");
                p.quiet = v["quiet"] != false;
                p.can_nudge = v["canNudge"] == true && !p.quiet && p.presence == "online"
                    && p.availability == "dnd";
                p.radio = self.local.is_some() && v["radio"] == true;
                p.hall = v["hall"] == true;
                p.look = field(&v, "look");
                p.badge=v["badge"].as_str().filter(|x|x.len()<9500 && image(x,true)).unwrap_or_default().into();
                p.mood = field(&v, "mood");
                p.until = v["until"].as_u64().unwrap_or(0);
                p.expire();
            }
            "move" if o.rooms.contains_key(&room) => {
                p.dj.clear();
                p.room = room
            }
            "catLeave" | "meow" => {
                let Some(cat) = self.cats.get_mut(oid) else { return Ok(()) };
                let t = now();
                if cat.room != p.room || t < cat.start || t >= cat.rise + 3 {
                    return Ok(());
                }
                if op == "catLeave" {
                    cat.rise = 0;
                    self.rotate_cat(oid);
                    return Ok(());
                }
                let timestamp = now();
                if cat.petted || t >= cat.rise || p.last_meow + 4 > timestamp || !p.receptive() {
                    return Ok(());
                }
                p.last_meow = timestamp;
                // Everyone sees the same cat wake up, including muted visitors.
                cat.petted = true;
                cat.rise = cat.rise.min((cat.start + 3).max(t + 1));
                let frame = json!({"type":"catVisit","visit":cat.frame()});
                let here = p.room.clone();
                for listener in peers.values() {
                    listener.send(frame.clone());
                    if !listener.hears_meow(uid, &here) { continue; }
                    listener.send(json!({"type":"meow","room":here}));
                }
                return Ok(());
            }
            "studioGet" => {
                p.send(json!({"type":"studio","data":o.studio}));
                return Ok(());
            }
            "studioSave" | "studioImport" => {
                let import = op == "studioImport";
                if import && p.role != "owner" {
                    return Err("Восстановить офис может только владелец");
                }
                let prior = o
                    .studio
                    .as_ref()
                    .and_then(|d| d["rev"].as_u64())
                    .unwrap_or_default();
                if !import && v["rev"].as_u64() != Some(prior) {
                    p.send(json!({"type":"studio","data":o.studio,"conflict":true}));
                    return Ok(());
                }
                let mut data = v["data"].clone();
                if !p.air && !import {
                    if let Some(old) = &o.studio {
                        room_air::preserve_recorder(old, &mut data);
                    }
                }
                let changed = owned_scene(o, &v, data, import, prior + 1, uid, &p.name)?;
                let data = changed.studio.clone();
                let compact = if import { None } else {
                    data.as_ref().and_then(|next| compact_studio(o.studio.as_ref(), next, prior))
                };
                self.save(oid, changed).await?;
                if import {
                    let first = self.offices[oid].rooms.keys().next().unwrap();
                    for other in self.live.get_mut(oid).unwrap().values_mut() {
                        other.room = first.clone();
                        other.dj.clear();
                        other.send(json!({"type":"home","room":first}));
                    }
                    self.snapshot(oid);
                }
                for other in self.live[oid].values() {
                    if let Some(packet) = compact.as_ref().filter(|_| other.photo_refs) {
                        other.send(packet.clone());
                    } else {
                        other.send(json!({"type":"studio","data":data}));
                    }
                }
                return Ok(());
            }
            "dj" if self.local.is_some() && room == p.room => {
                let source = field(&v, "source");
                if !source.is_empty() || v["clear"] == true {
                    for other in peers.values_mut().filter(|x| x.room == room) {
                        other.dj.clear();
                    }
                }
                peers.get_mut(uid).unwrap().dj = source;
            }
            "music" if self.local.is_some() => {
                if p.dj.is_empty() || p.room != room {
                    return Ok(());
                }
                let data = field_audio(&v);
                if data.is_empty() {
                    return Ok(());
                }
                let frame = json!({"type":"music","from":uid,"room":room,"data":data});
                for other in peers
                    .values()
                    .filter(|x| x.room == room && x.id != uid)
                {
                    let _ = AudioKind::Music.send(&other.tx, || frame.clone());
                }
                return Ok(());
            }
            "rtp" if self.local.is_some() => {
                use base64::{engine::general_purpose::STANDARD, Engine};
                let scope = field(&v, "scope");
                let data = field_audio(&v);
                if !p.accepts(&scope, &room) || p.room != room || data.len() > 1800 {
                    return Ok(());
                }
                let Ok(bytes) = STANDARD.decode(&data) else {
                    return Ok(());
                };
                if !(13..=1287).contains(&bytes.len()) || bytes[0] != 0x80 || bytes[1] & 127 != 111
                {
                    return Ok(());
                }
                let mut frame = json!({"type":"rtp","scope":scope,"room":room,"data":data,"from":uid});
                if let Some(copy) = v["repair"].as_str().filter(|s| s.len() <= 1800) {
                    if let Ok(old) = STANDARD.decode(copy) {
                        if valid_repair(&bytes, &old) {
                            frame["repair"] = Value::String(copy.to_owned());
                        }
                    }
                }
                for listener in peers.values() {
                    if listener.id != uid && listener.accepts(&scope, &room) {
                        let _ = AudioKind::Voice.send(&listener.tx, || frame.clone());
                    }
                }
                return Ok(());
            }
            "voice" => {
                if !matches!(p.availability.as_str(), "available" | "focus") {
                    return Err("Эфир выключен");
                }
                let scope = field(&v, "scope");
                let r = match scope.as_str() {
                    "room" => p.room.clone(),
                    "hall" if p.availability == "available" => "hall".into(),
                    _ => return Err("Канал недоступен"),
                };
                let grant = voice::grant(uid, &p.name, &format!("{oid}-{r}"))
                    .ok_or("На сервере не настроен LiveKit")?;
                p.send(json!({"type":"voice","scope":scope,"room":p.room,"grant":grant}));
                return Ok(());
            }
            "nudge" => {
                let t = now();
                if p.next_nudge > t {
                    return Err("Тихо позвать можно раз в минуту");
                }
                let room = p.room.clone();
                let to = peers.get_mut(&target).filter(|to| to.accepts_nudge(uid, &room))
                    .ok_or("Коллега сейчас недоступен")?;
                to.tx.try_send(json!({"type":"nudge","from":uid,"id":id()}))
                    .map_err(|_|"Коллега сейчас недоступен")?;
                to.nudge_until = t + 300;
                let sender = peers.get_mut(uid).unwrap();
                sender.next_nudge = t + 60;
                sender.send(json!({"type":"ok","op":"nudge"}));
                return Ok(());
            }
            "social" => {
                if p.last + 2 > now() {
                    return Err("Подожди пару секунд");
                }
                p.last = now();
                let kind = field(&v, "kind");
                if ![
                    "coffee", "knock", "later", "busy", "yes", "👋", "🙌", "🫂", "☕", "❤️", "👏",
                    "🎉", "🛟", "😄", "✨", "🌙",
                ]
                .contains(&kind.as_str())
                {
                    return Err("Неизвестный жест");
                }
                if kind == "yes" && !p.receptive() {
                    return Err("Проверь свою доступность");
                }
                if kind == "yes"
                    && !p
                        .knock
                        .take()
                        .is_some_and(|(who, t)| who == target && t > now())
                {
                    return Err("Приглашение истекло");
                }
                if target == uid {
                    return Err("Выбери коллегу");
                }
                let name = p.name.clone();
                let to = peers
                    .get_mut(&target)
                    .filter(|x| x.receptive())
                    .ok_or("Коллега недоступен")?;
                if kind == "knock" {
                    to.knock = Some((uid.into(), now() + 25))
                }
                if kind == "yes" {
                    let channel = format!("{oid}-private-{}", id());
                    let g1 = voice::grant(uid, &name, &channel);
                    let g2 = voice::grant(&target, &to.name, &channel);
                    if let (Some(a), Some(b)) = (g1, g2) {
                        to.send(json!({"type":"private","grant":b,"name":name}));
                        peers[uid]
                            .send(json!({"type":"private","grant":a,"name":peers[&target].name}));
                        return Ok(());
                    }
                }
                to.send(
                    json!({"type":"social","kind":kind,"from":uid,"name":name,"expires":now()+25}),
                );
                return Ok(());
            }
            _ => {
                let mut o = o.clone();
                let title = field(&v, "title");
                if matches!(op.as_str(), "add" | "rename")
                    && (title.encode_utf16().count() > 48
                        || o.rooms.iter().any(|(k, n)| {
                            (op == "add" || k != &room) && n.to_lowercase() == title.to_lowercase()
                        }))
                {
                    return Err("Выбери другое название до 48 знаков");
                }
                let mut reply = None;
                match op.as_str() {
                    "alarm" if room==p.room && o.rooms.contains_key(&room) && v["remove"]==true => {
                        o.alarms.remove(&room);
                    }
                    "alarm" if room==p.room && o.rooms.contains_key(&room) => {
                        let minutes=match v["minutes"].as_u64() {
                            Some(n @ (25|30|45|50))=>n as u32,
                            _=>return Err("Invalid interval"),
                        };
                        let slot=match v["slot"].as_u64() {
                            Some(n @ (0|2|4|6))=>n as u8,
                            _=>return Err("Invalid shelf"),
                        };
                        let table=match &v["table"] {
                            Value::Null=>None,
                            point=>{
                                let [x,y]:[u8;2]=serde_json::from_value(point.clone()).map_err(|_|"Invalid position")?;
                                if x>100 || y>100 {return Err("Invalid position")}
                                Some([x,y])
                            }
                        };
                        let t=now();
                        if let Some(a)=o.alarms.get_mut(&room) {
                            if v["relocate"]==true {
                                a.slot=slot;
                                a.table=table;
                            } else if v["edit"]!=true {
                                return Err("Alarm already placed")
                            } else if a.draft {
                                a.draft=false;
                                a.start=t;
                                a.minutes=minutes;
                            } else {
                                a.change(t,minutes);
                            }
                        }else{
                            if v["edit"]==true || v["relocate"]==true{return Err("Missing alarm")}
                            o.alarms.insert(room,clock::Alarm{slot,minutes,start:t,next:None,table,draft:v["draft"]==true});
                        }
                    }
                    "invite" if admin => {
                        let code = id();
                        o.invites.retain(|_, t| *t > now());
                        if o.invites.len() >= 64 {
                            return Err("Сначала отзови старые ссылки");
                        }
                        o.invites.insert(hash(&code), now() + 86400);
                        reply = Some(json!({"type":"invite","code":code}))
                    }
                    "revoke" if admin => o.invites.clear(),
                    "policy" if admin => o.open = !o.open,
                    "role" if p.role == "owner" && target != uid => {
                        let m = o
                            .members
                            .values_mut()
                            .find(|m| m.id == target)
                            .ok_or("Нет участника")?;
                        m.role = if m.role == "member" {
                            "admin"
                        } else {
                            "member"
                        }
                        .into();
                    }
                    "add" if (admin || o.open) && !title.is_empty() => {
                        if o.rooms.len() >= 128 {
                            return Err("Лимит кабинетов");
                        }
                        let room_id = id();
                        o.rooms.insert(room_id.clone(), title);
                        let icon = field(&v, "icon");
                        if icon.chars().count() > 16 {
                            return Err("Слишком длинный значок");
                        }
                        if !icon.is_empty() {
                            o.room_icons.insert(room_id, icon);
                        }
                    }
                    "rename" if admin && o.rooms.contains_key(&room) && !title.is_empty() => {
                        o.rooms.insert(room, title);
                    }
                    "roomIcon" if admin && o.rooms.contains_key(&room) => {
                        let icon = field(&v, "icon");
                        if icon.chars().count() > 16 {
                            return Err("Слишком длинный значок");
                        }
                        if icon.is_empty() {
                            o.room_icons.remove(&room);
                        } else {
                            o.room_icons.insert(room, icon);
                        }
                    }
                    "home" if o.rooms.contains_key(&room) => {
                        o.members
                            .values_mut()
                            .find(|x| x.id == uid)
                            .ok_or("Нет участника")?
                            .home = room.clone();
                        reply = Some(json!({"type":"home","room":room}))
                    }
                    _ => return Err("Действие недоступно"),
                }
                self.save(oid, o).await?;
                if op == "alarm" && v["remove"] == true {
                    for peer in self.live.get_mut(oid).unwrap().values_mut() {
                        if peer.rhythm == v["room"] {
                            peer.rhythm.clear();
                        }
                    }
                }
                if op == "role" {
                    if let Some(p) = self.live.get_mut(oid).unwrap().get_mut(&target) {
                        p.role = self.offices[oid]
                            .members
                            .values()
                            .find(|m| m.id == target)
                            .unwrap()
                            .role
                            .clone()
                    }
                }
                self.live[oid][uid].send(reply.unwrap_or(json!({"type":"ok","op":op})));
            }
        }
        self.snapshot(oid);
        Ok(())
    }
}

impl Hub {
    /// Only callable by the local host, never through an incoming peer command.
    pub async fn rename_local(&mut self, oid: &str, token: &str, title: &str) -> Res<()> {
        if self.local.is_none() { return Err("Только локальная деревня"); }
        let office = self.offices.get(oid).ok_or("Деревня не найдена")?;
        if !office.members.get(&hash(token)).is_some_and(|m| m.role == "owner") {
            return Err("Нужен профиль владельца");
        }
        let name = village_name(title)?;
        if name == office.name { return Ok(()); }
        let mut changed = office.clone();
        changed.name = name.to_owned();
        if let Some(Value::Object(studio)) = &mut changed.studio {
            studio.insert("title".into(), json!(name));
        }
        self.save(oid, changed).await?;
        if self.live.contains_key(oid) {
            self.snapshot(oid);
        }
        Ok(())
    }

    /// Local tray summary. Do not copy user details or credentials into the UI.
    pub fn local_summary(&self) -> Option<(String, usize)> {
        let (oid, office) = self.offices.iter().next()?;
        let guests = self.live.get(oid).into_iter().flat_map(|live| live.values())
            .filter(|p| p.role != "owner").count();
        Some((office.name.clone(), guests))
    }

    pub fn local(db: rusqlite::Connection) -> Result<Shared, String> {
        db.execute_batch("PRAGMA secure_delete=ON;CREATE TABLE IF NOT EXISTS office(id TEXT PRIMARY KEY,data TEXT NOT NULL)").map_err(|_|"Ошибка базы офиса")?;
        let mut hub = Self::default();
        {
            let mut stmt = db
                .prepare("SELECT id,data FROM office")
                .map_err(|_| "Нет таблицы офиса")?;
            let rows = stmt
                .query_map([], |r| Ok((r.get::<_, String>(0)?, r.get::<_, String>(1)?)))
                .map_err(|_| "Ошибка чтения")?;
            for row in rows {
                let (k, v) = row.map_err(|_| "Ошибка чтения")?;
                let mut office: Office = serde_json::from_str(&v).map_err(|_| "Данные офиса повреждены")?;
                if let Some(scene) = &mut office.studio { personal_placements(scene, true)?; }
                hub.offices.insert(k, office);
            }
        }
        hub.local = Some(db);
        Ok(hub.shared())
    }
}
// Read-only presence for existing members. Never registers a listener or sends a join event.
fn village_roster(hub: &Hub, auth: &Value) -> Option<Value> {
    let oid = field(auth, "office");
    let o = hub.offices.get(&oid)?;
    let member = o.members.get(&hash(&field(auth, "token")))?;
    let mut rooms = vec![Vec::<&str>::new(); o.rooms.len()];
    for p in hub.live.get(&oid).into_iter().flat_map(|live| live.values()) {
        if p.id != member.id {
            if let Some(i) = o.rooms.keys().position(|k| k == &p.room) {
                rooms[i].push(&p.name);
            }
        }
    }
    Some(json!({"type":"roster","rooms":rooms,"title":o.name}))
}

fn village_name(title: &str) -> Res<&str> {
    let name = title.trim();
    if name.is_empty() || name.chars().count() > 30 {return Err("Проверь название")}
    Ok(name)
}

pub fn edit_local(db: &mut rusqlite::Connection, oid: &str, token: &str, title: Option<String>) -> Res<()> {
    let tx=db.transaction().map_err(|_|"Деревня занята")?;
    let raw:String=tx.query_row("SELECT data FROM office WHERE id=?1",[oid],|row|row.get(0))
        .map_err(|_|"Деревня не найдена")?;
    let mut office:Value=serde_json::from_str(&raw).map_err(|_|"Ошибка чтения деревни")?;
    if office["members"][hash(token)]["role"]!="owner" {return Err("Нужен профиль владельца")}
    if let Some(name)=title {
        let name=village_name(&name)?;
        office["name"]=json!(name);
        if office["studio"].is_object(){office["studio"]["title"]=json!(name);}
        tx.execute("UPDATE office SET data=?1 WHERE id=?2",[office.to_string(),oid.to_string()])
    }else{
        tx.execute("DELETE FROM office WHERE id=?1",[oid])
    }.map_err(|_|"Не удалось сохранить изменения")?;
    tx.commit().map_err(|_|"Не удалось сохранить изменения")
}

pub async fn serve(
    h: Shared,
    auth: Value,
    mut rx: mpsc::Receiver<Value>,
    tx: mpsc::Sender<Value>,
    owner: bool,
) {
    if auth["op"] == "roster" {
        let result = village_roster(&*h.lock().await, &auth).unwrap_or_else(||json!({"type":"denied"}));
        let _ = tx.try_send(result);
        return;
    }
    if !owner && !matches!(auth["op"].as_str(), Some("login" | "join")) {
        let _ = tx.try_send(json!({"type":"denied","msg":"Вход только по приглашению"}));
        return;
    }

    let chunks = auth["photoChunks"] == true;
    let (to_link, mut outgoing) = mpsc::channel(64);
    let mut link = photo_link::Link::default();
    let login = h.lock().await.login(auth, if chunks { to_link } else { tx.clone() }).await;
    let (oid, uid) = match login {
        Ok(pair) => pair,
        Err(msg) => {
            let _ = tx.try_send(json!({"type":"denied","msg":msg}));
            return;
        }
    };
    let mut tick = interval(Duration::from_secs(1));
    let mut count = 0;
    let mut drag_frames = 0;
    let mut voice_frames = 0;
    let mut music_frames = 0;
    let mut idle = 0;
    loop {
        tokio::select! {
            _ = tick.tick() => {
                count=0;
                drag_frames=0;
                voice_frames=0;
                music_frames=0;
                idle+=1;
                if idle>40 {break}
                let mut hub=h.lock().await;
                hub.rotate_cat(&oid);
                if hub.live.get_mut(&oid).and_then(|x|x.get_mut(&uid)).is_some_and(Peer::expire){
                    hub.snapshot(&oid)
                }
            },
            _ = tx.closed() => break,
            frame = outgoing.recv(), if chunks => {
                let Some(frame) = frame else {break};
                if link.forward(frame, &tx).is_err() {break}
            },
            frame = rx.recv() => {
                let Some(mut s)=frame else {break};
                idle=0;
                if chunks {
                    if s["op"]=="photoAck" {
                        if link.ack(s["seq"].as_u64(), &tx).is_err() {break}
                        if link.busy() || !link.refresh {continue}
                        link.refresh=false;
                        s=json!({"op":"studioGet"});
                    } else if s["op"]=="photoPart" {
                        match link.upload(&s,&tx) {
                            Ok(Some(packet)) => s=packet,
                            Ok(None) => continue,
                            Err(()) => break,
                        }
                    } else if s["op"]=="studioGet" && link.busy() {
                        continue;
                    }
                }
                if s["op"]=="rtp" || s["op"]=="music" {
                    // Independent burst budgets: music cannot consume the radio allowance.
                    if s["op"]=="rtp" {voice_frames+=1} else {music_frames+=1}
                    if voice_frames+music_frames>240 {break}
                    if (s["op"]=="rtp" && voice_frames>110) ||
                       (s["op"]=="music" && music_frames>80) {continue}
                } else if s["op"]=="toy" && s["data"]["kind"]=="drag" {
                    drag_frames+=1;
                    if drag_frames>60 {break}
                    if drag_frames>24 || s.to_string().len()>1024 {continue}
                } else {
                    count+=1;
                    if count>15 {break}
                }
                let saving = s["op"] == "studioSave";
                let result=h.lock().await.handle(&oid,&uid,s).await;
                if let Err(msg)=result {
                    let mut reply = json!({"type":"error","msg":msg});
                    if saving {
                        reply["op"] = json!("studioSave");
                        reply["code"] = json!(match msg {
                            SCENE_BALL => "sceneBall",
                            SCENE_LIBRARY => "sceneLibrary",
                            SCENE_ROOMS => "sceneRooms",
                            SCENE_WIRE => "sceneWire",
                            SCENE_SIZE => "sceneSize",
                            SCENE_FORMAT => "sceneFormat",
                            _ => "scene",
                        });
                    }
                    if tx.try_send(reply).is_err(){break}
                }
            }
        }
    }
    let mut hub = h.lock().await;
    hub.live.get_mut(&oid).unwrap().remove(&uid);
    hub.rotate_cat(&oid);
    hub.snapshot(&oid)
}
#[cfg(test)]
mod tests {
    use super::*;
    fn village_fixture() -> Office {
        let mut members = Map::new();
        for role in ["member", "owner"] {
            members.insert(hash(role), Member {
                id: role.into(), name: role.into(), role: role.into(), home: "a".into(),
            });
        }
        Office {
            name: "Oak".into(),
            rooms: Map::from([("a".into(), "First".into()), ("b".into(), "Second".into())]),
            room_icons: Map::new(), alarms: Map::new(), studio: None, members, invites: Map::new(), open: true,
        }
    }

    #[tokio::test]
    async fn nudge_reaches_only_target_and_expires_on_host_clock() {
        let mut hub = Hub::default();
        hub.offices.insert("v".into(), village_fixture());
        let mut clients = Vec::new();
        for uid in ["a", "b", "c"] {
            let mut p = peer();
            p.id = uid.into();
            p.room = "b".into();
            let (tx, rx) = mpsc::channel(16);
            p.tx = tx;
            clients.push(rx);
            hub.live.entry("v".into()).or_default().insert(uid.into(),p);
        }
        hub.handle("v","b",json!({"op":"state","availability":"dnd","presence":"online",
            "quiet":false,"canNudge":true})).await.unwrap();
        for rx in &mut clients {
            while rx.try_recv().is_ok() {}
        }
        let call = json!({"op":"nudge","target":"b"});
        hub.handle("v","a",call.clone()).await.unwrap();
        assert_eq!(clients[0].try_recv().unwrap()["op"], "nudge");
        let msg = clients[1].try_recv().unwrap();
        assert_eq!(msg["type"],"nudge");
        assert_eq!(msg["from"],"a");
        assert!(clients[2].is_empty());
        assert!(hub.handle("v","a",call).await.is_err());
        for active in [true,false] {
            if !active {
                hub.live.get_mut("v").unwrap().get_mut("b").unwrap().nudge_until = now();
            }
            hub.handle("v","b",json!({"op":"ping"})).await.unwrap();
            assert_eq!(clients[1].try_recv().unwrap()["nudgeActive"],active);
        }
    }

    #[tokio::test]
    async fn village_roster_requires_membership_without_joining() {
        let mut hub = Hub::default();
        hub.offices.insert("v".into(), village_fixture());
        let mut owner = peer();
        owner.id = "owner".into();
        owner.name = "Pat".into();
        owner.room = "b".into();
        let (notify, events) = mpsc::channel(8);
        owner.tx = notify;
        hub.live.insert("v".into(), Map::from([(owner.id.clone(), owner)]));
        let shared = Arc::new(Mutex::new(hub));
        for (office, token, expected) in [
            ("v", "invalid", json!({"type":"denied"})),
            ("missing", "member", json!({"type":"denied"})),
            ("v", "member", json!({"type":"roster","rooms":[[],["Pat"]],"title":"Oak"})),
            ("v", "owner", json!({"type":"roster","rooms":[[],[]],"title":"Oak"})),
        ] {
            let (tx, mut replies) = mpsc::channel(8);
            let (_, rx) = mpsc::channel(1);
            serve(shared.clone(), json!({"op":"roster","office":office,"token":token}), rx, tx, false).await;
            assert_eq!(replies.recv().await, Some(expected));
            assert!(replies.recv().await.is_none());
            assert!(events.is_empty());
            let h = shared.lock().await;
            assert_eq!(h.live["v"].len(), 1);
            assert!(h.live["v"].contains_key("owner"));
            assert_eq!(h.offices["v"].members.len(), 2);
        }
    }

    #[tokio::test]
    async fn store_alarm_in_current_room_only() {
        let shared = Hub::local(rusqlite::Connection::open_in_memory().unwrap()).unwrap();
        let mut h = shared.lock().await;
        h.save("v", village_fixture()).await.unwrap();
        let mut clients = Vec::new();
        for uid in ["owner", "member"] {
            let (tx, rx) = mpsc::channel(16);
            h.login(json!({"op":"login","office":"v","token":uid}), tx).await.unwrap();
            clients.push(rx);
        }
        for room in ["a","b"] {
            h.live.get_mut("v").unwrap().get_mut("owner").unwrap().room = room.into();
            h.handle("v","owner",json!({"op":"alarm","room":room,"minutes":45,"slot":4})).await.unwrap();
        }
        h.live.get_mut("v").unwrap().get_mut("member").unwrap().room = "a".into();
        h.handle("v","owner",json!({"op":"alarmMember","room":"a"})).await.unwrap();
        assert!(h.handle("v","member",json!({"op":"alarm","room":"b","remove":true})).await.is_err());
        for rx in &mut clients { while rx.try_recv().is_ok() {} }
        h.handle("v","member",json!({"op":"alarm","room":"a","remove":true})).await.unwrap();
        assert!(h.live["v"]["owner"].rhythm.is_empty());
        for rx in &mut clients {
            let frame = std::iter::from_fn(||rx.try_recv().ok()).find(|v|v["type"]=="snapshot").unwrap();
            assert!(frame["alarms"]["a"].is_null());
            assert_eq!(frame["alarms"]["b"]["minutes"],45);
        }
        let reopened = Hub::local(h.local.take().unwrap()).unwrap();
        let db = reopened.lock().await;
        assert!(!db.offices["v"].alarms.contains_key("a"));
        assert!(db.offices["v"].alarms.contains_key("b"));
    }

    #[tokio::test]
    async fn live_rename_reaches_both_clients_and_survives_restart() {
        let shared = Hub::local(rusqlite::Connection::open_in_memory().unwrap()).unwrap();
        let mut h = shared.lock().await;
        let mut village = village_fixture();
        village.studio = Some(json!({"title":"Oak","rev":8,"library":[]}));
        h.save("v", village).await.unwrap();
        let mut clients = Vec::new();
        for token in ["owner", "member"] {
            let (tx, rx) = mpsc::channel(16);
            h.login(json!({"op":"login","office":"v","token":token}), tx).await.unwrap();
            clients.push(rx);
        }
        for client in &mut clients {
            while client.try_recv().is_ok() {}
        }
        for (token, name) in [("member","Hidden"),("invalid","Hidden"),("owner","  ")] {
            assert!(h.rename_local("v",token,name).await.is_err());
        }
        assert_eq!(h.offices["v"].name, "Oak");
        h.rename_local("v","owner","  Марквиз  ").await.unwrap();
        for client in &mut clients {
            let frame = client.try_recv().unwrap();
            assert_eq!(frame["type"], "snapshot");
            assert_eq!(frame["title"], "Марквиз");
            assert_eq!(frame["peers"].as_array().unwrap().len(), 2);
        }
        let reopened = Hub::local(h.local.take().unwrap()).unwrap();
        let db = reopened.lock().await;
        assert_eq!(db.offices["v"].name, "Марквиз");
        assert_eq!(db.offices["v"].studio.as_ref().unwrap()["title"], "Марквиз");
        assert_eq!(db.offices["v"].studio.as_ref().unwrap()["rev"], 8);
    }

    #[tokio::test]
    async fn edit_local_is_owner_only_and_persists_changes() {
        let shared = Hub::local(rusqlite::Connection::open_in_memory().unwrap()).unwrap();
        let mut h = shared.lock().await;
        h.save("v", village_fixture()).await.unwrap();
        h.save("other", village_fixture()).await.unwrap();
        let db = h.local.as_mut().unwrap();
        let read = |db: &rusqlite::Connection, oid: &str| {
            let raw: String = db.query_row("SELECT data FROM office WHERE id=?1", [oid], |r| r.get(0)).unwrap();
            serde_json::from_str::<Value>(&raw).unwrap()
        };
        let original = read(db, "v");
        for token in ["member", "unknown"] {
            assert!(edit_local(db, "v", token, Some("Forbidden".into())).is_err());
            assert!(edit_local(db, "v", token, None).is_err());
        }
        for title in ["  ".into(), "x".repeat(31)] {
            assert!(edit_local(db, "v", "owner", Some(title)).is_err());
        }
        assert_eq!(read(db, "v"), original);
        edit_local(db, "v", "owner", Some("  Maple  ".into())).unwrap();
        let mut renamed = original.clone();
        renamed["name"] = json!("Maple");
        assert_eq!(read(db, "v"), renamed);
        edit_local(db, "v", "owner", None).unwrap();
        assert_eq!(db.query_row("SELECT COUNT(*) FROM office WHERE id='v'", [], |r| r.get::<_, u64>(0)).unwrap(), 0);
        assert!(edit_local(db, "v", "owner", None).is_err());
        assert_eq!(read(db, "other"), original);
    }

    fn peer() -> Peer {
        Peer {
            photo_refs: false,
            air: true,
            id: id(),
            name: String::new(),
            role: "member".into(),
            room: id(),
            availability: "available".into(),
            look: String::new(),badge:String::new(),
            dj: String::new(),
            mood: "awake".into(),
            until: now() - 1,
            break_at: 0,
            presence: "online".into(),
            quiet: false,
            can_nudge: false,
            next_nudge: 0,
            nudge_until: 0,
            tx: mpsc::channel(4).0,
            last: 0,
            last_meow: 0,
            air_rate: Default::default(),
            knock: None, rhythm: String::new(),
            radio: false,
            hall: false,
        }
    }
    #[test]
    fn only_one_kick_and_party_update_per_revision() {
        let a=peer();
        let b=peer();
        let first=a.room.clone();
        let second=b.room.clone();
        play::assert_kicks(&first,&second);
    }
    #[test]
    fn repair_is_bound_to_press_and_sequence() {
        let mut current = [0u8; 13];
        current[..4].copy_from_slice(&[128,111,0,2]);
        let mut old = current;
        old[2..4].copy_from_slice(&65533u16.to_be_bytes());
        assert!(valid_repair(&current, &old));
        assert!(!valid_repair(&current, &current));
        old[10] = 4;
        assert!(!valid_repair(&current, &old));
        assert!(!valid_repair(&current, &[]));
    }
    #[test]
    fn ball_spot_is_optional_and_bounded() {
        let mut d = json!({"sky":0,"left":1,"right":6});
        assert!(valid_room(&d,0));
        for point in [json!({"x":0,"y":100}),json!({"x":42.2,"y":11.9})] {
            d["ballSpot"]=point;
            assert!(valid_room(&d,0));
        }
        for point in [Value::Null,json!({"x":0}),json!({"x":0,"y":-1}),
            json!({"x":101,"y":0}),json!({"x":"0","y":0}),json!({"x":0,"y":0,"z":1})] {
            d["ballSpot"]=point;
            assert!(!valid_room(&d,0));
        }
    }
    #[test]
    fn toy_save_validation() {
        let mut d=json!({"sky":0,"left":1,"right":6,"day":"Sat","spent":[101],"transfers":{"1100":-1},
            "slots":[1483],"craterX":0.5,"objects":[{"id":1483,"x":33,"y":88,"magic":true,"bites":2,"roll":124}]});
        assert!(valid_room(&d,0));
        d["objects"][0]["photo"]=json!("not allowed");
        assert!(!valid_room(&d,0));
    }
    #[test]
    fn cat_moves_to_another_occupied_room_when_possible() {
        let first = peer();
        let other = peer();
        let a = first.room.clone();
        let b = other.room.clone();
        let mut peers = Map::from([(first.id.clone(), first)]);
        let mut cabins = Map::from([(a.clone(), "Home".into())]);
        let alone = CatVisit::next(&peers, &cabins, Some(&a), 100);
        assert_eq!(alone.room, a);
        assert!(alone.start >= 110);
        cabins.insert(b.clone(), "Neighbor".into());
        assert_eq!(CatVisit::next(&peers, &cabins, Some(&a), 100).room, b);
        cabins.insert("empty".into(), "Empty".into());
        peers.insert(other.id.clone(), other);
        let visit = CatVisit::next(&peers, &cabins, Some(&a), 100);
        assert_eq!(visit.room, b);
        assert_eq!(visit.start,107);
        assert!(visit.rise >= visit.start + 43);
    }
    #[test]
    fn meow_only_reaches_available_room_neighbours() {
        let mut p = peer();
        assert!(p.hears_meow("neighbour", &p.room));
        assert!(!p.hears_meow(&p.id, &p.room));
        assert!(!p.hears_meow("neighbour", "another-room"));
        p.quiet = true;
        assert!(!p.hears_meow("neighbour", &p.room));
        p.quiet = false;
        p.presence = "break".into();
        assert!(!p.hears_meow("neighbour", &p.room));
    }
    #[test]
    fn radio_policy() {
        let mut p = peer();
        assert!(!p.accepts("room", &p.room));
        p.radio = true;
        assert!(p.accepts("room", &p.room));
        assert!(!p.accepts("room", "other"));
        assert!(!p.accepts("hall", "other"));
        p.hall = true;
        assert!(p.accepts("hall", "other"));
        p.availability = "focus".into();
        assert!(p.accepts("room", &p.room));
        assert!(!p.accepts("hall", &p.room));
        for mode in ["dnd", "meeting", "off"] {
            p.availability = mode.into();
            assert!(!p.accepts("room", &p.room));
            assert!(!p.accepts("hall", &p.room))
        }
        p.availability = "available".into();
        p.presence = "break".into();
        assert!(!p.accepts("room", &p.room));
        assert!(!p.accepts("hall", &p.room))
    }
    #[test]
    fn expiry() {
        let mut p = peer();
        assert!(p.expire());
        assert_eq!(p.mood, "");
        assert!(!p.expire())
    }
    #[test]
    fn quiet_nudge_only_for_opted_in_busy_peers_here() {
        let mut p = peer();
        let room = p.room.clone();
        p.availability = "dnd".into();
        assert!(!p.accepts_nudge("other",&room));
        p.can_nudge = true;
        p.availability = "focus".into();
        assert!(!p.accepts_nudge("other",&room));
        p.availability = "dnd".into();
        assert!(p.accepts_nudge("other",&room));
        assert!(!p.receptive());
        assert!(!p.accepts_nudge("other","elsewhere"));
        assert!(!p.accepts_nudge(&p.id,&room));
        p.quiet = true;
        assert!(!p.accepts_nudge("other",&room));
        p.quiet = false;
        p.presence = "break".into();
        assert!(!p.accepts_nudge("other",&room));
        p.presence = "online".into();
        for mode in ["meeting","off","available"] {
            p.availability = mode.into();
            assert!(!p.accepts_nudge("other",&room));
        }
    }
    #[test]
    fn quiet_takes_priority() {
        let mut p = peer();
        assert!(p.receptive());
        for a in ["dnd", "focus", "meeting", "off"] {
            p.availability = a.into();
            assert!(!p.receptive())
        }
        p.availability = "available".into();
        p.quiet = true;
        assert!(!p.receptive())
    }
    #[test]
    fn shelf_and_print_payload() {
        let mut room = json!({"left":0,"right":6,"sky":1,"lampReady":true,
            "slots":[null,null,null,null,null,null,null,null,null,null,null,111],
            "objects":[{"id":111,"x":90,"y":60},{"id":112,"x":71,"y":14},
                       {"id":8,"rackX":33.5,"x":33,"y":26,"pinnedPrint":true}]});
        assert!(valid_room(&room,1));
        assert!(!valid_room(&room,0));
        room["slots"][0] = json!(8);
        assert!(!valid_room(&room,1));
        room["slots"][0] = Value::Null;
        room["objects"][2]["wireX"] = json!(38.25);
        assert!(!valid_room(&room,1));
        room["objects"][2].as_object_mut().unwrap().remove("pinnedPrint");
        assert!(valid_room(&room,1));
        room["slots"][0] = json!(8);
        assert!(!valid_room(&room,1));
        room["slots"][0] = Value::Null;
        room["objects"][2]["wireX"] = json!(101);
        assert!(!valid_room(&room,1));
        room["objects"][2].as_object_mut().unwrap().remove("wireX");
        room["objects"][0]["pinnedPrint"] = json!(true);
        assert!(!valid_room(&room,1));
        room["objects"][0].as_object_mut().unwrap().remove("pinnedPrint");
        room["slots"].as_array_mut().unwrap().push(Value::Null);
        assert!(!valid_room(&room,1));
    }
    #[test]
    fn compact_photos_follow_revision_and_deletions() {
        let photo = json!({"url":"small","printView":"large"});
        let old = json!({"rev":4,"library":[{"title":"pet"},photo]});
        let next = json!({"rev":5,"library":[photo,{"printView":"new"}]});
        let packet = compact_studio(Some(&old), &next, 4).unwrap();
        assert_eq!(packet["photoBase"], 4);
        assert_eq!(packet["data"]["library"][0], json!({"printRef":1}));
        assert_eq!(packet["data"]["library"][1]["printView"], "new");
        assert_eq!(next["library"][0],photo);
        assert!(compact_studio(None,&next,0).is_none());
        assert!(compact_studio(Some(&old),&json!({"library":[]}),4).is_none());
    }
    #[test]
    fn shared_board_payload() {
        let mut room = json!({"left":0,"right":6,"sky":1,"boardTable":true,"boardStored":false,
          "slots":[null,110,6],"objects":[{"id":110,"x":55,"y":0}],
          "stickies":{"day":1,"notes":[{"text":"Напомнить","author":"A","color":2,"done":false}]}});
        assert!(valid_room(&room,0));
        room["slots"][0] = json!(110);
        assert!(!valid_room(&room,0));
        room["slots"] = json!([]);
        room["stickies"]["notes"][0]["reactions"] = json!([{"by":"a","kind":0},{"by":"b","kind":4}]);
        assert!(valid_room(&room,0));
        room["stickies"]["notes"][0]["text"] = json!("");
        for bad in ["0".repeat(2304), "1".repeat(2303), "!".repeat(2304)] {
            room["stickies"]["notes"][0]["drawing"] = json!(bad);
            assert!(!valid_room(&room,0));
        }
        room["stickies"]["notes"][0]["drawing"] = json!("z".repeat(2304));
        assert!(valid_room(&room,0));
        room["stickies"]["notes"][0]["drawing"] = json!("z".repeat(4096));
        assert!(valid_room(&room,0));
        room["stickies"]["notes"][0]["reactions"][1]["by"] = json!("a");
        assert!(!valid_room(&room,0));
        room["stickies"]["notes"][0]["reactions"] = json!([{"by":"a","kind":5}]);
        assert!(!valid_room(&room,0));
        room["stickies"]["notes"][0].as_object_mut().unwrap().remove("reactions");
        room["stickies"]["notes"][0]["color"] = json!(4);
        assert!(!valid_room(&room,0));
    }
    #[test]
    fn toy_permissions_follow_profile_not_name_or_seat() {
        let o=Office{name:"A".into(), rooms:Map::from([("a".into(),"Home".into()),("b".into(),"Two".into())]),
            room_icons:Map::new(),alarms:Map::new(),studio:None,members:Map::new(),invites:Map::new(),open:true};
        let toy=json!({"title":"cat","url":"data:image/png;base64,iVBORw0KGgo="});
        let room=json!({"sky":1,"left":1,"right":6,"slots":[8,9],"objects":[{"id":8,"x":1,"y":1},{"id":9,"x":2,"y":3}]});
        let mut data=json!({"library":[toy,toy],"byRoom":{"a":room,"b":room},"toyCreators":["fake"]});
        assert!(owned_scene(&o,&Value::Null,data.clone(),false,1,"alice","Sam").is_err());
        let mut legacy=data.clone();
        personal_placements(&mut legacy,true).unwrap();
        assert_eq!(legacy["byRoom"]["b"]["slots"],json!([null,null]));
        assert_eq!(legacy["byRoom"]["b"]["objects"],json!([]));
        data["byRoom"]["b"]=json!({"sky":1,"left":1,"right":6,"objects":[]});
        let a=owned_scene(&o,&Value::Null,data.clone(),false,1,"alice","Sam").unwrap();
        let mut moved_item=data.clone();
        moved_item["byRoom"]["b"]=room.clone();
        moved_item["byRoom"]["a"]=json!({"sky":1,"left":1,"right":6});
        assert!(owned_scene(&a,&Value::Null,moved_item,false,2,"bob","Sam").is_ok());
        let mut stored=data.clone();
        stored["byRoom"]["a"]["objects"]=json!([]);
        stored["byRoom"]["a"]["slots"]=json!([]);
        let hidden=owned_scene(&a,&Value::Null,stored,false,2,"bob","Sam").unwrap();
        assert!(owned_scene(&hidden,&Value::Null,data.clone(),false,3,"bob","Sam").is_err());
        assert!(owned_scene(&hidden,&Value::Null,data.clone(),false,3,"alice","Sam").is_ok());
        let mut photo=data.clone();
        photo["library"][0]["printView"]=toy["url"].clone();
        assert!(owned_scene(&o,&Value::Null,photo.clone(),false,1,"alice","Sam").is_ok());
        let printed=owned_scene(&o,&Value::Null,photo.clone(),false,1,"alice","Sam").unwrap();
        let mut hung=photo.clone();
        hung["byRoom"]["a"]["slots"][0]=Value::Null;
        hung["byRoom"]["a"]["objects"][0]["wireX"]=json!(46.125);
        assert!(owned_scene(&printed,&Value::Null,hung.clone(),false,2,"bob","Alex").is_ok());
        hung["byRoom"]["a"]["slots"][1]=Value::Null;
        hung["byRoom"]["a"]["objects"][1]["wireX"]=json!(73);
        assert!(owned_scene(&printed,&Value::Null,hung,false,2,"bob","Alex").is_err());
        let mut refs=photo.clone();
        refs["library"][0]=json!({"printRef":0});
        let moved=owned_scene(&printed,&Value::Null,refs.clone(),false,2,"bob","Alex").unwrap();
        assert_eq!(moved.studio.unwrap()["library"],photo["library"]);
        assert!(owned_scene(&printed,&Value::Null,refs.clone(),true,2,"bob","Alex").is_err());
        refs["library"][0]=json!({"printRef":1});
        assert!(owned_scene(&printed,&Value::Null,refs,false,2,"bob","Alex").is_err());
        photo["library"][0]["printView"]=json!("invalid");
        assert!(owned_scene(&o,&Value::Null,photo,false,1,"alice","Sam").is_err());
        let del=json!({"toyChange":{"index":0,"value":null}});
        let mut edit=json!({"toyChange":{"index":0,"value":toy}});
        edit["toyChange"]["value"]["title"]=json!("new");
        for req in [&edit,&del] {
            assert!(owned_scene(&a,req,Value::Null,false,2,"bob","Sam").is_err());
        }
        data["library"][0]["title"]=json!("fake");
        assert!(owned_scene(&a,&Value::Null,data,false,2,"bob","Sam").is_err());
        let b=owned_scene(&a,&edit,Value::Null,false,2,"alice","Sam").unwrap();
        assert_eq!(b.studio.as_ref().unwrap()["library"][0]["title"],"new");
        let c=owned_scene(&b,&del,Value::Null,false,3,"alice","Sam").unwrap().studio.unwrap();
        assert_eq!(c["toyCreators"],json!(["alice"]));
        assert_eq!(c["byRoom"]["a"]["slots"],json!([null,8]));
        assert_eq!(c["byRoom"]["a"]["objects"],json!([{"id":8,"x":2,"y":3}]));
        assert_eq!(c["byRoom"]["b"]["objects"],json!([]));
    }
    #[test]
    fn archive_decorations_only() {
        let office = Office {
            name: "A".into(),
            rooms: Map::new(),
            room_icons: Map::new(), alarms: Map::new(),
            studio: None,
            members: Map::new(),
            invites: Map::new(),
            open: true,
        };
        let mut data = json!({"version":1,"title":"B","library":[],"rooms":[
            {"name":"Room","symbol":"","sky":1,"left":1,"right":6,
             "objects":[{"id":103,"x":33,"y":88}]}
        ]});
        let restored = decorate(&office, &data, true, 3).unwrap();
        assert_eq!(restored.name, "B");
        assert_eq!(restored.rooms.len(), 1);
        assert_eq!(restored.studio.as_ref().unwrap()["rev"], 3);
        assert!(decorate(&restored, restored.studio.as_ref().unwrap(), false, 4).is_ok());
        data["rooms"][0]["picture"] = json!("https://example.com");
        assert!(decorate(&office, &data, true, 3).is_err());
        data["rooms"][0].as_object_mut().unwrap().remove("picture");
        data["rooms"][0]["objects"][0]["id"] = json!(9);
        assert!(decorate(&office, &data, true, 3).is_err());
    }
    #[test]
    fn storage_schema_has_no_live_data() {
        let o = Office {
            name: "A".into(),
            rooms: Map::new(),
            room_icons: Map::new(), alarms: Map::new(),
            studio: None,
            members: Map::new(),
            invites: Map::new(),
            open: true,
        };
        let saved = json!(o);
        assert_eq!(saved.as_object().unwrap().len(), 6);
        for k in [
            "mood",
            "presence",
            "peers",
            "gestures",
            "audio",
            "availability",
        ] {
            assert!(saved.get(k).is_none())
        }
    }
    #[test]
    fn old_offices_load_without_room_icons() {
        let old = r#"{"name":"Old","rooms":{"r":"General"},"members":{},"invites":{},"open":true}"#;
        let office: Office = serde_json::from_str(old).unwrap();
        assert!(office.room_icons.is_empty());
    }
    #[test]
    fn token_hash() {
        let token = id() + &id();
        assert_ne!(hash(&token), token);
        assert_eq!(hash(&token).len(), 64)
    }
}

#[cfg(feature = "standalone")]
pub async fn standalone() -> (String, Shared) {
    let mut hub = Hub::default();
    let addr = if env::args().any(|a| a == "--memory") {
        "127.0.0.1:8787".to_string()
    } else {
        let (db, conn) = tokio_postgres::connect(
            &env::var("DATABASE_URL").expect("DATABASE_URL or --memory"),
            tokio_postgres::NoTls,
        )
        .await
        .expect("PostgreSQL unavailable");
        tokio::spawn(async move {
            let _ = conn.await;
        });
        db.batch_execute("CREATE TABLE IF NOT EXISTS efir(id TEXT PRIMARY KEY,data TEXT NOT NULL)")
            .await
            .unwrap();
        for row in db.query("SELECT id,data FROM efir", &[]).await.unwrap() {
            hub.offices.insert(
                row.get(0),
                serde_json::from_str(row.get::<_, &str>(1)).unwrap(),
            );
        }
        hub.db = Some(db);
        env::var("LISTEN").unwrap_or("127.0.0.1:8787".into())
    };
    (addr, hub.shared())
}
