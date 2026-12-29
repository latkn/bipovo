use super::AudioKind;
use serde_json::{json, Value};
use tokio::sync::mpsc;

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn voice_bypasses_photo_and_scene_order_is_preserved() {
        let (tx, mut rx) = mpsc::channel(8);
        let mut link = Link::default();
        let photo = json!({"type":"studio","data":{"library":[{"printView":"фото🌲".repeat(900)}]}});
        let update = json!({"type":"studio","data":{"rev":2}});
        link.forward(photo.clone(), &tx).unwrap();
        link.forward(update.clone(), &tx).unwrap();
        let mut part = rx.try_recv().unwrap();
        link.forward(json!({"type":"rtp"}), &tx).unwrap();
        assert_eq!(rx.try_recv().unwrap()["type"], "rtp");
        assert!(rx.try_recv().is_err());
        let mut raw = String::new();
        loop {
            raw.push_str(part["data"].as_str().unwrap());
            link.ack(part["seq"].as_u64(), &tx).unwrap();
            if part["end"] == true { break; }
            part = rx.try_recv().unwrap();
        }
        assert_eq!(serde_json::from_str::<Value>(&raw).unwrap(), photo);
        assert_eq!(rx.try_recv().unwrap(), update);
    }

    #[test]
    fn music_yields_to_voice_and_photo_control_in_the_final_queue() {
        let (tx, mut rx) = mpsc::channel(64);
        let mut link = Link::default();
        let photo = json!({"type":"studio","data":{"library":[{"printView":"x".repeat(PART)}]}});
        link.forward(photo, &tx).unwrap();
        let first = rx.try_recv().unwrap();
        assert_eq!(first["end"], false);

        for _ in 0..64 {
            link.forward(json!({"type":"music"}), &tx).unwrap();
        }
        assert_eq!(tx.capacity(), 16);
        for _ in 0..16 {
            link.forward(json!({"type":"rtp"}), &tx).unwrap();
        }
        assert_eq!(tx.capacity(), 4);
        link.ack(first["seq"].as_u64(), &tx).unwrap();
        for _ in 0..48 {
            assert_eq!(rx.try_recv().unwrap()["type"], "music");
        }
        for _ in 0..12 {
            assert_eq!(rx.try_recv().unwrap()["type"], "rtp");
        }
        assert_eq!(rx.try_recv().unwrap()["type"], "photoPart");
        link.forward(json!({"type":"music"}), &tx).unwrap();
        assert_eq!(rx.try_recv().unwrap()["type"], "music");
    }

    #[test]
    fn audio_drops_only_on_backpressure_not_disconnect() {
        let (tx, rx) = mpsc::channel(1);
        let mut link = Link::default();
        tx.try_send(json!({"type":"snapshot"})).unwrap();
        for kind in ["music", "rtp"] {
            link.forward(json!({"type":kind}), &tx).unwrap();
        }
        assert!(link.forward(json!({"type":"snapshot"}), &tx).is_err());
        drop(rx);
        for kind in ["music", "rtp"] {
            assert!(link.forward(json!({"type":kind}), &tx).is_err());
        }
    }

    #[test]
    fn upload_only_accepts_ordered_studio_changes() {
        let (tx, _rx) = mpsc::channel(4);
        let mut link = Link::default();
        let first = json!({"seq":1,"data":"{\"op\":\"studio"});
        assert!(link.upload(&first, &tx).unwrap().is_none());
        assert!(link.upload(&first, &tx).is_err());
        let last = json!({"seq":2,"data":"Save\"}","end":true});
        assert_eq!(link.upload(&last, &tx).unwrap().unwrap()["op"], "studioSave");
        assert!(link.upload(&json!({"seq":3,"data":"{\"op\":\"state\"}","end":true}), &tx).is_err());
    }
}

const PART: usize = 2048;
const LIMIT: usize = 1024 * 1024;

// One ordered stream in each direction. Only complete studio changes enter
// the normal revision, permission and rate checks in serve().
#[derive(Default)]
pub(super) struct Link {
    upload: String,
    received: u64,
    download: String,
    offset: usize,
    sent: u64,
    queued: std::collections::VecDeque<Value>,
    pub refresh: bool,
}

impl Link {
    pub fn busy(&self) -> bool {
        !self.download.is_empty()
    }

    pub fn upload(&mut self, frame: &Value, tx: &mpsc::Sender<Value>) -> Result<Option<Value>, ()> {
        let data = frame["data"].as_str().ok_or(())?;
        if frame["seq"].as_u64() != Some(self.received + 1)
            || data.is_empty()
            || data.len() > PART * 3
            || self.upload.len() + data.len() > LIMIT
        {
            return Err(());
        }
        self.received += 1;
        self.upload.push_str(data);
        tx.try_send(json!({"type":"photoAck","seq":self.received}))
            .map_err(|_| ())?;
        if frame["end"] != true {
            return Ok(None);
        }
        let packet: Value = serde_json::from_str(&self.upload).map_err(|_| ())?;
        self.upload.clear();
        if !matches!(packet["op"].as_str(), Some("studioSave" | "studioImport")) {
            return Err(());
        }
        Ok(Some(packet))
    }

    pub fn forward(&mut self, frame: Value, tx: &mpsc::Sender<Value>) -> Result<(), ()> {
        if frame["type"] == "studio" {
            if self.busy() {
                // A slow peer must not accumulate unbounded revisions.
                if self.queued.len() < 3 && !self.refresh {
                    self.queued.push_back(frame);
                } else {
                    self.queued.clear();
                    self.refresh = true;
                }
                return Ok(());
            }
            if frame["data"]["library"]
                .as_array()
                .is_some_and(|a| a.iter().any(|item| item.get("printView").is_some()))
            {
                self.download = frame.to_string();
                self.offset = 0;
                return self.part(tx);
            }
        }
        match frame["type"].as_str() {
            Some("music") => AudioKind::Music.send(tx, || frame),
            Some("rtp") => AudioKind::Voice.send(tx, || frame),
            _ => tx.try_send(frame).map_err(|_| ()),
        }
    }

    fn part(&mut self, tx: &mpsc::Sender<Value>) -> Result<(), ()> {
        let mut end = (self.offset + PART).min(self.download.len());
        while !self.download.is_char_boundary(end) {
            end -= 1;
        }
        self.sent += 1;
        let part = json!({"type":"photoPart","seq":self.sent,
            "data":&self.download[self.offset..end],"end":end==self.download.len()});
        self.offset = end;
        tx.try_send(part).map_err(|_| ())
    }

    pub fn ack(&mut self, seq: Option<u64>, tx: &mpsc::Sender<Value>) -> Result<(), ()> {
        if !self.busy() || seq != Some(self.sent) {
            return Err(());
        }
        if self.offset < self.download.len() {
            return self.part(tx);
        }
        self.download.clear();
        while let Some(frame) = self.queued.pop_front() {
            self.forward(frame, tx)?;
            if self.busy() {
                break;
            }
        }
        Ok(())
    }
}
