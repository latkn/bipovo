#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]
mod engine;

// Keep audio and reaction handlers running even while the scene is paused.
#[cfg(windows)]
fn set_background_memory(main: &tauri::WebviewWindow, paused: bool) {
    use webview2_com::Microsoft::Web::WebView2::Win32::*;
    use windows_core::Interface;
    let _ = main.with_webview(move |webview| {
        let target = if paused {
            COREWEBVIEW2_MEMORY_USAGE_TARGET_LEVEL_LOW
        } else {
            COREWEBVIEW2_MEMORY_USAGE_TARGET_LEVEL_NORMAL
        };
        // Older runtimes can keep their default policy.
        let _result = unsafe {
            webview.controller().CoreWebView2()
                .and_then(|v| v.cast::<ICoreWebView2_19>())
                .and_then(|v| v.SetMemoryUsageTargetLevel(target))
        };
    });
}

mod rhythm;
mod language;
mod updates;
mod integration;
mod peer;
mod village_tray;
mod platform;
mod store;
use chrono::{Local, Timelike};
use engine::*;
use language::tr;
use serde_json::{json, Value};
use std::{
    sync::Mutex,
    thread,
    time::{Duration, Instant},
};
use store::Store;
use tauri::{
    menu::MenuBuilder,
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    AppHandle, Emitter, Manager, WebviewUrl, WebviewWindowBuilder,
};
use tauri_plugin_autostart::ManagerExt;
type Shared = Mutex<Store>;
static PROFILE_ID: std::sync::OnceLock<String> = std::sync::OnceLock::new();
fn parallel_profile() -> bool {
    PROFILE_ID.get().is_some_and(|id| id.starts_with("app.efir.desktop.parallel"))
}
fn brand() -> &'static str {
    if parallel_profile() { "Bipovo Test" } else { tr("Бипово", "Bipovo") }
}
fn build_menu(app: &AppHandle) -> tauri::Result<tauri::menu::Menu<tauri::Wry>> {
    let villages = village_tray::submenu(app);
    MenuBuilder::new(app)
        .text("day", format!("{} · {}", tr("Открыть Бипово", "Open Bipovo"), env!("CARGO_PKG_VERSION")))
        .item(&villages)
        .text("mini-toggle", tr("Мини-виджет", "Mini widget"))
        .text("mute", tr("Отключить звук", "Mute sound"))
        .text("start", tr("Начать перерыв", "Start a break"))
        .text("pause", tr("Пауза на 15 мин / продолжить", "Pause for 15 min / resume"))
        .text("focus", tr("Переключить концентрацию", "Toggle focus"))
        .text("settings", tr("Настройки", "Settings"))
        .separator()
        .text("quit", tr("Завершить Бипово", "Quit Bipovo"))
        .build()
}
fn refresh_menu(app: &AppHandle) -> tauri::Result<()> {
    if let Some(tray) = app.tray_by_id("efir") {
        tray.set_menu(Some(build_menu(app)?))?;
    }
    village_tray::refresh(app);
    Ok(())
}
fn today() -> String {
    Local::now().date_naive().to_string()
}
fn panel(a: &AppHandle, compact: bool) {
    if let Some(w) = a.get_webview_window("main") {
        let _ = w.unmaximize();
        let size = if compact {
            tauri::LogicalSize::new(374., 650.)
        } else {
            tauri::LogicalSize::new(904., 680.)
        };
        let _ = w.set_size(size);
        let _ = w.center();
    }
}

#[derive(Default)]
struct MiniState {
    size: Option<String>,
    seen_main: bool,
    minimized: bool,
    automatic: bool,
    scene_paused: bool,
}

impl MiniState {
    fn end_session(&mut self) {
        *self = Self::default();
    }

    // Only react to transitions. Dismissing an automatic mini must not reopen it.
    fn sync_window(&mut self, visible: bool, minimized: bool, exists: bool) -> Option<bool> {
        // An app launched to the tray has not yet been put away by its user.
        self.seen_main |= visible;
        self.transition(minimized || (self.seen_main && !visible), exists)
    }

    fn transition(&mut self, minimized: bool, widget_exists: bool) -> Option<bool> {
        if self.minimized == minimized || self.size.is_none() {
            return None;
        }
        self.minimized = minimized;
        if minimized && !widget_exists {
            self.automatic = true;
            return Some(true);
        }
        if !minimized && std::mem::take(&mut self.automatic) && widget_exists {
            return Some(false);
        }
        None
    }
}

fn mini_command(app: &AppHandle, op: &str, value: &Value) -> Result<(), String> {
    let state = app.state::<Mutex<MiniState>>();
    let mut mini = state.lock().map_err(|_| crate::language::tr("Ошибка мини-виджета", "Mini widget error"))?;
    if matches!(op, "widget-ready" | "widget-size") {
        mini.size = Some(value.as_str().unwrap_or("normal").to_owned());
    }
    let existing = app.get_webview_window("widget");
    let sync = matches!(op, "widget-ready" | "widget-sync");
    let size = if sync {
        let Some(main) = app.get_webview_window("main") else {return Ok(())};
        let visible = main.is_visible().map_err(|e| e.to_string())?;
        let minimized = main.is_minimized().map_err(|e| e.to_string())?;
        let paused = !visible || minimized;
        if (mini.scene_paused != paused || op == "widget-ready")
            && main.emit_to("main", "scene-paused", paused).is_ok()
        {
            mini.scene_paused = paused;
            #[cfg(windows)]
            set_background_memory(&main, paused);
        }
        if mini.size.is_none() {return Ok(());}
        if mini.sync_window(visible, minimized, existing.is_some()).is_none() {
            return Ok(());
        }
        mini.size.as_deref()
    } else {
        if op != "widget-size" { mini.automatic = false; }
        value.as_str()
    };
    let (width, height) = match size {
        Some("small") => (140., 160.),
        Some("tiny") => (140., 70.),
        Some(_) => (158., 198.),
        None => (244., 68.),
    };
    if let Some(w) = existing {
        if op == "widget-size" {
            w.set_size(tauri::LogicalSize::new(width, height)).map_err(|e| e.to_string())?;
        } else {
            let _ = app.emit_to("main", "widget-release", ());
            w.destroy().map_err(|e| {
                if sync { mini.minimized = true; mini.automatic = true; }
                e.to_string()
            })?;
        }
    } else if op == "widget" || sync {
        let url = if size.is_some() { "index.html?widget" } else { "index.html" };
        WebviewWindowBuilder::new(app, "widget", WebviewUrl::App(url.into()))
            .title(brand())
            .inner_size(width, height)
            .transparent(size.is_some())
            .shadow(size.is_none())
            .resizable(false)
            .decorations(false)
            .always_on_top(true)
            .skip_taskbar(true)
            .focused(false)
            .build().map_err(|e| {
                if sync { mini.minimized = false; mini.automatic = false; }
                e.to_string()
            })?;
    }
    Ok(())
}

#[cfg(test)]
mod mini_tests {
    use super::*;
    #[test]
    fn tray_launch_hide_restore_and_minimize() {
        let mut m = MiniState { size: Some("tiny".into()), ..Default::default() };
        assert_eq!(m.sync_window(false, false, false), None);
        assert_eq!(m.sync_window(true, false, false), None);
        assert_eq!(m.sync_window(false, false, false), Some(true));
        assert_eq!(m.sync_window(false, false, true), None);
        assert_eq!(m.sync_window(true, false, true), Some(false));
        assert_eq!(m.sync_window(true, true, false), Some(true));
        m.end_session();
        assert_eq!(m.sync_window(false, false, false), None);
    }
    #[test]
    fn closing_mini_only_skips_current_minimize() {
        let mut m = MiniState { size: Some("small".into()), ..MiniState::default() };
        assert_eq!(m.transition(true,false),Some(true));
        m.automatic = false;
        assert_eq!(m.transition(true,false),None);
        assert_eq!(m.transition(false,false),None);
        assert_eq!(m.transition(true,false),Some(true));
    }
    #[test]
    fn auto_mini_only_owns_windows_it_opened() {
        let mut m = MiniState::default();
        assert_eq!(m.transition(true, false), None);
        m.size = Some("normal".into());
        assert_eq!(m.transition(true, false), Some(true));
        assert_eq!(m.transition(true, false), None);
        assert_eq!(m.transition(false, true), Some(false));
        assert_eq!(m.transition(true, true), None);
        assert_eq!(m.transition(false, true), None);
    }
}
struct Online(std::sync::atomic::AtomicBool);
struct RadioMuted(std::sync::atomic::AtomicBool);
struct OfficeMood(Mutex<String>);
fn show(a: &AppHandle, page: &str) {
    let compact = page == "compact";
    let page = if compact { "office" } else { page };
    if a.get_webview_window("main").is_none() {
        let a = a.clone();
        let init = format!("window.__EFIR_PAGE__={};", json!(page));
        thread::spawn(move || {
            if let Ok(b) = WebviewWindowBuilder::from_config(&a, &a.config().app.windows[0]) {
                if let Ok(w) = b.initialization_script(init).build() {
                    if compact {
                        panel(&a, true)
                    }
                    let _ = w.show();
                    let _ = w.set_focus();
                }
            }
        });
        return;
    }
    if compact {
        panel(a, true)
    }
    if let Some(w) = a.get_webview_window("main") {
        let _ = w.unminimize();
        let _ = w.show();
        let _ = w.set_focus();
        let _ = w.emit("page", page);
    }
}
fn change(s: &mut Store, op: &str, v: Value) -> Result<(), String> {
    let e = &mut s.e;
    match op {
        "start" => e.begin(v.as_u64().unwrap_or(0) as usize),
        "later" | "skip" if e.cfg.mode != "strict" => e.finish(op),
        "resume" if matches!(e.cfg.mode.as_str(),"studio"|"quiet"|"paused") => e.finish("resume"),
        "escape" => e.finish("skip"),
        "meeting" => e.set_meeting(v.as_bool().ok_or(crate::language::tr("Неверный статус", "Invalid status"))?),
        "hold-rest" if e.current.is_some() && matches!(e.cfg.mode.as_str(), "studio" | "quiet") => {
            e.finish("resume");
            e.cfg.mode = "paused".into();
        }
        "pause" => {
            e.pause = v["seconds"].as_u64().unwrap_or(0).min(86400) as u32;
            e.reason = v["reason"].as_str().unwrap_or_default().to_string()
        }
        "focus" => e.focus = !e.focus,
        "clear" => s.clear().map_err(|x| x.to_string())?,
        "config" => {
            let c: Config = serde_json::from_value(v).map_err(|_| crate::language::tr("Проверьте значения", "Check the values"))?;
            if !c.valid() {
                return Err(crate::language::tr("Проверьте интервалы и расписание", "Check the intervals and schedule").into());
            }
            for i in 0..3 {
                if !c.enabled[i] {
                    e.used[i] = 0
                } else if c.every[i] != e.cfg.every[i] {
                    e.used[i] = e.used[i].min(c.every[i].saturating_sub(c.warn))
                }
            }
            e.cfg = c;
        }
        "theme" => {
            let theme = v.as_str().ok_or(crate::language::tr("Неизвестный режим", "Unknown mode"))?;
            if !["system", "light", "dark"].contains(&theme) { return Err(crate::language::tr("Неизвестный режим", "Unknown mode").into()); }
            e.cfg.theme = theme.to_string();
        }
        "palette" => {
            let palette = v.as_str().ok_or(crate::language::tr("Неизвестная палитра", "Unknown palette"))?;
            if !["jade", "ocean", "lavender", "rose", "amber", "forest", "sky", "coral", "slate", "midnight", "plum", "sand"].contains(&palette) { return Err(crate::language::tr("Неизвестная палитра", "Unknown palette").into()); }
            e.cfg.palette = palette.to_string();
        }
        _ => return Err(crate::language::tr("Недоступно", "Unavailable").into()),
    }
    s.save();
    Ok(())
}
#[tauri::command]
async fn control(app: AppHandle, op: String, value: Option<Value>) -> Result<Value, String> {
    let v = value.unwrap_or_default();
    match op.as_str() {
        "compact" => {
            panel(&app, v.as_bool().unwrap_or(false));
            return Ok(Value::Null);
        }
        "session" => {
            if v == false {
                if let Ok(mut m) = app.state::<Mutex<MiniState>>().lock() { m.end_session(); }
            }
            app.state::<Online>()
                .0
                .store(v == true, std::sync::atomic::Ordering::Release);
            return Ok(Value::Null);
        }
        "radio-state" => {
            return Ok(Value::Bool(app.state::<RadioMuted>().0.load(std::sync::atomic::Ordering::Acquire)));
        }
        "toggle-radio" => {
            let muted = app.state::<RadioMuted>().0.load(std::sync::atomic::Ordering::Acquire);
            let _ = app.emit("toggle-radio", ());
            return Ok(Value::Bool(muted));
        }
        "set-radio-state" => {
            let muted = v.as_bool().ok_or(crate::language::tr("Некорректное состояние звука", "Invalid sound state"))?;
            app.state::<RadioMuted>().0.store(muted, std::sync::atomic::Ordering::Release);
            let _ = app.emit("radio-state", muted);
            return Ok(Value::Bool(muted));
        }
        "park" => {
            if let Some(w) = app.get_webview_window("main") {
                let _ = w.hide();
            }
            return Ok(Value::Null);
        }
        "signal" => {
            let shared = app.state::<Signal>();
            let mut status = shared.0.lock().unwrap();
            let label = v["label"].as_str().unwrap_or("");
            status.0 = if label.is_empty() { String::new() } else {
                format!("🔴 {}", label.chars().take(76).collect::<String>())
            };
            status.1 = Instant::now();
            let live = !label.is_empty() && v["live"].as_bool() == Some(true);
            if live || status.2 {
                status.3 = Some(status.1);
            }
            status.2 = live;
            return Ok(Value::Null);
        }
        "office-status" => {
            let mood = v.as_str().unwrap_or("").chars().take(80).collect::<String>();
            *app.state::<OfficeMood>().0.lock().map_err(|_| crate::language::tr("Ошибка статуса", "Status error"))? = mood.clone();
            let _ = app.emit("office-status", mood.clone());
            return Ok(Value::String(mood));
        }
        "get-office-status" => {
            return Ok(Value::String(app.state::<OfficeMood>().0.lock().map_err(|_| crate::language::tr("Ошибка статуса", "Status error"))?.clone()));
        }
        "auto" => {
            let m = app.autolaunch();
            if let Some(on) = v.as_bool() {
                if on { m.enable() } else { m.disable() }.map_err(|x| x.to_string())?;
                let path = app.path().app_data_dir().map_err(|x| x.to_string())?;
                std::fs::write(path.join("autostart-initialized"), b"1").map_err(|x| x.to_string())?;
            }
            return m.is_enabled().map(Value::Bool).map_err(|x| x.to_string());
        }
        "office" => {
            show(&app, "office");
            if let Some(w) = app.get_webview_window("ping") {
                let _ = w.destroy();
            }
            return Ok(Value::Null);
        }
        "ping" => {
            if app.get_webview_window("ping").is_none() {
                if let Some(m) = app.primary_monitor().ok().flatten() {
                    let area = m.work_area();
                    let scale = m.scale_factor();
                    let x = area.position.x + area.size.width as i32 - (374. * scale) as i32;
                    let y = area.position.y + area.size.height as i32 - (182. * scale) as i32;
                    let w = WebviewWindowBuilder::new(
                        &app,
                        "ping",
                        WebviewUrl::App("index.html".into()),
                    )
                    .title(brand())
                    .inner_size(350., 154.)
                    .always_on_top(true)
                    .skip_taskbar(true)
                    .decorations(false)
                    .visible(false)
                    .focused(false)
                    .build()
                    .map_err(|e| e.to_string())?;
                    let _ = w.set_position(tauri::PhysicalPosition::new(x, y));
                    let _ = w.show();
                    thread::spawn(move || {
                        thread::sleep(Duration::from_secs(8));
                        let _ = w.destroy();
                    });
                }
            }
            return Ok(Value::Null);
        }
        "open" => {
            show(&app, "day");
            return Ok(Value::Null);
        }

        "widget-ready" | "widget-sync" | "widget" | "widget-size" | "widget-close" => {
            mini_command(&app, &op, &v)?;
            return Ok(Value::Null);
        }
        "widget-move" => {
            // No system move loop or wireframe. The offset is relative to the glass,
            // not an absolute position or a stored cursor sample.
            if let Some(w) = app.get_webview_window("widget") {
                let scale = w.scale_factor().map_err(|e| e.to_string())?;
                let pointer = app.cursor_position().map_err(|e| e.to_string())?;
                let dx = v["x"].as_f64().unwrap_or_default().clamp(0., 244.);
                let dy = v["y"].as_f64().unwrap_or_default().clamp(0., 198.);
                let target = tauri::PhysicalPosition::new(
                    (pointer.x - scale * dx).round() as i32,
                    (pointer.y - scale * dy).round() as i32,
                );
                w.set_position(target).map_err(|e| e.to_string())?;
            }
            return Ok(Value::Null);
        }
        "quit" => {
            app.exit(0);
            return Ok(Value::Null);
        }
        _ => {}
    }
    let shared = app.state::<Shared>();
    let mut s = shared.lock().map_err(|_| crate::language::tr("Ошибка таймера", "Timer error"))?;
    if op == "report" {
        return Ok(s.report(v.as_i64().unwrap_or(1)));
    }
    if op == "clock-sync" {
        s.e.rhythm.sync(v)?;
    } else if op == "clock-select" {
        s.e.rhythm.select(v.as_str().ok_or("Invalid selection")?)?;
    } else if op != "get" {
        change(&mut s, &op, v)?
    }
    Ok(json!({"e":s.e,"breakIn":s.e.break_in(),"error":s.error}))
}
// A hidden WebView may suspend animation frames, so the renderer signals
// readiness after layout, without waiting for requestAnimationFrame.
#[tauri::command]
fn rest_ready(window: tauri::WebviewWindow) -> Result<(), String> {
    let Some(index) = window.label().strip_prefix("rest-").and_then(|n| n.parse::<usize>().ok()) else {
        return Err("Not a break window".into());
    };
    let monitors = window.available_monitors().map_err(|e| e.to_string())?;
    let Some(screen) = monitors.get(index) else { return Ok(()) };
    let state = window.state::<Shared>();
    let active = {
        let s = state.lock().map_err(|_| "Timer unavailable")?;
        s.e.current.is_some() && s.e.cfg.mode != "soft"
    };
    if !active { return Ok(()) }
    window.set_position(*screen.position()).map_err(|e| e.to_string())?;
    window.set_size(*screen.size()).map_err(|e| e.to_string())?;
    window.show().map_err(|e| e.to_string())?;
    if index == 0 { let _ = window.set_focus(); }
    Ok(())
}
fn windows(a: &AppHandle, e: &Engine, day_end: bool) {
    let full = e.current.is_some() && e.cfg.mode != "soft";
    let notice = e.overdue_notice() || (e.warning() && e.cfg.mode!="studio") || (!full && e.current.is_some()) || day_end;
    let mut keep = Vec::new();
    if full || notice {
        if let Ok(monitors) = a.available_monitors() {
            for (i, m) in monitors.iter().enumerate() {
                let name = if full {
                    format!("rest-{i}")
                } else {
                    "notice".into()
                };
                let mut pos = *m.position();
                let mut size = *m.size();
                if !full {
                    let area = m.work_area();
                    size.width = (366. * m.scale_factor()) as u32;
                    size.height = (156. * m.scale_factor()) as u32;
                    pos.x = area.position.x + area.size.width as i32 - size.width as i32 - 18;
                    pos.y = area.position.y + area.size.height as i32 - size.height as i32 - 18
                }
                let w = a.get_webview_window(&name).or_else(|| {
                    WebviewWindowBuilder::new(a, &name, WebviewUrl::App("index.html".into()))
                        .title(format!("{} · {}", brand(), tr("Перерыв", "Break")))
                        .visible(false)
                        .focused(false)
                        .decorations(false)
                        .skip_taskbar(true)
                        .always_on_top(true)
                        .resizable(false)
                        .shadow(false)
                        .build()
                        .ok()
                });
                if let Some(w) = w {
                    if w.outer_position().ok() != Some(pos) {
                        let _ = w.set_position(pos);
                    }
                    if w.inner_size().ok() != Some(size) {
                        let _ = w.set_size(size);
                    }
                    if !full && !w.is_visible().unwrap_or(false) {
                        let _ = w.show();
                    }
                }
                keep.push(name);
                if !full {
                    break;
                }
            }
        }
    }
    for (k, w) in a.webview_windows() {
        if (k.starts_with("rest-") || k == "notice") && !keep.contains(&k) {
            let _ = w.destroy();
        }
    }
}
// Tray label, watchdog heartbeat, live microphone and last local PTT activity.
struct Signal(Mutex<(String, Instant, bool, Option<Instant>)>);
fn radio_idle(os: Option<u32>, live: bool, elapsed: Option<u64>) -> Option<u32> {
    match elapsed {
        Some(age) if live && age < 8 => Some(0),
        Some(age) => os.map(|idle| idle.min(age.min(u32::MAX as u64) as u32)),
        None => os,
    }
}
#[test]
fn push_to_talk_is_local_activity() {
    assert_eq!(radio_idle(Some(90), false, None), Some(90));
    assert_eq!(radio_idle(Some(90), true, Some(4)), Some(0));
    assert_eq!(radio_idle(Some(90), false, Some(3)), Some(3));
    assert_eq!(radio_idle(Some(90), true, Some(35)), Some(35));
    assert_eq!(radio_idle(Some(1), false, Some(20)), Some(1));
}
fn tray_icon(a: &AppHandle, color: [u8; 3]) -> tauri::image::Image<'static> {
    let img = a.default_window_icon().unwrap();
    let w = img.width();
    let h = img.height();
    let mut data = img.rgba().to_vec();
    for (i, p) in data.chunks_exact_mut(4).enumerate() {
        let x = i as i32 % w as i32 - (w * 3 / 4) as i32;
        let y = i as i32 / w as i32 - (h * 3 / 4) as i32;
        if x * x + y * y < (w as i32 / 4).pow(2) {
            p.copy_from_slice(&[color[0], color[1], color[2], 255]);
        }
    }
    tauri::image::Image::new_owned(data, w, h)
}
fn run(a: AppHandle) {
    let mut hidden = 0;
    let keep = std::env::args().any(|a| a == "--keep-ui");
    let mut previous = 0;
    let mut watchdog = false;
    let mut then = Instant::now();
    let mut saved = then;
    let mut end = 0u32;
    loop {
        thread::sleep(Duration::from_secs(1));
        let elapsed = then.elapsed().as_secs();
        let dt = elapsed.min(86400) as u32;
        then += Duration::from_secs(elapsed);
        let now = Local::now();
        let os_idle = platform::idle();
        let idle = {
            let signal = a.state::<Signal>();
            let status = signal.0.lock().unwrap();
            radio_idle(os_idle, status.2, status.3.map(|at| at.elapsed().as_secs()))
        };
        let (e, error) = {
            let state = a.state::<Shared>();
            let Ok(mut s) = state.lock() else {
                a.exit(1);
                return;
            };
            s.rollover(today());
            let before = s.e.current;
            let outside = s.e.outside;
            s.e.step(dt, idle, now.hour() * 60 + now.minute(), platform::locked());
            if !outside && s.e.outside && now.hour() * 60 + now.minute() == s.e.cfg.end {
                end = 12
            } else {
                end = end.saturating_sub(dt)
            }
            if before != s.e.current || saved.elapsed().as_secs() >= 30 {
                s.save();
                saved = then
            }
            (s.e.clone(), s.error)
        };
        windows(&a, &e, end > 0);
        let _ = mini_command(&a, "widget-sync", &Value::Null);
        if !keep
            && a.get_webview_window("widget").is_none()
            && !a
                .state::<Online>()
                .0
                .load(std::sync::atomic::Ordering::Acquire)
        {
            if let Some(w) = a.get_webview_window("main") {
                if matches!(w.is_visible(), Ok(false)) {
                    hidden += 1;
                    if hidden >= 6 {
                        hidden = 0;
                        let _ = w.destroy();
                    }
                } else {
                    hidden = 0
                }
            }
        } else {
            hidden = 0
        }
        let counting = e.cfg.mode == "quiet" && !e.cfg.enabled.iter().any(|v| *v);
        let left = if e.current.is_some() {
            e.left
        } else if counting {
            e.day.active
        } else if let Some(seconds) = e.overrun {
            seconds
        } else if e.pause > 0 {
            e.pause
        } else if let Some((_,seconds))=e.rhythm.phase() {
            seconds
        } else {
            e.next().map(|i| e.remaining(i)).unwrap_or_default()
        };
        let phase = if e.current.is_some() {
            tr("Перерыв", "Break")
        } else if counting {
            tr("Активное время сегодня", "Active today")
        } else if e.meeting || e.pause > 0 || e.outside || e.cfg.mode == "paused" {
            tr("Пауза", "Paused")
        } else if e.away {
            tr("Отошёл", "Away")
        } else if e.overrun.is_some() {
            tr("Перерыв после паузы", "Break when idle")
        } else if e.focus {
            tr("Концентрация", "Focus")
        } else {
            tr("До перерыва", "Until break")
        };
        let (msg, age) = {
            let sig = a.state::<Signal>();
            let guard = sig.0.lock().unwrap();
            (guard.0.clone(), guard.1.elapsed().as_secs())
        };
        let tx = msg.starts_with("🔴");
        if tx && age >= 30 {
            if let Some(w) = a.get_webview_window("main") {
                let _ = w.emit("mute", ());
            }
            if age >= 34 && !watchdog {
                watchdog = true;
                if let Some(w) = a.get_webview_window("main") {
                    let _ = w.reload();
                    a.state::<Signal>().0.lock().unwrap().0.clear();
                }
            }
        } else {
            watchdog = false
        }
        if let Some(t) = a.tray_by_id("efir") {
            let code = if tx {
                1
            } else if e.current.is_some() {
                2
            } else if e.warning() {
                3
            } else if e.focus {
                4
            } else if e.meeting || e.away || e.outside || e.pause > 0 || e.cfg.mode == "paused" {
                5
            } else {
                0
            };
            if previous != code {
                previous = code;
                let icon = if code == 0 {
                    a.default_window_icon().unwrap().clone()
                } else {
                    tray_icon(
                        &a,
                        [
                            [0, 0, 0],
                            [246, 53, 40],
                            [70, 218, 162],
                            [255, 182, 71],
                            [123, 157, 255],
                            [149, 170, 175],
                        ][code],
                    )
                };
                let _ = t.set_icon(Some(icon));
            }
            let phase = if !msg.is_empty() && (tx || age < 20) {
                msg.as_str()
            } else {
                phase
            };
            let _ = t.set_tooltip(Some(format!(
                "{} · {phase} {}{:02}:{:02}",
                brand(),
                if e.overrun.is_some() { "−" } else { "" },
                left / 60,
                left % 60
            )));
        }
        let _ = a.emit("tick", json!({"e":e,"breakIn":e.break_in(),"error":error}));
    }
}
fn main() {
    let context = tauri::generate_context!();
    PROFILE_ID.set(context.config().identifier.clone()).expect("profile initialization");
    tauri::Builder::default()
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(tauri_plugin_single_instance::init(|a, _, _| show(a, "day")))
        .plugin(
            tauri_plugin_autostart::Builder::new()
                // Reuse the pre-rename login entry to avoid launching two clients.
                .app_name(if parallel_profile() { "Bipovo-Test-0.9.18" } else { "EFIR" })
                .args(["--tray"])
                .build(),
        )
        .plugin(tauri_plugin_global_shortcut::Builder::new().build())
        .invoke_handler(tauri::generate_handler![
            control,
            rest_ready,
            language::get_language, language::set_language,
            updates::check_update, updates::install_update,
            integration::credential,
            integration::shortcuts,
            peer::village_edit, peer::village_roster, peer::office_connect,
            peer::village_hosts, peer::village_host,
            peer::office_send
        ])
        .on_window_event(|w, event| {
            if let tauri::WindowEvent::CloseRequested { api, .. } = event {
                if w.label() == "widget" {
                    if let Ok(mut mini) = w.state::<Mutex<MiniState>>().lock() {
                        mini.automatic = false;
                    }
                    let _ = w.emit_to("main", "widget-release", ());
                }
                if w.label() == "main" {
                    api.prevent_close();
                    let _ = w.hide();
                }
                if w.label().starts_with("rest-") {
                    if let Ok(mut s) = w.state::<Shared>().lock() {
                        let action=if matches!(s.e.cfg.mode.as_str(),"studio"|"quiet"|"paused") {"resume"} else {"escape"};
                        let _ = change(&mut s, action, Value::Null);
                    }
                }
            }
        })
        .setup(|app| {
            if !parallel_profile() {
                updates::install_pending(app.handle());
                updates::background(app.handle().clone());
            } else if let Some(window) = app.get_webview_window("main") {
                let _ = window.set_title(brand());
            }
            app.manage(peer::Network::default());
            app.manage(Mutex::new(MiniState {
                ..MiniState::default()
            }));
            app.manage(Online(std::sync::atomic::AtomicBool::new(false)));
            app.manage(RadioMuted(std::sync::atomic::AtomicBool::new(true)));
            app.manage(OfficeMood(Mutex::new(String::new())));
            app.manage(Signal(Mutex::new((String::new(), Instant::now(), false, None))));
            let path = app.path().app_data_dir()?;
            std::fs::create_dir_all(&path)?;
            language::init(app.handle());
            // Only initialize installed builds once. Respect subsequent OS and in-app changes.
            let marker = path.join("autostart-initialized");
            if !parallel_profile() && !cfg!(debug_assertions) && !marker.exists() {
                let launch = app.autolaunch();
                if launch.enable().is_ok() {
                    let _ = std::fs::write(marker, b"1");
                }
            }
            let mut store = Store::open(
                rusqlite::Connection::open(path.join("efir.sqlite"))?,
                today(),
            )?;
            // Process startup only. Reopening the window from the tray keeps progress.
            store.e.used = [0; 3];
            app.manage(Mutex::new(store));
            let _villages = village_tray::install(app.handle())?;
            peer::restore_hosts(app.handle().clone());
            let menu = build_menu(app.handle())?;
            TrayIconBuilder::with_id("efir")
                .icon(app.default_window_icon().unwrap().clone())
                .menu(&menu)
                .show_menu_on_left_click(false)
                .on_tray_icon_event(|t, e| {
                    if let TrayIconEvent::Click {
                        button: MouseButton::Left,
                        button_state: MouseButtonState::Up,
                        ..
                    } = e
                    {
                        show(t.app_handle(), "day")
                    }
                })
                .on_menu_event(|a, event| match event.id().as_ref() {
                    "quit" => a.exit(0),
                    "mini-toggle" => {
                        let a = a.clone();
                        thread::spawn(move || {
                            let size = a.state::<Mutex<MiniState>>().lock().ok().and_then(|m|m.size.clone());
                            if let Some(size) = size { let _ = mini_command(&a, "widget", &json!(size)); }
                            else { show(&a, "office"); }
                        });
                    }
                    id if id.starts_with("host-") => village_tray::handle(a, id),
                    "mute" => {
                        let _ = a.emit("mute-all", ());
                    }
                    op @ ("start" | "pause" | "focus") => {
                        if let Ok(mut s) = a.state::<Shared>().lock() {
                            let v = if op == "pause" {
                                json!({"seconds":if s.e.pause==0{900}else{0}})
                            } else {
                                json!(0)
                            };
                            let _ = change(&mut s, op, v);
                        }
                    }
                    page => show(a, page),
                })
                .build(app)?;
            if !std::env::args().any(|a| a == "--tray") {
                app.get_webview_window("main").unwrap().show()?
            }
            let a = app.handle().clone();
            thread::spawn(move || run(a));
            Ok(())
        })
        .build(context)
        .expect("Bipovo")
        .run(|a, e| {
            if let tauri::RunEvent::ExitRequested {
                code: None,
                ref api,
                ..
            } = e
            {
                api.prevent_exit()
            }
            if matches!(e, tauri::RunEvent::Exit) {
                if let Ok(mut s) = a.state::<Shared>().lock() {
                    s.save()
                }
            }
        })
}

