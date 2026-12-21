use super::*;
use std::collections::{BTreeMap, BTreeSet};
use std::path::Path;
use tauri::Emitter;

pub(super) const PREFIX: &str = "efir-host://";
const STORAGE: &str = "Не удалось сохранить список серверов";

#[derive(Default)]
pub(super) struct Hosts {
    known: BTreeMap<String, String>,
    live: BTreeMap<String, Running>,
    restore: BTreeSet<String>,
}

struct Running {
    ep: Endpoint,
    hub: Shared,
    listener: tokio::task::JoinHandle<()>,
    online: bool,
    guests: usize,
}

impl Running {
    async fn shutdown(mut self) {
        self.listener.abort();
        let _ = (&mut self.listener).await;
        self.ep.close().await;
    }
}

impl Drop for Running {
    fn drop(&mut self) {
        self.listener.abort();
    }
}

pub(super) fn host_id(server: &str) -> Result<&str> {
    let id = server
        .strip_prefix(PREFIX)
        .ok_or("Только локальная деревня")?;
    if id
        .parse::<EndpointId>()
        .is_ok_and(|key| key.to_string() == id)
    {
        Ok(id)
    } else {
        Err("Неверный адрес".into())
    }
}

fn db_path(dir: &Path, id: &str) -> PathBuf {
    dir.join(format!("office-{id}.sqlite"))
}

// Only endpoint IDs, never private keys, membership tokens or activity records.
fn registry(dir: &Path) -> Result<rusqlite::Connection> {
    let db =
        rusqlite::Connection::open(dir.join("running-villages.sqlite")).map_err(|_| STORAGE)?;
    db.execute_batch(
        "PRAGMA secure_delete=ON; CREATE TABLE IF NOT EXISTS running(id TEXT PRIMARY KEY)",
    )
    .map_err(|_| STORAGE)?;
    Ok(db)
}

fn remember(dir: &Path, id: &str, on: bool) -> Result<()> {
    registry(dir)?
        .execute(
            if on {
                "INSERT OR IGNORE INTO running VALUES(?1)"
            } else {
                "DELETE FROM running WHERE id=?1"
            },
            [id],
        )
        .map_err(|_| STORAGE)?;
    Ok(())
}

fn scan(dir: &Path) -> Result<Hosts> {
    let mut hosts = Hosts::default();
    for file in std::fs::read_dir(dir).map_err(|_| STORAGE)?.flatten() {
        let name = file.file_name();
        let Some(id) = name
            .to_str()
            .and_then(|s| s.strip_prefix("office-"))
            .and_then(|s| s.strip_suffix(".sqlite"))
        else {
            continue;
        };
        if host_id(&format!("{PREFIX}{id}")).is_err() {
            continue;
        }
        let Ok(db) = rusqlite::Connection::open_with_flags(
            file.path(),
            rusqlite::OpenFlags::SQLITE_OPEN_READ_ONLY,
        ) else {
            continue;
        };
        if let Ok(title) = db.query_row(
            "SELECT json_extract(data,'$.name') FROM office LIMIT 1",
            [],
            |row| row.get::<_, String>(0),
        ) {
            hosts.known.insert(id.into(), title);
        }
    }
    let db = registry(dir)?;
    let mut stmt = db.prepare("SELECT id FROM running").map_err(|_| STORAGE)?;
    for id in stmt
        .query_map([], |row| row.get::<_, String>(0))
        .map_err(|_| STORAGE)?
        .flatten()
    {
        if hosts.known.contains_key(&id) {
            hosts.restore.insert(id);
        }
    }
    Ok(hosts)
}

pub(super) fn changed(app: &AppHandle) {
    let _ = app.emit("village-hosts", ());
}

pub(super) fn restore(app: AppHandle) {
    let Ok(dir) = app.path().app_data_dir() else {
        return;
    };
    if std::fs::create_dir_all(&dir).is_err() {
        return;
    }
    let Ok(hosts) = scan(&dir) else { return };
    let restore = hosts.restore.clone();
    *app.state::<Network>().1.lock().unwrap() = hosts;
    tauri::async_runtime::spawn(async move {
        for id in restore {
            let net = app.state::<Network>();
            let _guard = net.2.lock().await;
            if net.1.lock().unwrap().restore.contains(&id) {
                let _ = start(&app, &dir, &id, None).await;
            }
        }
        changed(&app);
    });
}

pub(super) fn list(app: &AppHandle) -> Vec<Value> {
    let net = app.state::<Network>();
    let hosts = net.1.lock().unwrap();
    let active = net.0.lock().unwrap();
    hosts.known.iter().map(|(id,title)|{
        let live=hosts.live.get(id);
        let server=format!("{PREFIX}{id}");
        let here=active.as_ref().is_some_and(|a|a.server==server);
        json!({"server":server,"title":title,"running":live.is_some(),"online":live.is_some_and(|h|h.online),"active":here,"guests":live.map_or(0,|h|h.guests)})
    }).collect()
}

pub(super) fn running(app: &AppHandle, id: &str) -> Option<(Endpoint, Shared)> {
    app.state::<Network>()
        .1
        .lock()
        .unwrap()
        .live
        .get(id)
        .map(|h| (h.ep.clone(), h.hub.clone()))
}

// All changes to the host lifecycle run under Network.2; list() never waits for I/O.
pub(super) async fn start(
    app: &AppHandle,
    dir: &Path,
    id: &str,
    title: Option<String>,
) -> Result<(Endpoint, Shared)> {
    let net = app.state::<Network>();
    if !id.is_empty() {
        if let Some(pair) = running(app, id) {
            return Ok(pair);
        }
        if !net.1.lock().unwrap().known.contains_key(id) {
            return Err("Деревня не найдена".into());
        }
    }
    let mut builder = Endpoint::builder(presets::Minimal)
        .relay_mode(RelayMode::Default)
        .alpns(vec![ALPN.to_vec()]);
    if !id.is_empty() {
        builder = builder.secret_key(host_key(id)?);
    }
    let ep = builder
        .bind()
        .await
        .map_err(|_| "Не удалось запустить сервер")?;
    let key = ep.id().to_string();
    if id.is_empty() {
        crate::integration::credential(
            format!("host:{key}"),
            Some(json!(ep.secret_key().to_bytes()).to_string()),
        )
        .map_err(|_| "Не удалось сохранить ключ деревни")?;
    }
    let path = db_path(dir, &key);
    let db = if id.is_empty() {
        rusqlite::Connection::open(path)
    } else {
        rusqlite::Connection::open_with_flags(path, rusqlite::OpenFlags::SQLITE_OPEN_READ_WRITE)
    }
    .map_err(|_| "Не удалось открыть базу деревни")?;
    let hub = Hub::local(db)?;
    remember(dir, &key, true)?;
    let listener = tokio::spawn(listen(ep.clone(), hub.clone()));
    {
        let mut hosts = net.1.lock().unwrap();
        if let Some(title) = title {
            hosts.known.insert(key.clone(), title);
        }
        hosts.live.insert(
            key.clone(),
            Running {
                listener,
                ep: ep.clone(),
                hub: hub.clone(),
                guests: 0,
                online: false,
            },
        );
    }
    changed(app);
    let app = app.clone();
    let watch = hub.clone();
    tokio::spawn(async move {
        loop {
            tokio::time::sleep(Duration::from_secs(2)).await;
            let info = watch.lock().await.local_summary();
            let update = {
                let net = app.state::<Network>();
                let mut hosts = net.1.lock().unwrap();
                let Some(host) = hosts.live.get_mut(&key) else {
                    break;
                };
                if !std::sync::Arc::ptr_eq(&host.hub, &watch) {
                    break;
                }
                let online = host.ep.addr().relay_urls().next().is_some();
                let guests = info.as_ref().map_or(0, |v| v.1);
                let mut dirty = online != host.online || guests != host.guests;
                host.online = online;
                host.guests = guests;
                if let Some((title, _)) = info {
                    if hosts.known.get(&key) != Some(&title) {
                        hosts.known.insert(key.clone(), title);
                        dirty = true
                    }
                }
                dirty
            };
            if update {
                changed(&app);
            }
        }
    });
    Ok((ep, hub))
}

pub(super) async fn stop(app: &AppHandle, dir: &Path, server: &str) -> Result<()> {
    let id = host_id(server)?;
    let net = app.state::<Network>();
    remember(dir, id, false)?;
    let stopped = {
        let mut hosts = net.1.lock().unwrap();
        hosts.restore.remove(id);
        hosts.live.remove(id)
    };
    let active = {
        let mut active = net.0.lock().unwrap();
        if active.as_ref().is_some_and(|a| a.server == server) {
            active.take()
        } else {
            None
        }
    };
    if let Some(a) = active {
        let _ = app.emit_to("main", "village-stopping", server);
        let _ = a.cancel.send(());
    }
    if let Some(host) = stopped {
        host.shutdown().await;
    }
    changed(app);
    Ok(())
}

pub(super) fn edited(app: &AppHandle, id: &str, title: Option<String>) {
    let net = app.state::<Network>();
    let mut hosts = net.1.lock().unwrap();
    if let Some(title) = title {
        hosts.known.insert(id.into(), title.trim().into());
    } else {
        hosts.restore.remove(id);
        hosts.known.remove(id);
    }
    drop(hosts);
    changed(app);
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn only_running_local_ids_survive_restart() {
        let dir = std::env::temp_dir().join(format!("village-{}", uuid::Uuid::new_v4()));
        std::fs::create_dir(&dir).unwrap();
        let mut ids = Vec::new();
        for seed in 1..=3 {
            let id = SecretKey::from_bytes(&[seed; 32]).public().to_string();
            let db = rusqlite::Connection::open(db_path(&dir, &id)).unwrap();
            db.execute_batch("CREATE TABLE office(data TEXT); INSERT INTO office VALUES ('{ \"name\": \"Test\" }')").unwrap();
            remember(&dir, &id, true).unwrap();
            ids.push(id);
        }
        remember(&dir, &ids[2], false).unwrap();
        remember(&dir, "../missing", true).unwrap();
        let restored = scan(&dir).unwrap();
        assert_eq!(restored.known.len(), 3);
        assert_eq!(
            restored.restore,
            BTreeSet::from([ids[0].clone(), ids[1].clone()])
        );
        assert!(restored.live.is_empty());
        for id in ids {
            std::fs::remove_file(db_path(&dir, &id)).unwrap();
        }
        std::fs::remove_file(dir.join("running-villages.sqlite")).unwrap();
        std::fs::remove_dir(dir).unwrap();
    }

    #[tokio::test]
    async fn guests_keep_talking_after_owner_leaves_until_explicit_shutdown() {
        timeout(Duration::from_secs(18), async {
            let hub = Hub::local(rusqlite::Connection::open_in_memory().unwrap()).unwrap();
            let (owner, req) = mpsc::channel(16);
            let (tx, mut out) = mpsc::channel(32);
            let foreground = tokio::spawn(serve(
                hub.clone(),
                json!({"op":"create","name":"Owner","title":"Test"}),
                req,
                tx,
                true,
            ));
            let welcome = out.recv().await.unwrap();
            owner.send(json!({"op":"invite"})).await.unwrap();
            let code = loop {
                let v = out.recv().await.unwrap();
                if v["code"].is_string() {
                    break v["code"].clone();
                }
            };
            let endpoint = || Endpoint::builder(presets::Minimal).relay_mode(RelayMode::Disabled);
            let ep = endpoint().alpns(vec![ALPN.to_vec()]).bind().await.unwrap();
            let addr = ep.addr();
            let host = Running {
                listener: tokio::spawn(listen(ep.clone(), hub.clone())),
                ep,
                hub: hub.clone(),
                guests: 0,
                online: false,
            };
            let client = endpoint().bind().await.unwrap();
            let conn = client.connect(addr.clone(), ALPN).await.unwrap();
            let (mut send, mut recv) = conn.open_bi().await.unwrap();
            write(
                &mut send,
                &json!({"op":"join","office":welcome["office"],"code":code,"name":"Guest"}),
            )
            .await
            .unwrap();
            let guest = read(&mut recv, 65536).await.unwrap();
            assert_eq!(guest["type"], "welcome");
            drop(owner);
            drop(out);
            foreground.await.unwrap();
            loop {
                let v = read(&mut recv, 65536).await.unwrap();
                if v["peers"].as_array().is_some_and(|peers| peers.len() == 1) {
                    assert_eq!(v["peers"][0]["name"], "Guest");
                    break;
                }
            }
            assert_eq!(hub.lock().await.local_summary(), Some(("Test".into(), 1)));
            hub.lock().await.rename_local(
                welcome["office"].as_str().unwrap(), welcome["token"].as_str().unwrap(), "Maple",
            ).await.unwrap();
            loop {
                let frame = read(&mut recv, 65536).await.unwrap();
                if frame["type"] == "snapshot" {
                    assert_eq!(frame["title"], "Maple");
                    assert_eq!(frame["peers"][0]["id"], guest["id"]);
                    break;
                }
            }
            assert_eq!(hub.lock().await.local_summary(), Some(("Maple".into(), 1)));
            write(&mut send, &json!({"op":"studioGet"})).await.unwrap();
            loop {
                if read(&mut recv, 65536).await.unwrap()["type"] == "studio" {
                    break;
                }
            }
            let probe = endpoint().bind().await.unwrap();
            let second = probe.connect(addr.clone(), ALPN).await.unwrap();
            let (mut ask, mut answer) = second.open_bi().await.unwrap();
            write(
                &mut ask,
                &json!({"op":"roster","office":welcome["office"],"token":welcome["token"]}),
            )
            .await
            .unwrap();
            assert_eq!(
                read(&mut answer, 65536).await.unwrap()["rooms"],
                json!([["Guest"]])
            );
            host.shutdown().await;
            conn.closed().await;
            assert!(read(&mut recv, 65536).await.is_none());
            assert!(!matches!(
                timeout(Duration::from_millis(700), client.connect(addr, ALPN)).await,
                Ok(Ok(_))
            ));
        })
        .await
        .unwrap()
    }
}
