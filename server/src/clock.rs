use chrono::{Local, TimeZone};
use serde::{Deserialize, Serialize};

#[derive(Serialize, Deserialize, Clone, Debug)]
pub struct Alarm {
    pub slot: u8,
    #[serde(default)]
    pub table: Option<[u8; 2]>,
    #[serde(default)]
    pub draft: bool,
    pub minutes: u32,
    pub start: u64,
    pub next: Option<(u64, u32)>,
}
impl Alarm {
    pub fn valid(&self, now: u64) -> bool {
        let interval = |n| matches!(n, 25 | 30 | 45 | 50);
        matches!(self.slot, 0 | 2 | 4 | 6)
            && self.table.is_none_or(|[x,y]| x<=100 && y<=100)
            && interval(self.minutes)
            && self.start <= now
            && self
                .next
                .is_none_or(|(at, n)| interval(n) && at > self.start)
    }
    pub fn advance(&mut self, now: u64) {
        if let Some((at, n)) = self.next {
            if at <= now {
                self.minutes = n;
                self.start = at;
                self.next = None;
            }
        }
    }
    pub fn change(&mut self, now: u64, minutes: u32) {
        self.advance(now);
        let tomorrow = Local::now()
            .date_naive()
            .succ_opt()
            .and_then(|d| d.and_hms_opt(0, 0, 0))
            .and_then(|d| Local.from_local_datetime(&d).earliest())
            .map(|t| t.timestamp() as u64)
            .unwrap_or(now + 86400);
        self.next = (minutes != self.minutes).then_some((tomorrow, minutes));
    }
    pub fn phase(&self, now: u64) -> (bool, u32) {
        let work = self.minutes * 60;
        let elapsed = (now.saturating_sub(self.start) % u64::from(work + 300)) as u32;
        if elapsed < work {
            (false, work - elapsed)
        } else {
            (true, work + 300 - elapsed)
        }
    }
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn new_interval_waits_for_host_midnight() {
        let mut a = Alarm {
            minutes: 30,
            start: 123,
            slot: 4,
            table: None,
            draft: false,
            next: Some((5123, 45)),
        };
        a.advance(1923);
        assert_eq!(a.phase(1923), (true, 300));
        assert_eq!(a.phase(2223), (false, 1800));
        a.advance(5123);
        assert_eq!(a.phase(5123), (false, 2700));
        assert!(a.next.is_none());
    }
}
