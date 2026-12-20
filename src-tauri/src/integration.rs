use tauri::{AppHandle, Emitter, Manager};
use tauri_plugin_global_shortcut::{GlobalShortcutExt, Shortcut, ShortcutState};
#[tauri::command]
pub fn shortcuts(app: AppHandle, keys: Vec<String>) -> Result<(), String> {
    let m = app.global_shortcut();
    m.unregister_all().map_err(|x| x.to_string())?;
    if keys.is_empty() {
        return Ok(());
    }
    if keys.len() != 1 {
        return Err(crate::language::tr("Укажи одно сочетание для кабинета", "Specify one shortcut for the room").into());
    }
    for key in &keys {
        let s: Shortcut = key.parse().map_err(|_| {
            let _ = m.unregister_all();
            crate::language::tr("Проверь сочетание клавиш", "Check the keyboard shortcut")
        })?;
        if s.mods.is_empty() {
            let _ = m.unregister_all();
            return Err(crate::language::tr("Добавь Ctrl, Alt или Shift", "Add Ctrl, Alt or Shift").into());
        }
        if let Err(e) = m.on_shortcut(s, move |a, _, event| {
            if let Some(w) = a.get_webview_window("main") {
                let _ = w.emit("ptt", event.state() == ShortcutState::Pressed);
            }
        }) {
            let _ = m.unregister_all();
            return Err(e.to_string());
        }
    }
    Ok(())
}
#[tauri::command]
pub fn credential(account: String, secret: Option<String>) -> Result<String, String> {
    #[cfg(any(windows, target_os = "macos"))]
    {
        let entry = keyring::Entry::new("app.efir.desktop", &account).map_err(|x| x.to_string())?;
        if let Some(value) = secret {
            if value.is_empty() {
                entry.delete_credential()
            } else {
                entry.set_password(&value)
            }
            .map_err(|x| x.to_string())?;
            Ok(String::new())
        } else {
            entry.get_password().map_err(|x| x.to_string())
        }
    }
    #[cfg(not(any(windows, target_os = "macos")))]
    {
        Err(crate::language::tr("Нет системного хранилища", "System credential storage is unavailable").into())
    }
}
