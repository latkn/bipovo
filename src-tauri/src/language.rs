use std::sync::atomic::{AtomicBool, Ordering};
use tauri::{AppHandle, Manager};

static ENGLISH: AtomicBool = AtomicBool::new(false);

pub fn english() -> bool { ENGLISH.load(Ordering::Acquire) }
pub fn tr<'a>(ru: &'a str, en: &'a str) -> &'a str { if english() { en } else { ru } }

fn system_english() -> bool {
    #[cfg(windows)]
    {
        #[link(name = "kernel32")]
        extern "system" { fn GetUserDefaultUILanguage() -> u16; }
        // Windows primary language ID for English is 0x09.
        return unsafe { GetUserDefaultUILanguage() } & 0x3ff == 0x09;
    }
    #[cfg(target_os = "macos")]
    {
        return std::process::Command::new("defaults").args(["read", "-g", "AppleLanguages"])
            .output().ok().map(|o| String::from_utf8_lossy(&o.stdout).trim_start_matches(|c: char| !c.is_alphabetic()).starts_with("en")).unwrap_or(false);
    }
    #[cfg(not(any(windows, target_os = "macos")))]
    {
        ["LC_ALL", "LC_MESSAGES", "LANG"].iter().find_map(|k| std::env::var(k).ok().filter(|v| !v.is_empty()))
            .map(|v| v.to_lowercase().starts_with("en")).unwrap_or(false)
    }
}

pub fn init(app: &AppHandle) {
    let saved = app.path().app_data_dir().ok().and_then(|p| std::fs::read_to_string(p.join("language")).ok());
    ENGLISH.store(match saved.as_deref() { Some("en") => true, Some("ru") => false, _ => system_english() }, Ordering::Release);
}

#[tauri::command]
pub fn get_language() -> String { if english() { "en" } else { "ru" }.into() }

#[tauri::command]
pub fn set_language(app: AppHandle, language: String) -> Result<(), String> {
    if !matches!(language.as_str(), "en" | "ru") { return Err("Unsupported language".into()); }
    let path = app.path().app_data_dir().map_err(|e| e.to_string())?.join("language");
    std::fs::write(path, &language).map_err(|e| e.to_string())?;
    ENGLISH.store(language == "en", Ordering::Release);
    crate::refresh_menu(&app).map_err(|e| e.to_string())?;
    Ok(())
}
