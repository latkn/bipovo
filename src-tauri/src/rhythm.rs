use efir_server::clock::Alarm;
use serde::Serialize;
use std::collections::BTreeMap;

#[derive(Default, Clone, Serialize)]
pub struct Rhythm {
    pub phases: BTreeMap<String, (bool, u32)>,
    pub alarms: BTreeMap<String, Alarm>,
    pub pending: Option<String>,
    pub joined: Option<String>,
    pub now: u64,
    #[serde(skip)]
    offset: i64,
    #[serde(skip)]
    pub handled: bool,
    #[serde(skip)]
    pub shared_rest: bool,
}

impl Rhythm {
    pub fn sync(&mut self, data: serde_json::Value) -> Result<(), String> {
        if data.is_null() {
            *self = Self::default();
            return Ok(());
        }
        let now = data["serverNow"]
            .as_u64()
            .filter(|n| (1_500_000_000..10_000_000_000).contains(n))
            .ok_or("Clock")?;
        let alarms: BTreeMap<String, Alarm> =
            serde_json::from_value(data["alarms"].clone()).map_err(|_| "Invalid alarms")?;
        if alarms.len() > 128 || alarms.values().any(|a| !a.valid(now)) {
            return Err("Invalid alarm".into());
        }
        self.alarms = alarms;
        self.offset = now as i64 - chrono::Utc::now().timestamp();
        self.update(now);
        self.pending.take_if(|id| !self.alarms.contains_key(id));
        self.joined.take_if(|id| !self.alarms.contains_key(id));
        Ok(())
    }
    fn update(&mut self, now: u64) {
        self.now = now;
        for alarm in self.alarms.values_mut() {
            alarm.advance(now);
        }
        self.phases = self
            .alarms
            .iter()
            .map(|(k, a)| (k.clone(), a.phase(now)))
            .collect();
    }
    pub fn tick(&mut self) {
        if !self.alarms.is_empty() {
            self.update((chrono::Utc::now().timestamp() + self.offset).max(0) as u64);
        }
    }
    pub fn select(&mut self, room: &str) -> Result<(), String> {
        if room.is_empty() {
            self.pending = None;
            self.joined = None;
            self.handled = false;
        } else if !self.alarms.get(room).is_some_and(|a| !a.draft) {
            return Err("Unknown alarm".into());
        } else if self.pending.as_deref() == Some(room) {
            self.pending = None;
        } else {
            self.pending = Some(room.into());
        }
        Ok(())
    }
    pub fn phase(&self) -> Option<(bool, u32)> {
        self.alarms
            .get(self.joined.as_ref()?)
            .map(|a| a.phase(self.now))
    }
    pub fn rested(&mut self) {
        if let Some(id) = self.pending.take() {
            self.joined = Some(id);
        }
        self.handled = matches!(self.phase(), Some((true, _)));
    }
}
