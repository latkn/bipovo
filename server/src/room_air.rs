use super::{id, Hub, Map, Res, Shared};
use base64::{engine::general_purpose::STANDARD, Engine};
use chrono::{Local, NaiveDate};
use serde::Serialize;
use serde_json::{json, Value};
use std::{sync::Arc, time::Duration};
use tokio::{sync::Mutex, time::Instant};

const TAPE_LIMIT: usize = 6;
const DATA_LIMIT: usize = 200_000;

#[derive(Default)]
pub(super) struct Rate {
    reaction: Option<Instant>,
    put: Option<Instant>,
    get: Option<Instant>,
}

fn allow(last: &mut Option<Instant>, milliseconds: u64) -> bool {
    let now = Instant::now();
    if last.is_some_and(|at| now.duration_since(at) < Duration::from_millis(milliseconds)) {
        return false;
    }
    *last = Some(now);
    true
}

#[derive(Serialize)]
struct Tape {
    id: String,
    name: String,
    at: i64,
    seconds: u64,
    #[serde(skip)]
    data: String,
}

#[derive(Default)]
pub(super) struct Tapes {
    day: Option<NaiveDate>,
    offices: Map<String, Map<String, Vec<Tape>>>,
}

fn tape_list(room: &str, items: &[Tape]) -> Value {
    json!({"type":"tapes","room":room,"items":items})
}

fn valid_data(data: &str, seconds: u64) -> bool {
    if data.len() > DATA_LIMIT || !(1..=30).contains(&seconds) {
        return false;
    }
    let Ok(bytes) = STANDARD.decode(data) else {
        return false;
    };
    let mut remaining = bytes.as_slice();
    let mut frames = 0u64;
    while !remaining.is_empty() {
        let Some([hi, lo]) = remaining.first_chunk::<2>() else {
            return false;
        };
        let len = usize::from(u16::from_be_bytes([*hi, *lo]));
        if !(1..=1275).contains(&len) || len + 2 > remaining.len() {
            return false;
        }
        frames += 1;
        if frames > 1500 {
            return false;
        }
        remaining = &remaining[len + 2..];
    }
    frames.div_ceil(50) == seconds
}

impl Hub {
    pub(super) fn shared(self) -> Shared {
        let hub = Arc::new(Mutex::new(self));
        if let Ok(runtime) = tokio::runtime::Handle::try_current() {
            let weak = Arc::downgrade(&hub);
            runtime.spawn(async move {
                let mut tick = tokio::time::interval(Duration::from_secs(1));
                loop {
                    tick.tick().await;
                    let Some(hub) = weak.upgrade() else { break };
                    hub.lock().await.expire_tapes(Local::now().date_naive());
                }
            });
        }
        hub
    }

    fn expire_tapes(&mut self, day: NaiveDate) {
        if self.tapes.day == Some(day) {
            return;
        }
        self.tapes.day = Some(day);
        for (office, rooms) in std::mem::take(&mut self.tapes.offices) {
            if let Some(peers) = self.live.get(&office) {
                for peer in peers.values().filter(|p| rooms.contains_key(&p.room)) {
                    peer.send(tape_list(&peer.room, &[]));
                }
            }
        }
    }

    pub(super) fn room_air(&mut self, office: &str, uid: &str, v: &Value) -> Res<()> {
        let time = Local::now();
        self.expire_tapes(time.date_naive());
        let peers = self.live.get_mut(office).ok_or("Нет офиса")?;
        let peer = peers.get_mut(uid).ok_or("Нет доступа")?;
        let op = v["op"].as_str().unwrap_or_default();
        let Some(room) = v["room"]
            .as_str()
            .filter(|room| *room == peer.room && self.offices[office].rooms.contains_key(*room))
        else {
            return Err("Действие доступно только в текущей избе");
        };
        match op {
            "reaction" => {
                let permitted = allow(&mut peer.air_rate.reaction, 250);
                let Some(index) = v["index"].as_u64().filter(|&i| i < 35) else {
                    return Ok(());
                };
                let Some(target) = v["target"].as_str() else {
                    return Ok(());
                };
                if permitted && peers.get(target).is_some_and(|p| p.room == room) {
                    let event = json!({"type":"reaction","room":room,"from":uid,"target":target,"index":index});
                    for peer in peers.values().filter(|p| p.room == room) {
                        peer.send(event.clone());
                    }
                }
            }
            "listener" => {
                let (Some(dj), Some(playing)) = (v["dj"].as_str(), v["playing"].as_bool()) else {
                    return Ok(());
                };
                if dj != uid {
                    if let Some(host) = peers.get(dj).filter(|p| p.room == room && !p.dj.is_empty())
                    {
                        host.send(json!({"type":"listener","room":room,"from":uid,"dj":dj,"playing":playing}));
                    }
                }
            }
            "tapeList" | "tapeGet" => {
                let items = self
                    .tapes
                    .offices
                    .get(office)
                    .and_then(|rooms| rooms.get(room))
                    .map_or(&[][..], Vec::as_slice);
                if op == "tapeList" {
                    peer.send(tape_list(room, items));
                } else if allow(&mut peer.air_rate.get, 500) {
                    if let Some(tape) = items.iter().find(|tape| v["id"].as_str() == Some(&tape.id))
                    {
                        peer.send(
                            json!({"type":"tapeData","room":room,"id":tape.id,"data":tape.data}),
                        );
                    }
                }
            }
            "tapePut" => {
                let can_put = allow(&mut peer.air_rate.put, 1000);
                let seconds = v["seconds"].as_u64().unwrap_or_default();
                let data = v["data"].as_str().unwrap_or_default();
                let items = self
                    .tapes
                    .offices
                    .entry(office.into())
                    .or_default()
                    .entry(room.into())
                    .or_default();
                let saved = can_put && items.len() < TAPE_LIMIT && valid_data(data, seconds);
                if saved {
                    items.push(Tape {
                        id: id(),
                        name: peer.name.clone(),
                        at: time.timestamp_millis(),
                        seconds,
                        data: data.into(),
                    });
                }
                peer.send(json!({"type":"tapeSaved","room":room,"ok":saved}));
                if saved {
                    let event = tape_list(room, items);
                    for peer in peers.values().filter(|p| p.room == room) {
                        peer.send(event.clone());
                    }
                }
            }
            _ => {}
        }
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use tokio::sync::mpsc;

    #[tokio::test]
    async fn cassette_metadata_expires_and_listener_reaches_only_dj() {
        let hub = Hub::local(rusqlite::Connection::open_in_memory().unwrap()).unwrap();
        let mut hub = hub.lock().await;
        let (host_tx, mut host_rx) = mpsc::channel(16);
        let (office, host) = hub
            .login(json!({"op":"create","name":"Host","title":"Test"}), host_tx)
            .await
            .unwrap();
        assert_eq!(host_rx.try_recv().unwrap()["air"], true);
        let room = hub.live[&office][&host].room.clone();
        hub.handle(&office, &host, json!({"op":"invite"}))
            .await
            .unwrap();
        let code = loop {
            let frame = host_rx.try_recv().unwrap();
            if frame["type"] == "invite" {
                break frame["code"].clone();
            }
        };
        let (guest_tx, mut guest_rx) = mpsc::channel(16);
        let (_, guest) = hub
            .login(
                json!({"op":"join","office":office,"code":code,"name":"Guest"}),
                guest_tx,
            )
            .await
            .unwrap();
        hub.handle(
            &office,
            &host,
            json!({"op":"dj","room":room,"source":"test"}),
        )
        .await
        .unwrap();
        while host_rx.try_recv().is_ok() {}
        while guest_rx.try_recv().is_ok() {}
        for playing in [true, false] {
            hub.room_air(
                &office,
                &guest,
                &json!({"op":"listener","room":room,"dj":host,"playing":playing}),
            )
            .unwrap();
            assert_eq!(
                host_rx.try_recv().unwrap(),
                json!({"type":"listener","room":room,"from":guest,"dj":host,"playing":playing})
            );
        }
        assert!(guest_rx.try_recv().is_err());
        hub.room_air(
            &office,
            &guest,
            &json!({"op":"tapePut","room":room,"seconds":1,"data":"AAH4"}),
        )
        .unwrap();
        assert_eq!(guest_rx.try_recv().unwrap()["ok"], true);
        let metadata = host_rx.try_recv().unwrap();
        assert_eq!(metadata["items"][0]["name"], "Guest");
        assert!(metadata["items"][0].get("data").is_none());
        let tomorrow = Local::now().date_naive().succ_opt().unwrap();
        hub.expire_tapes(tomorrow);
        assert!(hub.tapes.offices.is_empty());
        assert_eq!(host_rx.try_recv().unwrap(), tape_list(&room, &[]));
    }
}

// Clients through 0.9.10 reject the entire scene if an unknown item is present.
pub(super) fn hide_recorder(scene: &mut Value) {
    if let Some(rooms) = scene.get_mut("byRoom").and_then(Value::as_object_mut) {
        for d in rooms.values_mut() {
            if let Some(objects) = d.get_mut("objects").and_then(Value::as_array_mut) {
                objects.retain(|o| o["id"] != 199);
            }
            if let Some(slots) = d.get_mut("slots").and_then(Value::as_array_mut) {
                for slot in slots.iter_mut().filter(|s| **s == 199) {
                    *slot = Value::Null;
                }
            }
        }
    }
}

pub(super) fn preserve_recorder(old: &Value, incoming: &mut Value) {
    let Some(rooms) = incoming.get_mut("byRoom").and_then(Value::as_object_mut) else {
        return;
    };
    for (id, d) in rooms {
        let prev = &old["byRoom"][id];
        if prev["day"] != d["day"] {
            continue;
        }
        let Some(item) = prev["objects"]
            .as_array()
            .and_then(|a| a.iter().find(|o| o["id"] == 199))
        else {
            continue;
        };
        let Some(objects) = d.get_mut("objects").and_then(Value::as_array_mut) else {
            continue;
        };
        if objects.iter().any(|o| o["id"] == 199) {
            continue;
        }
        objects.push(item.clone());
        if let Some(idx) = prev["slots"]
            .as_array()
            .and_then(|a| a.iter().position(|v| v == 199))
        {
            if let Some(slot) = d
                .get_mut("slots")
                .and_then(|s| s.get_mut(idx))
                .filter(|s| s.is_null())
            {
                *slot = json!(199);
            }
        }
    }
}

#[test]
fn legacy_layout_keeps_tape_recorder() {
    let old = json!({"byRoom":{"a":{"objects":[{"id":100},{"id":199}],"slots":[null,199]}}});
    let mut legacy = old.clone();
    hide_recorder(&mut legacy);
    assert_eq!(
        legacy["byRoom"]["a"]["objects"].as_array().unwrap().len(),
        1
    );
    assert!(legacy["byRoom"]["a"]["slots"][1].is_null());
    preserve_recorder(&old, &mut legacy);
    assert_eq!(old, legacy);
}
