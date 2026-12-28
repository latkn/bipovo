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
    #[cfg(target_os = "macos")]
    { vault::access(account, secret) }
    #[cfg(windows)]
    {
        let service = if crate::parallel_profile() {
            crate::PROFILE_ID.get().unwrap().as_str()
        } else { "app.efir.desktop" };
        let entry = keyring::Entry::new(service, &account).map_err(|x| x.to_string())?;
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

// The bundle identifier and data directory must stay stable across upgrades.
// Only the Keychain service name changes. Never fall back after an access denial.
#[cfg(any(all(test,windows), target_os = "macos"))]
#[cfg_attr(not(target_os="macos"), allow(dead_code))]
mod vault {
    use keyring::{Entry, Error};
    use std::{collections::HashMap, sync::{LazyLock, Mutex}};

    const CURRENT: &str = "Bipovo";
    const LEGACY: &str = "app.efir.desktop";
    static OPEN: LazyLock<Mutex<HashMap<String, String>>> = LazyLock::new(Default::default);

    fn read(mut get: impl FnMut(&str) -> keyring::Result<String>,
            save: impl FnOnce(&str) -> keyring::Result<()>) -> keyring::Result<String> {
        match get(CURRENT) {
            Err(Error::NoEntry) => {
                let original = get(LEGACY)?;
                // Keep the original for rollback, including if copying fails.
                let _ = save(&original);
                Ok(original)
            }
            result => result,
        }
    }

    pub(super) fn cached(account: &str) -> Result<String, String> {
        OPEN.try_lock().map_err(|_| "vault_busy")?.get(account).cloned().ok_or("profile_locked".into())
    }

    pub(super) fn access(account: String, secret: Option<String>) -> Result<String,String> {
        let entry = |service: &str| Entry::new(service, &account);
        let mut open = OPEN.lock().map_err(|_| "vault_busy")?;
        let result = match secret.as_deref() {
            Some("") => {
                open.remove(&account);
                for name in [LEGACY, CURRENT] {
                    match entry(name).and_then(|e| e.delete_credential()) {
                        Ok(()) | Err(Error::NoEntry) => (),
                        Err(_) => return Err("keychain_access".into()),
                    }
                }
                return Ok(String::new());
            }
            Some(value) => entry(CURRENT).and_then(|e| e.set_password(value)).map(|_| value.to_owned()),
            None => {
                if let Some(value) = open.get(&account) { return Ok(value.clone()); }
                read(|name| entry(name)?.get_password(), |value| entry(CURRENT)?.set_password(value))
            }
        }.map_err(|err| if matches!(err, Error::NoEntry) {"profile_missing"} else {"keychain_access"})?;
        if !account.starts_with("host:") { open.insert(account.clone(), result.clone()); }
        Ok(if secret.is_some() { String::new() } else { result })
    }

    #[test]
    fn migration_preserves_login() {
        assert_eq!(read(|name| if name==LEGACY {Ok("old".into())} else {Err(Error::NoEntry)},
            |v| {assert_eq!(v,"old"); Err(Error::NoEntry)}).unwrap(),"old");
        assert_eq!(read(|name| {assert_eq!(name,CURRENT);Ok("new".into())}, |_| panic!()).unwrap(),"new");
        assert!(read(|name| {assert_eq!(name,CURRENT);Err(Error::BadEncoding(vec![]))}, |_| panic!()).is_err());
    }
}

pub fn roster_credential(account: String) -> Result<String,String> {
    #[cfg(target_os = "macos")]
    { vault::cached(&account) }
    #[cfg(not(target_os = "macos"))]
    { credential(account, None) }
}
