static LOCKED: std::sync::atomic::AtomicBool = std::sync::atomic::AtomicBool::new(false);
pub fn locked() -> bool {
    LOCKED.load(std::sync::atomic::Ordering::Relaxed)
}
pub fn idle() -> Option<u32> {
    read_idle()
}
#[cfg(windows)]
pub fn read_idle() -> Option<u32> {
    #[repr(C)]
    struct Last {
        size: u32,
        time: u32,
    }
    #[link(name = "user32")]
    extern "system" {
        fn GetLastInputInfo(p: *mut Last) -> i32;
        fn OpenInputDesktop(flags: u32, inherit: i32, access: u32) -> isize;
        fn CloseDesktop(handle: isize) -> i32;
    }
    #[link(name = "kernel32")]
    extern "system" {
        fn GetTickCount() -> u32;
    }
    let mut last = Last {
        size: std::mem::size_of::<Last>() as u32,
        time: 0,
    };
    unsafe {
        static LOCK: std::sync::OnceLock<std::sync::Mutex<Option<std::time::Instant>>> =
            std::sync::OnceLock::new();
        let desk = OpenInputDesktop(0, 0, 1);
        if desk == 0 {
            LOCKED.store(true, std::sync::atomic::Ordering::Relaxed);
            let mut start = LOCK.get_or_init(Default::default).lock().ok()?;
            return Some(
                start
                    .get_or_insert_with(std::time::Instant::now)
                    .elapsed()
                    .as_secs() as u32,
            );
        }
        CloseDesktop(desk);
        LOCKED.store(false, std::sync::atomic::Ordering::Relaxed);
        if let Some(lock) = LOCK.get() {
            *lock.lock().ok()? = None
        }
        if GetLastInputInfo(&mut last) == 0 {
            return None;
        }
        Some(GetTickCount().wrapping_sub(last.time) / 1000)
    }
}
#[cfg(target_os = "macos")]
pub fn read_idle() -> Option<u32> {
    #[link(name = "ApplicationServices", kind = "framework")]
    extern "C" {
        fn CGEventSourceSecondsSinceLastEventType(state: i32, event: u32) -> f64;
    }
    let seconds = unsafe { CGEventSourceSecondsSinceLastEventType(0, u32::MAX) };
    seconds.is_finite().then_some(seconds as u32)
}
#[cfg(not(any(windows, target_os = "macos")))]
pub fn read_idle() -> Option<u32> {
    None
}
