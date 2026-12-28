use serde::{Deserialize, Serialize};

// Use only the OS idle age sampled for this tick. Never capture input events.
const BREAK_IDLE_SECONDS: u32 = 10;
#[derive(Clone, Serialize, Deserialize, Debug)]
#[serde(default)]
pub struct Config {
    pub choose_breaks: bool,
    pub every: [u32; 3],
    pub duration: [u32; 3],
    pub enabled: [bool; 3],
    pub mode: String,
    pub theme: String,
    pub palette: String,
    pub stats: bool,
    pub schedule: bool,
    pub start: u32,
    pub end: u32,
    pub idle: u32,
    pub idle_reset: u32,
    pub warn: u32,
    pub lang: String,
    pub tips: bool,
}
impl Default for Config {
    fn default() -> Self {
        Self {
            choose_breaks: false,
            every: [600, 2700, 10800],
            duration: [30, 300, 1200],
            enabled: [true; 3],
            mode: "normal".into(),
            theme: "system".into(),
            palette: "jade".into(),
            stats: true,
            schedule: false,
            start: 540,
            end: 1080,
            idle: 30,
            idle_reset: 120,
            warn: 15,
            lang: "ru".into(),
            tips: true,
        }
    }
}
impl Config {
    pub fn valid(&self) -> bool {
        self.every.iter().all(|n| (60..=86400).contains(n))
            && self.duration.iter().all(|n| (5..=7200).contains(n))
            && self.start < self.end
            && self.end < 1440
            && (5..=600).contains(&self.idle)
            && (self.idle_reset == 0 || (30..=7200).contains(&self.idle_reset))
            && self.warn <= 60
            && matches!(self.mode.as_str(), "soft" | "normal" | "strict" | "studio" | "quiet" | "paused")
            && matches!(self.theme.as_str(), "system" | "light" | "dark")
            && matches!(self.palette.as_str(), "jade" | "ocean" | "lavender" | "rose" | "amber" | "forest" | "sky" | "coral" | "slate" | "midnight" | "plum" | "sand")
    }
}
#[derive(Default, Serialize, Deserialize, Clone, Debug)]
pub struct Day {
    pub active: u32,
    pub rest: u32,
    pub done: u32,
    pub skipped: u32,
    pub longest: u32,
}
#[derive(Default, Serialize, Clone)]
pub struct Engine {
    pub cfg: Config,
    pub rhythm:crate::rhythm::Rhythm,
    pub day: Day,
    pub used: [u32; 3],
    pub current: Option<usize>,
    pub overrun: Option<u32>,
    pub left: u32,
    pub pause: u32,
    pub meeting: bool,
    pub reason: String,
    pub away: bool,
    // Local display only. Do not send idle durations to village peers.
    pub idle_progress: Option<u8>,
    pub outside: bool,
    pub unsupported: bool,
    pub focus: bool,
    #[serde(skip)]
    pub streak: u32,
    #[serde(skip)]
    natural: bool,
    #[serde(skip)]
    idle_reset_done: bool,
    #[serde(skip)]
    retry_after: u32,
}
impl Engine {
    pub fn remaining(&self, i: usize) -> u32 {
        self.cfg.every[i].saturating_sub(self.used[i])
    }
    pub fn next(&self) -> Option<usize> {
        (0..3)
            .filter(|&i| self.cfg.enabled[i])
            .min_by_key(|&i| (self.remaining(i), u32::MAX - self.cfg.duration[i]))
    }
    pub fn upcoming(&self) -> Option<usize> {
        let first = self.next()?;
        (0..3)
            .filter(|&i| self.cfg.enabled[i] && self.remaining(i) <= self.remaining(first) + 60)
            .max_by_key(|&i| (self.cfg.duration[i], u32::MAX - self.remaining(i)))
    }
    pub fn break_in(&self) -> u32 {
        if self.current.is_some() || self.meeting || self.pause > 0 || self.away
            || self.outside || matches!(self.cfg.mode.as_str(), "quiet" | "paused") {
            return 0;
        }
        let seconds = match self.rhythm.phase() {
            Some((false, left)) => left,
            Some((true, _)) => 0,
            None => self.next().map_or(0, |i| self.remaining(i)).max(self.retry_after),
        };
        if seconds <= 10 { seconds } else { 0 }
    }
    pub fn overdue_notice(&self) -> bool {
        self.current.is_none() && !self.meeting && !self.outside && !self.away
            && self.pause == 0 && !matches!(self.cfg.mode.as_str(), "quiet" | "paused")
            && self.overrun.is_some_and(|seconds| seconds % 120 < 12)
    }
    pub fn warning(&self) -> bool {
        !matches!(self.cfg.mode.as_str(),"quiet"|"paused") && self.current.is_none()
            && self.overrun.is_none()
            && !self.meeting
            && !self.outside
            && !self.away
            && self.pause == 0
            && self
                .next()
                .is_some_and(|i| self.remaining(i) <= self.cfg.warn)
    }
    fn reset(&mut self, len: u32, merge: bool) {
        for i in 0..3 {
            if self.cfg.duration[i] <= len || (merge && self.remaining(i) <= 60) {
                self.used[i] = 0
            }
        }
    }
    pub fn begin(&mut self, i: usize) {
        if i < 3 && self.current.is_none() {
            self.overrun = None;
            self.current = Some(i);
            self.rhythm.shared_rest=false;
            self.left = self.cfg.duration[i]
        }
    }
    pub fn set_meeting(&mut self, on: bool) {
        if on && !self.meeting && self.current.is_some() {
            self.finish("resume");
        }
        if self.meeting && !on {
            // Restart personal intervals only. The cabin clock follows host time.
            self.used = [0; 3];
            self.overrun = None;
            self.retry_after = 0;
        }
        self.meeting = on;
    }
    pub fn finish(&mut self, how: &str) {
        if let Some(i) = self.current.take() {
            // The rest window can close early once five minutes of rest have elapsed.
            let credited = how == "resume"
                && self.cfg.duration[i].saturating_sub(self.left) >= 300;
            let how = if credited { "done" } else { how };
            self.left = 0;
            if how == "resume" {
                // Count active work only before showing the interrupted break again.
                if self.remaining(i) == 0 {
                    self.retry_after = 120;
                }
                return;
            }
            self.retry_after = 0;
            if how == "later" {
                for j in 0..3 {
                    if self.remaining(j) <= 60 {
                        self.used[j] = self.cfg.every[j].saturating_sub(300)
                    }
                }
                return;
            }
            if how == "done" {
                if i==1 {self.rhythm.rested();}
                self.streak = 0;
                if self.cfg.stats {
                    self.day.done += 1
                }
            } else if self.cfg.stats {
                self.day.skipped += 1
            }
            self.reset(self.cfg.duration[i], true);
        }
    }
    #[cfg(test)]
    pub fn tick(&mut self, dt: u32, idle: Option<u32>, minute: u32) {
        self.step(dt, idle, minute, false)
    }
    fn shared_step(&mut self, dt:u32, paused:bool, working:bool)->bool {
        let Some((rest,left))=self.rhythm.phase() else { return false };
        if !rest {self.rhythm.handled=false;}
        if paused || self.outside || self.away {
            if rest {self.rhythm.handled=true;}
            return true;
        }
        if rest && !self.rhythm.handled && working && dt <= 5 {
            // The village clock continues. Join only the remaining part of this rest.
            self.overrun = Some(300u32.saturating_sub(left));
        } else if rest && !self.rhythm.handled {
            self.rhythm.handled=true;
            if self.cfg.mode!="quiet" && dt<=5 {
                self.begin(1);
                self.rhythm.shared_rest=true;
                self.left=left;
                return true;
            }
        }
        // Keep personal progress for an explicit return to the personal timer.
        if dt<=5 {
            self.used[1]=self.used[1].saturating_add(dt);
            if self.cfg.stats {
                self.streak+=dt;
                self.day.active+=dt;
                self.day.longest=self.day.longest.max(self.streak);
            }
        }
        true
    }
    pub fn step(&mut self, dt: u32, idle: Option<u32>, minute: u32, locked: bool) {
        let waiting = self.overrun.take().is_some();
        let working = matches!(self.cfg.mode.as_str(), "normal" | "studio")
            && idle.is_some_and(|seconds| seconds < BREAK_IDLE_SECONDS);
        self.rhythm.tick();
        self.unsupported = idle.is_none();
        let quiet = idle.unwrap_or(0);
        self.outside = self.cfg.schedule && !(self.cfg.start..self.cfg.end).contains(&minute);
        let paused = self.pause > 0;
        self.pause = self.pause.saturating_sub(dt);
        if self.pause == 0 {
            self.reason.clear()
        }
        // A short auto-pause must not swallow a break already waiting for idle.
        let pending_break = waiting && quiet <= BREAK_IDLE_SECONDS;
        self.away = locked || (quiet >= self.cfg.idle && !pending_break);
        self.idle_progress = None;
        if (self.meeting || self.cfg.mode == "paused") && self.current.is_none() {
            self.rhythm.handled = matches!(self.rhythm.phase(),Some((true,_)));
            return;
        }
        if self.current.is_none() && !paused && !self.outside && quiet >= 300 && self.rhythm.pending.is_some() {
            self.rhythm.rested();
        }
        if self.current.is_none() && self.shared_step(dt,paused,working){return;}
        if self.away && self.current.is_none() && !paused && !self.outside {
            if let Some(i) = self.next() {
                let full = self.cfg.duration[i];
                let limit = match self.cfg.idle_reset {
                    0 => full,
                    n => n.min(full),
                };
                let span = limit.saturating_sub(self.cfg.idle);
                self.idle_progress = Some(if quiet >= limit { 100 } else {
                    (quiet.saturating_sub(self.cfg.idle) * 100 / span.max(1)) as u8
                });
            }
        }
        if dt > 5 {
            if self.current.is_some() && self.left > dt {
                self.left -= dt;
            } else {
                self.finish("done");
            }
            self.reset(dt.max(quiet), false);
            self.streak = 0;
            self.natural = true;
            return;
        }
        if self.current.is_some() {
            if self.cfg.stats {
                self.day.rest += dt.min(self.left)
            }
            self.left = self.left.saturating_sub(dt);
            if self.left == 0 {
                self.finish("done");
                self.natural = true
            }
            return;
        }
        if !self.away {
            self.natural = false;
            self.idle_reset_done = false;
        }
        if self.away {
            if self.cfg.idle_reset > 0 && quiet >= self.cfg.idle_reset && !self.idle_reset_done {
                self.used = [0; 3];
                self.streak = 0;
                if quiet>=300 {self.rhythm.rested();}
                self.idle_reset_done = true;
                self.natural = true;
                return;
            }
            let earned = (0..3)
                .any(|i| self.cfg.enabled[i] && quiet >= self.cfg.duration[i] && self.used[i] > 0);
            if earned {
                if !self.natural && self.cfg.stats && !self.outside && !paused {
                    self.day.done += 1
                }
                self.natural = true;
                self.streak = 0;
                if quiet>=300 {self.rhythm.rested();}
                self.reset(quiet, false)
            }
            return;
        }
        if paused || self.outside {
            return;
        }
        if self.cfg.stats {
            self.streak += dt;
            self.day.active += dt;
            self.day.longest = self.day.longest.max(self.streak)
        }
        for i in 0..3 {
            if self.cfg.enabled[i] {
                self.used[i] += dt
            }
        }
        let Some(due) = self.next().filter(|&i| self.remaining(i) == 0) else {
            self.retry_after = 0;
            return;
        };
        self.retry_after = self.retry_after.saturating_sub(dt);
        if self.cfg.mode != "quiet" && self.retry_after == 0 {
            if working {
                self.overrun = Some(self.used[due].saturating_sub(self.cfg.every[due]));
                return;
            }
            let i = self.upcoming().unwrap();
            self.begin(i)
        }
    }
}
#[cfg(test)]
mod tests {
    #[test]
    fn silent_reminder_windows() {
        let mut e = Engine::default();
        e.cfg.mode = "studio".into();
        for seconds in [0, 11, 12, 119, 120, 132] {
            e.overrun = Some(seconds);
            assert_eq!(e.overdue_notice(), matches!(seconds, 0 | 11 | 120));
        }
        e.overrun = Some(0);
        e.meeting = true;
        assert!(!e.overdue_notice());
    }
    #[test]
    fn work_past_zero_until_a_continuous_pause() {
        for (mode, away_after) in [("studio", 30), ("normal", 10), ("studio", 5)] {
            let mut e = Engine::default();
            e.cfg.mode = mode.into();
            e.cfg.idle = away_after;
            e.cfg.enabled = [false, true, false];
            e.used[1] = e.cfg.every[1] - 1;
            for (elapsed, idle) in (0..10).chain(0..10).enumerate() {
                e.tick(1, Some(idle), 100);
                assert_eq!(e.overrun, Some(elapsed as u32));
                assert!(!e.warning());
                assert_eq!(e.current, None);
            }
            assert_eq!(e.day.rest, 0);
            e.tick(1, Some(10), 100);
            assert_eq!(e.overrun, None);
            assert_eq!(e.current, Some(1));
            assert_eq!(e.left, e.cfg.duration[1]);
        }
    }

    #[test]
    fn manual_rest_and_unavailable_idle_source_do_not_wait() {
        let mut e = Engine::default();
        e.cfg.mode = "studio".into();
        e.used[0] = e.cfg.every[0];
        e.tick(1, Some(0), 100);
        assert_eq!(e.overrun, Some(1));
        e.begin(0);
        assert_eq!(e.current, Some(0));
        assert_eq!(e.overrun, None);
        e.finish("done");
        e.used[0] = e.cfg.every[0];
        e.tick(1, None, 100);
        assert_eq!(e.current, Some(0));
    }
    #[test]
    fn break_in_only_before_automatic_rest() {
        let mut e = super::Engine::default();
        e.cfg.enabled = [false, true, false];
        e.cfg.mode = "studio".into();
        e.used[1] = e.cfg.every[1] - 11;
        assert_eq!(e.break_in(), 0);
        e.used[1] += 1;
        assert_eq!(e.break_in(), 10);
        e.meeting = true;
        assert_eq!(e.break_in(), 0);
        e.meeting = false;
        e.cfg.mode = "quiet".into();
        assert_eq!(e.break_in(), 0);
    }
    #[test]
    fn five_minutes_credit_long_rest_once() {
        for elapsed in [299, 300, 410] {
            let mut e = Engine::default();
            e.cfg.mode = "studio".into();
            e.cfg.enabled = [false, true, false];
            e.cfg.duration[1] = 900;
            e.used[1] = e.cfg.every[1];
            e.begin(1);
            for _ in 0..elapsed { e.tick(1, Some(0), 100); }
            e.finish("resume");
            e.finish("resume");
            assert_eq!(e.day.rest, elapsed);
            assert_eq!(e.day.done, u32::from(elapsed >= 300));
            if elapsed >= 300 { assert_eq!(e.used[1], 0); }
            for _ in 0..120 { e.tick(1, Some(BREAK_IDLE_SECONDS), 100); }
            assert_eq!(e.current.is_none(), elapsed >= 300);
        }
    }
    #[test]
    fn leaving_meeting_restarts_intervals_and_preserves_manual_pause() {
        let mut e = Engine::default();
        e.cfg.mode = "studio".into();
        e.cfg.enabled = [false, true, false];
        e.used[1] = e.cfg.every[1] - 1;
        e.set_meeting(true);
        assert!(!e.warning());
        e.tick(1, Some(0), 100);
        e.tick(900, Some(900), 100);
        assert_eq!(e.remaining(1), 1);
        assert_eq!(e.current, None);
        e.cfg.mode = "paused".into();
        e.set_meeting(false);
        e.tick(1, Some(0), 100);
        assert_eq!(e.remaining(1), e.cfg.every[1]);
        e.cfg.mode = "studio".into();
        e.tick(1, Some(BREAK_IDLE_SECONDS), 100);
        assert_eq!(e.current, None);
        assert_eq!(e.used[1], 1);
        e.set_meeting(false);
        assert_eq!(e.used[1], 1);
        e.used[1] = e.cfg.every[1] - 1;
        e.tick(1, Some(BREAK_IDLE_SECONDS), 100);
        assert_eq!(e.current, Some(1));
        e.set_meeting(true);
        assert_eq!(e.current, None);
        assert_eq!(e.day.done, 0);
        let active = e.day.active;
        e.set_meeting(false);
        assert_eq!(e.used, [0; 3]);
        assert_eq!(e.retry_after, 0);
        assert_eq!(e.day.active, active);
        assert_eq!(e.day.done, 0);
    }
    #[test]
    fn studio_auto_break_retries_after_two_active_minutes() {
        let mut e = Engine::default();
        e.cfg.enabled = [false,true,false];
        e.cfg.mode = "studio".into();
        e.used[1] = e.cfg.every[1] - 1;
        e.tick(1, Some(BREAK_IDLE_SECONDS), 100);
        assert_eq!(e.current, Some(1));
        e.finish("resume");
        e.tick(1, Some(40), 100);
        for _ in 0..119 {
            e.tick(1, Some(0), 100);
            assert_eq!(e.current, None);
        }
        e.tick(1, Some(BREAK_IDLE_SECONDS), 100);
        assert_eq!(e.current, Some(1));
        assert_eq!(e.used[1], e.cfg.every[1] + 120);
    }
    #[test]
    fn studio_overrun_and_pause(){
        let mut e=Engine::default();
        e.cfg.enabled=[false,true,false];
        e.cfg.mode="studio".into();
        e.used[1]=e.cfg.every[1];
        e.tick(1,Some(BREAK_IDLE_SECONDS),100);
        assert_eq!(e.current, Some(1));
        e.finish("resume");
        e.cfg.mode="quiet".into();
        e.retry_after=0;
        e.tick(1,Some(0),100);
        assert!(!e.warning());
        assert_eq!(e.current, None);
        e.begin(1);
        e.finish("resume");
        e.cfg.mode="paused".into();
        e.tick(1,Some(200),100);
        assert_eq!(e.used[1],e.cfg.every[1]+2);
        e.begin(1);
        e.finish("done");
        assert_eq!(e.used[1],0);
    }
    use super::*;
    #[test]
    fn lock_is_immediate_but_short_lock_is_not_rest() {
        let mut e = Engine::default();
        e.used = [42; 3];
        e.step(1, Some(3), 100, true);
        assert!(e.away);
        assert_eq!(e.used, [42; 3]);
        e.step(1, Some(31), 100, true);
        assert_eq!(e.used, [0, 42, 42]);
    }
    #[test]
    fn warning_uses_longer_break() {
        let mut e = Engine::default();
        e.used = [590, 2665, 0];
        assert!(e.warning());
        assert_eq!(e.upcoming(), Some(1))
    }
    #[test]
    fn no_analytics() {
        let mut e = Engine::default();
        e.cfg.stats = false;
        e.begin(0);
        e.finish("skip");
        e.tick(1, Some(0), 100);
        assert_eq!(e.day.active + e.day.skipped, 0);
        assert_eq!(e.used[0], 1)
    }
    #[test]
    fn focus_keeps_cycles() {
        let mut e = Engine::default();
        e.focus = true;
        e.used[0] = 599;
        e.tick(1, Some(BREAK_IDLE_SECONDS), 100);
        assert_eq!(e.current, Some(0))
    }
    #[test]
    fn skip_does_not_count_as_rest() {
        let mut e = Engine::default();
        e.begin(1);
        e.finish("skip");
        assert_eq!(e.day.skipped, 1);
        assert_eq!(e.day.done, 0)
    }
    #[test]
    fn shared_clock_requires_consent_and_rest() {
        let mut e = Engine::default();
        let now=chrono::Utc::now().timestamp() as u64;
        e.rhythm.sync(serde_json::json!({"serverNow":now,"alarms":{"a":{"slot":4,"minutes":25,"start":now-1510}}})).unwrap();
        assert_eq!(e.rhythm.phase(),None);
        e.rhythm.select("a").unwrap();
        assert_eq!(e.rhythm.phase(),None);
        e.begin(1);
        e.finish("done");
        assert_eq!(e.rhythm.phase(),Some((true,290)));
        e.step(1,Some(0),600,false);
        assert!(e.current.is_none());
        e.rhythm.handled=false;
        e.step(1,Some(0),600,false);
        assert_eq!(e.current,None);
        assert!(e.overrun.unwrap() >= 10);
        assert!(!e.rhythm.handled);
        e.step(1,Some(BREAK_IDLE_SECONDS),600,false);
        assert_eq!(e.current,Some(1));
        assert!(e.left<=290 && e.left>280);
        e.rhythm.select("").unwrap();
        assert_eq!(e.rhythm.phase(),None);
    }
    #[test]
    fn cycle() {
        let mut e = Engine::default();
        for _ in 0..599 {
            e.tick(1, Some(0), 0)
        }
        e.tick(1, Some(BREAK_IDLE_SECONDS), 0);
        assert_eq!(e.current, Some(0));
        for _ in 0..30 {
            e.tick(1, Some(0), 0)
        }
        assert_eq!(e.day.done, 1);
        assert_eq!(e.used, [0, 600, 600]);
        assert_eq!(e.day.rest, 30)
    }
    #[test]
    fn merge() {
        let mut e = Engine::default();
        e.used = [599, 2670, 10795];
        e.tick(1, None, 0);
        assert_eq!(e.current, Some(2));
        e.finish("done");
        assert_eq!(e.used, [0; 3])
    }
    #[test]
    fn natural() {
        let mut e = Engine::default();
        e.cfg.idle_reset = 0;
        e.used = [90, 230, 800];
        for n in 30..400 {
            e.tick(1, Some(n), 0)
        }
        assert_eq!(e.day.done, 1);
        assert_eq!(e.used, [0, 0, 800]);
        assert_eq!(e.day.active, 0)
    }
    #[test]
    fn studio_short_idle_pauses_then_resumes_without_reset() {
        let mut e = Engine::default();
        e.cfg.mode = "studio".into();
        e.cfg.enabled = [false, true, false];
        e.cfg.idle = 30;
        e.cfg.idle_reset = 300;
        e.cfg.every[1] = 1800;
        e.cfg.duration[1] = 300;
        e.used[1] = 600;
        for n in 1..=59 {
            e.tick(1, Some(n), 600);
            assert_eq!(e.used[1], 600 + n.min(29));
            if n == 30 { assert_eq!(e.idle_progress, Some(0)); }
        }
        e.tick(1, Some(0), 601);
        assert_eq!(e.used[1], 630);
        assert_eq!(e.idle_progress, None);
        for n in 1..300 {
            e.tick(1, Some(n), 601);
            assert_eq!(e.used[1], 630 + n.min(29));
            if n == 165 { assert_eq!(e.idle_progress, Some(50)); }
        }
        e.tick(1, Some(300), 606);
        assert_eq!(e.used[1], 0);
        assert_eq!(e.idle_progress, Some(100));
    }

    #[test]
    fn idle_reset_follows_short_rest() {
        let mut e = Engine::default();
        e.used = [90, 230, 800];
        for n in 30..120 {
            e.tick(1, Some(n), 100);
        }
        assert_eq!(e.used, [0, 230, 800]);
        e.tick(1, Some(120), 100);
        assert_eq!(e.used, [0; 3]);
        e.tick(1, Some(0), 100);
        assert_eq!(e.used, [1; 3]);
    }
    #[test]
    fn sleep() {
        let mut e = Engine::default();
        e.used = [599, 1000, 8000];
        e.tick(3600, Some(0), 0);
        assert_eq!(e.used, [0; 3]);
        assert_eq!(e.day.active, 0)
    }
    #[test]
    fn paused() {
        let mut e = Engine::default();
        e.pause = 2;
        for m in [560, 90, 1200] {
            e.tick(1, None, m)
        }
        assert_eq!(e.day.active, 1)
    }
    #[test]
    fn disabled() {
        let mut e = Engine::default();
        e.cfg.enabled = [false; 3];
        assert_eq!(e.next(), None);
        e.cfg.every[0] = 0;
        assert!(!e.cfg.valid())
    }
    #[test]
    fn defer() {
        let mut e = Engine::default();
        e.used[0] = 600;
        e.begin(0);
        e.finish("later");
        assert_eq!(e.remaining(0), 300);
        assert_eq!(e.day.skipped, 0)
    }
    #[test]
    fn schedule() {
        let mut e = Engine::default();
        e.cfg.schedule = true;
        e.tick(1, None, 500);
        e.tick(1, None, 540);
        assert_eq!(e.used, [1; 3])
    }
}
