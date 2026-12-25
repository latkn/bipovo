use crate::engine::*;
use rusqlite::{params, Connection};
use serde_json::{json, Value};
pub struct Store {
    pub db: Connection,
    pub e: Engine,
    pub date: String,
    pub error: bool,
}
impl Store {
    pub fn open(db: Connection, date: String) -> rusqlite::Result<Self> {
        db.execute_batch("PRAGMA secure_delete=ON; CREATE TABLE IF NOT EXISTS local(id INTEGER PRIMARY KEY, config TEXT, used TEXT, date TEXT);
 CREATE TABLE IF NOT EXISTS days(date TEXT PRIMARY KEY, data TEXT);")?;
        let mut e = Engine::default();
        // A fresh device can sit on the welcome screen indefinitely.
        // Existing configs deserialize with choose_breaks=false, including pre-tour versions.
        e.cfg.choose_breaks = true;
        e.cfg.mode = "quiet".into();
        e.cfg.enabled = [false; 3];
        if let Ok((cfg, used, last)) =
            db.query_row("SELECT config,used,date FROM local WHERE id=1", [], |row| {
                Ok((
                    row.get::<_, String>(0)?,
                    row.get::<_, String>(1)?,
                    row.get::<_, String>(2)?,
                ))
            })
        {
            e.cfg = serde_json::from_str::<Config>(&cfg)
                .ok()
                .filter(Config::valid)
                .unwrap_or(e.cfg);
            if date == last {
                e.used = serde_json::from_str::<[u32; 3]>(&used)
                    .unwrap_or_default()
                    .map(|n| n.min(86400))
            }
        }
        e.day = Self::read(&db, &date);
        Ok(Self {
            db,
            e,
            date,
            error: false,
        })
    }
    fn read(db: &Connection, date: &str) -> Day {
        db.query_row("SELECT data FROM days WHERE date=?", [date], |r| {
            r.get::<_, String>(0)
        })
        .ok()
        .and_then(|s| serde_json::from_str(&s).ok())
        .unwrap_or_default()
    }
    pub fn save(&mut self) {
        self.error = self.write().is_err()
    }
    fn write(&mut self) -> rusqlite::Result<()> {
        let tx = self.db.transaction()?;
        tx.execute(
            "REPLACE INTO local VALUES(1,?,?,?)",
            params![
                json!(self.e.cfg).to_string(),
                json!(self.e.used).to_string(),
                self.date
            ],
        )?;
        if self.e.cfg.stats {
            tx.execute(
                "REPLACE INTO days VALUES(?,?)",
                params![self.date, json!(self.e.day).to_string()],
            )?;
        }
        tx.commit()
    }
    pub fn rollover(&mut self, date: String) {
        if self.date != date {
            self.save();
            self.date = date;
            self.e.day = Self::read(&self.db, &self.date);
            self.e.streak = 0;
            self.e.used = [0; 3]
        }
    }
    pub fn clear(&mut self) -> rusqlite::Result<()> {
        self.db.execute("DELETE FROM days", [])?;
        self.e.day = Day::default();
        self.e.streak = 0;
        Ok(())
    }
    pub fn report(&self, n: i64) -> Value {
        let today = chrono::Local::now().date_naive();
        json!((0..n.clamp(1, 31))
            .map(|d| {
                let date = (today - chrono::Duration::days(d)).to_string();
                let day = if date == self.date {
                    self.e.day.clone()
                } else {
                    Self::read(&self.db, &date)
                };
                json!({"date":date,"day":day})
            })
            .collect::<Vec<_>>())
    }
}
#[test]
fn persistence() {
    let mut s = Store::open(Connection::open_in_memory().unwrap(), "today".into()).unwrap();
    s.e.day.active = 20;
    s.e.used = [20; 3];
    s.save();
    let mut s = Store::open(s.db, "today".into()).unwrap();
    assert_eq!(s.e.used, [20; 3]);
    assert_eq!(s.e.day.active, 20);
    s.clear().unwrap();
    assert_eq!(Store::read(&s.db, "today").active, 0)
}
#[test]
fn first_visit_counts_time_until_the_user_accepts_breaks() {
    let mut store = Store::open(Connection::open_in_memory().unwrap(), "today".into()).unwrap();
    assert!(store.e.cfg.choose_breaks);
    for _ in 0..3600 { store.e.step(1, Some(0), 720, false); }
    store.e.step(1, Some(11), 720, false);
    assert_eq!(store.e.day.active, 3601);
    assert!(store.e.current.is_none() && store.e.overrun.is_none());
    assert!(!store.e.warning());
    store.e.cfg.choose_breaks=false;
    store.save();
    let store = Store::open(store.db, "today".into()).unwrap();
    assert!(!store.e.cfg.choose_breaks);
    assert!(store.e.next().is_none());
    let mut old=json!(Config::default());
    old.as_object_mut().unwrap().remove("choose_breaks");
    old["mode"]=json!("studio");
    store.db.execute("UPDATE local SET config=? WHERE id=1",[old.to_string()]).unwrap();
    let upgraded = Store::open(store.db, "today".into()).unwrap();
    assert_eq!(upgraded.e.cfg.mode,"studio");
    assert_eq!(upgraded.e.cfg.enabled,[true;3]);
    assert!(!upgraded.e.cfg.choose_breaks);
}
