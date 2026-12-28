use std::{
    sync::Arc,
    time::{Duration, Instant},
};

// Only local push-to-talk events arrive here. Connecting still needs the
// microphone watchdog, but doesn't count as activity until capture starts.
#[derive(Default)]
pub(super) struct RadioActivity {
    transmission: Option<Transmission>,
    last_activity: Option<Instant>,
}

struct Transmission {
    label: Arc<str>,
    heartbeat: Instant,
    mic_live: bool,
}

#[derive(Debug, PartialEq, Eq)]
pub(super) enum RadioTimeout {
    Mute,
    Reload,
}

pub(super) struct RadioTick {
    pub(super) idle: Option<u32>,
    pub(super) label: Option<Arc<str>>,
    pub(super) timeout: Option<RadioTimeout>,
}

impl RadioActivity {
    // radio.ts renews a live press every four seconds.
    const LIVE_FOR: Duration = Duration::from_secs(8);
    const MUTE_AFTER: Duration = Duration::from_secs(30);
    const RELOAD_AFTER: Duration = Duration::from_secs(34);

    pub(super) fn update(&mut self, label: &str, live: bool, now: Instant) {
        let mic_live = live && !label.is_empty();
        if mic_live || self.transmission.as_ref().is_some_and(|tx| tx.mic_live) {
            // Releasing the microphone starts a new idle interval too.
            self.last_activity = Some(now);
        }
        self.transmission = (!label.is_empty()).then(|| Transmission {
            label: label.chars().take(76).collect::<String>().into(),
            heartbeat: now,
            mic_live,
        });
    }

    pub(super) fn tick(&mut self, os_idle: Option<u32>, now: Instant) -> RadioTick {
        let mut tick = RadioTick {
            idle: match (os_idle, self.last_activity) {
                (Some(idle), Some(at)) => {
                    Some(u64::from(idle).min(now.duration_since(at).as_secs()) as u32)
                }
                _ => os_idle,
            },
            label: None,
            timeout: None,
        };
        let Some(tx) = &self.transmission else {
            return tick;
        };
        let age = now.duration_since(tx.heartbeat);
        if tx.mic_live && age < Self::LIVE_FOR {
            tick.idle = Some(0);
        }
        if age >= Self::RELOAD_AFTER {
            // Consume only this stalled press. Never clear a newer press
            // after releasing the lock to call the window API.
            self.transmission = None;
            tick.timeout = Some(RadioTimeout::Reload);
        } else {
            tick.label = Some(Arc::clone(&tx.label));
            if age >= Self::MUTE_AFTER {
                tick.timeout = Some(RadioTimeout::Mute);
            }
        }
        tick
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn push_to_talk_is_local_activity() {
        let mut radio = RadioActivity::default();
        let start = Instant::now();
        let at = |s| start + Duration::from_secs(s);
        assert_eq!(radio.tick(Some(90), start).idle, Some(90));
        radio.update("connecting", false, start);
        assert_eq!(radio.tick(Some(90), at(1)).idle, Some(90));
        for sec in (2..=62).step_by(4) {
            radio.update("live", true, at(sec));
            let tick = radio.tick(Some(90), at(sec + 3));
            assert_eq!(tick.idle, Some(0));
            assert_eq!(tick.label.as_deref(), Some("live"));
            assert_eq!(tick.timeout, None);
        }
        radio.update("", false, at(66));
        assert_eq!(radio.tick(Some(90), at(69)).idle, Some(3));
        assert_eq!(radio.tick(Some(1), at(86)).idle, Some(1));
        assert_eq!(radio.tick(None, at(90)).idle, None);
    }

    #[test]
    fn stalled_mic_expires_before_the_watchdog_and_reloads_once() {
        let mut radio = RadioActivity::default();
        let start = Instant::now();
        let at = |s| start + Duration::from_secs(s);
        radio.update("studio", true, start);
        assert_eq!(radio.tick(None, at(7)).idle, Some(0));
        assert_eq!(radio.tick(Some(90), at(8)).idle, Some(8));
        assert_eq!(radio.tick(None, at(29)).timeout, None);
        assert_eq!(radio.tick(None, at(30)).timeout, Some(RadioTimeout::Mute));
        assert_eq!(radio.tick(None, at(33)).timeout, Some(RadioTimeout::Mute));
        let tick = radio.tick(Some(90), at(34));
        assert_eq!(tick.timeout, Some(RadioTimeout::Reload));
        assert_eq!(tick.label, None);
        assert_eq!(radio.tick(Some(90), at(35)).timeout, None);
        radio.update("", false, at(36));
        assert_eq!(radio.tick(Some(90), at(37)).idle, Some(37));
    }

    #[test]
    fn a_new_press_cancels_the_previous_timeout() {
        let mut radio = RadioActivity::default();
        let start = Instant::now();
        let at = |s| start + Duration::from_secs(s);
        radio.update("connecting", false, start);
        assert_eq!(radio.tick(None, at(30)).timeout, Some(RadioTimeout::Mute));
        radio.update("", false, at(31));
        radio.update("live", true, at(32));
        let tick = radio.tick(Some(90), at(34));
        assert_eq!(tick.timeout, None);
        assert_eq!(tick.idle, Some(0));
        assert_eq!(tick.label.as_deref(), Some("live"));
    }
}
