// Native menu stays usable even when the main WebView has been destroyed.
use crate::{peer, language::tr};
use serde_json::Value;
use std::sync::Mutex;
use tauri::{
    menu::{MenuItem, Submenu},
    AppHandle, Listener, Manager, Wry,
};
use tokio::sync::mpsc;

struct VillageMenu {
    menu: Submenu<Wry>,
    refresh: mpsc::Sender<()>,
    error: Mutex<Option<String>>,
}

fn host_row(h: &Value) -> (String, String) {
    let title: String = h["title"]
        .as_str()
        .unwrap_or("Деревня")
        .chars()
        .filter(|c| !c.is_control())
        .take(48)
        .collect();
    let title = title.replace('&', "&&");
    let server = h["server"].as_str().unwrap_or_default();
    if h["running"] == true {
        let guests = h["guests"].as_u64().unwrap_or(0);
        let suffix = if guests > 0 {
            format!(" · {} {guests}", tr("в гостях", "guests"))
        } else {
            String::new()
        };
        (
            format!("host-stop:{server}"),
            format!("● {title}{suffix} — {}", tr("Остановить", "Stop")),
        )
    } else {
        (
            format!("host-start:{server}"),
            format!("○ {title} — {}", tr("Запустить", "Start")),
        )
    }
}

fn redraw(
    app: &AppHandle,
    menu: &Submenu<Wry>,
    hosts: &[Value],
    error: Option<String>,
) -> tauri::Result<()> {
    let count = hosts.iter().filter(|h| h["running"] == true).count();
    menu.set_text(format!("{} · {count}/{}", tr("Мои деревни · запущено", "My villages · running"), hosts.len()))?;
    for i in (0..menu.items()?.len()).rev() {
        menu.remove_at(i)?;
    }
    if let Some(msg) = error {
        menu.append(&MenuItem::with_id(
            app,
            "village-error",
            msg,
            false,
            None::<&str>,
        )?)?;
    }
    if hosts.is_empty() {
        menu.append(&MenuItem::with_id(
            app,
            "village-empty",
            tr("Нет своих деревень", "No villages yet"),
            false,
            None::<&str>,
        )?)?;
    }
    for host in hosts {
        let (id, label) = host_row(host);
        menu.append(&MenuItem::with_id(app, id, label, true, None::<&str>)?)?;
    }
    Ok(())
}

pub fn install(app: &AppHandle) -> tauri::Result<Submenu<Wry>> {
    let menu = Submenu::new(app, tr("Мои деревни", "My villages"), true)?;
    let (refresh, mut rx) = mpsc::channel(1);
    app.manage(VillageMenu {
        menu: menu.clone(),
        refresh: refresh.clone(),
        error: Mutex::new(None),
    });
    app.listen("village-hosts", move |_| {
        let _ = refresh.try_send(());
    });
    let _ = app.state::<VillageMenu>().refresh.try_send(());
    let view = menu.clone();
    let app = app.clone();
    tauri::async_runtime::spawn(async move {
        while rx.recv().await.is_some() {
            let hosts = peer::village_hosts(app.clone());
            let error = app.state::<VillageMenu>().error.lock().unwrap().clone();
            let copy = app.clone();
            let target = view.clone();
            let _ = app.run_on_main_thread(move || {
                let _ = redraw(&copy, &target, &hosts, error);
            });
        }
    });
    Ok(menu)
}

pub fn submenu(app: &AppHandle) -> Submenu<Wry> {
    app.state::<VillageMenu>().menu.clone()
}

pub fn refresh(app: &AppHandle) {
    let _ = app.state::<VillageMenu>().refresh.try_send(());
}

pub fn handle(app: &AppHandle, id: &str) {
    let Some((action, server)) = id.split_once(':') else {
        return;
    };
    let running = match action {
        "host-start" => true,
        "host-stop" => false,
        _ => return,
    };
    let server = server.to_owned();
    let app = app.clone();
    tauri::async_runtime::spawn(async move {
        let result = peer::village_host(app.clone(), server, running).await;
        let menu = app.state::<VillageMenu>();
        *menu.error.lock().unwrap() = result.err();
        let _ = menu.refresh.try_send(());
    });
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn row_matches_server_and_action() {
        let mut v = serde_json::json!({"title":"A&B","server":"efir-host://abc","running":false});
        let (action, label) = host_row(&v);
        assert_eq!(action, "host-start:efir-host://abc");
        assert!(label.contains("A&&B"));
        v["running"] = true.into();
        let (action, label) = host_row(&v);
        assert_eq!(action, "host-stop:efir-host://abc");
        assert!(label.contains("Остановить"));
    }
}
