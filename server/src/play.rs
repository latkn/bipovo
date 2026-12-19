use super::*;

#[derive(Default)]
pub(super) struct Play {
    ball: Option<Ball>,
    party: Party,
}

#[derive(Default)]
struct Party {
    rev: u64,
    data: Option<Value>,
}

impl Party {
    fn frame(&self) -> Value {
        json!({"rev":self.rev,"data":self.data.clone().unwrap_or_else(||json!({}))})
    }
    fn update(&mut self, v: &Value) -> bool {
        if v["rev"] != self.rev || !v["data"].is_object() || v["data"].to_string().len() > 65536 {
            return false;
        }
        self.rev += 1;
        self.data = Some(v["data"].clone());
        true
    }
}

struct Ball {
    room: String,
    from: Option<String>,
    rev: String,
    day: u64,
}

impl Ball {
    fn frame(&self) -> Value {
        json!({"room":self.room,"from":self.from,"rev":self.rev})
    }
    fn kick(&mut self, room: &str, rev: &str, peers: &Map<String, Peer>) -> bool {
        if room != self.room || rev != self.rev {
            return false;
        }
        let mut choices: Vec<_> = peers
            .values()
            .map(|p| p.room.as_str())
            .filter(|r| *r != room)
            .collect();
        choices.sort_unstable();
        choices.dedup();
        if choices.is_empty() {
            return false;
        }
        let next = choices
            .iter()
            .copied()
            .find(|r| Some(*r) == self.from.as_deref())
            .unwrap_or_else(|| choices[uuid::Uuid::new_v4().as_u128() as usize % choices.len()]);
        self.from = Some(std::mem::replace(&mut self.room, next.to_owned()));
        self.rev = id();
        true
    }
}

impl Hub {
    pub(super) fn refresh_play(&mut self, oid: &str) {
        let peers = &self.live[oid];
        let day = now() / 86400;
        if let Some(play) = self.play.get_mut(oid) {
            if play.ball.as_ref().is_some_and(|b| b.day != day) {
                play.ball = None;
                play.party.data = None;
                play.party.rev += 1;
            }
        }
        // A quiet village still owns the day's games. Keep them in memory only.
        if peers.is_empty() {
            return;
        }
        let play = self.play.entry(oid.into()).or_default();
        if play
            .ball
            .as_ref()
            .is_none_or(|b| b.day != day || !self.offices[oid].rooms.contains_key(&b.room))
        {
            let room = peers
                .values()
                .nth(uuid::Uuid::new_v4().as_u128() as usize % peers.len())
                .unwrap()
                .room
                .clone();
            play.ball = Some(Ball {
                room,
                from: None,
                rev: id(),
                day,
            });
        }
    }
    pub(super) fn play_snapshot(&self, oid: &str, frame: &mut Value) {
        if let Some(play) = self.play.get(oid) {
            frame["ball"] = json!(play.ball.as_ref().map(Ball::frame));
            frame["party"] = play.party.frame();
        }
    }
    pub(super) fn play_event(&mut self, oid: &str, uid: &str, v: &Value) {
        let peers = &self.live[oid];
        let Some(p) = peers.get(uid) else { return };
        let Some(play) = self.play.get_mut(oid) else {
            return;
        };
        let frame = match v["op"].as_str() {
            Some("kick") => {
                let Some(b) = play.ball.as_mut() else { return };
                if !b.kick(&p.room, &field(v, "rev"), peers) {
                    p.send(json!({"type":"ball","ball":b.frame()}));
                    return;
                }
                json!({"type":"ball","ball":b.frame()})
            }
            Some("party") => {
                let ok = play.party.update(v);
                let mut reply = play.party.frame();
                reply["type"] = json!("party");
                if !ok {
                    p.send(reply);
                    return;
                }
                reply
            }
            Some("toy") => {
                let data = &v["data"];
                let Some(kind) = data["kind"].as_str() else {
                    return;
                };
                let max = if kind == "photo" { 180 * 1024 } else { 16384 };
                if kind.len() > 32 || data.to_string().len() > max {
                    return;
                }
                let msg = json!({"type":"toy","from":uid,"room":p.room,"data":data});
                for other in peers.values().filter(|other| other.id != uid) {
                    other.send(msg.clone());
                }
                return;
            }
            _ => return,
        };
        for peer in peers.values() {
            peer.send(frame.clone());
        }
    }
}

#[cfg(test)]
pub(super) fn assert_kicks(a: &str, b: &str, peers: &Map<String, Peer>) {
    let mut ball = Ball {
        room: a.into(),
        from: None,
        rev: id(),
        day: 0,
    };
    let first = ball.rev.clone();
    assert!(!ball.kick(b, &first, peers));
    assert!(ball.kick(a, &first, peers));
    assert_eq!(ball.room, b);
    assert!(!ball.kick(a, &first, peers));
    assert!(!ball.kick(b, &first, peers));
    let second = ball.rev.clone();
    assert!(ball.kick(b, &second, peers));
    assert_eq!(ball.room, a);
    let mut game = Party::default();
    let intent = json!({"rev":0,"data":{"round":1}});
    assert!(game.update(&intent));
    assert!(!game.update(&intent));
    assert_eq!(game.frame(), json!({"rev":1,"data":{"round":1}}));
}
