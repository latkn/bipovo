//! Concurrent local village servers and one foreground profile. No HTTP listener or public DNS entry.
use efir_server::{serve, Hub, Shared};
use iroh::{
    endpoint::{presets, RecvStream, SendStream},
    Endpoint, EndpointAddr, EndpointId, RelayMode, SecretKey,
};
use serde_json::{json, Value};
use std::{collections::VecDeque, path::PathBuf, sync::Mutex, time::Duration};
use tauri::{ipc::Channel, AppHandle, Manager};
use tokio::{sync::mpsc, task::JoinSet, time::timeout};
const ALPN: &[u8] = b"efir/office/1";
const CONNECT: Duration = Duration::from_secs(22);
type Tx = mpsc::Sender<Value>;
type Rx = mpsc::Receiver<Value>;
type Result<T> = std::result::Result<T, String>;
mod hosts;
struct Active {
    server: String,
    session: String,
    tx: Tx,
    cancel: tokio::sync::oneshot::Sender<()>,
}
#[derive(Default)]
pub struct Network(
    Mutex<Option<Active>>,
    Mutex<hosts::Hosts>,
    tokio::sync::Mutex<()>,
);

pub fn restore_hosts(app: AppHandle) {
    hosts::restore(app)
}

#[tauri::command]
pub fn village_hosts(app: AppHandle) -> Vec<Value> {
    hosts::list(&app)
}

#[tauri::command]
pub async fn village_host(app: AppHandle, server: String, running: bool) -> Result<()> {
    let dir = app.path().app_data_dir().map_err(|e| e.to_string())?;
    let id = hosts::host_id(&server)?;
    let net = app.state::<Network>();
    let _guard = net.2.lock().await;
    if running {
        hosts::start(&app, &dir, id, None).await?;
    } else {
        hosts::stop(&app, &dir, &server).await?;
    }
    Ok(())
}

async fn read(rx: &mut RecvStream, max: usize) -> Option<Value> {
    let mut header = [0; 4];
    rx.read_exact(&mut header).await.ok()?;
    let size = u32::from_be_bytes(header) as usize;
    if size == 0 || size > max {
        return None;
    }
    let mut bytes = vec![0; size];
    rx.read_exact(&mut bytes).await.ok()?;
    serde_json::from_slice(&bytes).ok()
}
async fn write(tx: &mut SendStream, value: &Value) -> Option<()> {
    let bytes = serde_json::to_vec(value).ok()?;
    tx.write_all(&(bytes.len() as u32).to_be_bytes())
        .await
        .ok()?;
    tx.write_all(&bytes).await.ok()
}

// Requests use "op", replies use "type". A control reply can also carry
// the original request's "op", so its own type takes precedence.
fn wire_kind(frame: &Value) -> Option<&str> {
    frame.get("type").or_else(|| frame.get("op"))?.as_str()
}

async fn next_wire_packet(rx: &mut Rx, pending: &mut VecDeque<Value>) -> Option<Value> {
    if pending.is_empty() {
        pending.push_back(rx.recv().await?);
    }
    // Only overtake unsent music. Stop at the first control frame and
    // never wait for more audio or buffer more than one channel's worth.
    while pending.len() < rx.max_capacity()
        && pending.back().and_then(wire_kind) == Some("music")
    {
        let Ok(next) = rx.try_recv() else { break };
        if wire_kind(&next) == Some("rtp") {
            return Some(next);
        }
        pending.push_back(next);
    }
    pending.pop_front()
}

// Read and write loops own their streams. Cancelling individual length reads could lose a frame.
async fn pump(
    mut wire_tx: SendStream,
    mut wire_rx: RecvStream,
    mut outbound: Rx,
    inbound: Tx,
    max: usize,
) {
    let reading = async {
        while let Some(v) = read(&mut wire_rx, max).await {
            // Ordered transport can apply backpressure on a late audio burst.
            // Music yields first. Keep processing control messages on busy links.
            if (v["op"] == "music" || v["type"] == "music") && inbound.capacity() <= 16.min(inbound.max_capacity() / 3) {
                continue;
            }
            if (v["op"] == "rtp" || v["type"] == "rtp") && inbound.capacity() <= 4 {
                if let Ok(result) = timeout(Duration::from_millis(180), inbound.send(v)).await {
                    if result.is_err() { break; }
                }
                continue;
            }
            if inbound.try_send(v).is_err() {
                break;
            }
        }
    };
    let writing = async {
        let mut pending = VecDeque::new();
        while let Some(v) = next_wire_packet(&mut outbound, &mut pending).await {
            if !matches!(
                timeout(Duration::from_secs(8), write(&mut wire_tx, &v)).await,
                Ok(Some(()))
            ) {
                break;
            }
        }
        let _ = wire_tx.finish();
        let _ = timeout(Duration::from_secs(2), wire_tx.stopped()).await;
    };
    tokio::select! {_=reading=>(),_=writing=>()}
}
async fn listen(ep: Endpoint, h: Shared) {
    let mut guests = JoinSet::new();
    loop {
        tokio::select! {
         Some(_)=guests.join_next(),if !guests.is_empty()=>{},
         item=ep.accept()=>{
          let Some(incoming)=item else{break};
          if guests.len()>=64{incoming.refuse();continue}
          let hub=h.clone();
          guests.spawn(async move{
           let open=async{
            let conn=incoming.await.ok()?;
            let (tx,mut rx)=conn.accept_bi().await.ok()?;
            let auth=read(&mut rx,4096).await?;
            Some((conn,tx,rx,auth))
           };
           let Ok(Some((_conn,tx,rx,auth)))=timeout(Duration::from_secs(12),open).await else{return};
           let (to_hub,requests)=mpsc::channel(64);
           let (reply,from_hub)=mpsc::channel(96);
           // serve removes presence after either end drops, including on transport errors.
           tokio::spawn(serve(hub,auth,requests,reply,false));
           pump(tx,rx,from_hub,to_hub,1024*1024).await;
          });
         }
        }
    }
}
fn target(id: EndpointId) -> EndpointAddr {
    iroh::defaults::prod::default_relay_map()
        .urls::<Vec<_>>()
        .into_iter()
        .fold(EndpointAddr::new(id), |addr, url| addr.with_relay_url(url))
}
async fn dial(
    ep: &Endpoint,
    addr: EndpointAddr,
    auth: Value,
    requests: Rx,
    reply: Tx,
) -> Result<()> {
    let open = async {
        let conn = ep.connect(addr, ALPN).await.ok()?;
        let (mut tx, rx) = conn.open_bi().await.ok()?;
        write(&mut tx, &auth).await?;
        Some((conn, tx, rx))
    };
    let Ok(Some((_conn, tx, rx))) = timeout(CONNECT, open).await else {
        return Err(
            crate::language::tr("Хозяин офиса недоступен. Проверьте, что у него открыт офис и есть интернет.", "The office host is unavailable. Check that their office is open and connected to the internet.").into(),
        );
    };
    pump(tx, rx, requests, reply, 1024 * 1024).await;
    Ok(())
}
fn host_key(id: &str) -> Result<SecretKey> {
    let saved = crate::integration::credential(format!("host:{id}"), None)
        .map_err(|_| crate::language::tr("Ключ офиса недоступен в системном хранилище", "The office key is unavailable in system storage"))?;
    let bytes: [u8; 32] = serde_json::from_str(&saved).map_err(|_| crate::language::tr("Повреждён ключ офиса", "The office key is corrupted"))?;
    let key = SecretKey::from_bytes(&bytes);
    if key.public().to_string() != id {
        return Err(crate::language::tr("Неверный ключ офиса", "Invalid office key").into());
    }
    Ok(key)
}
async fn run(
    app: &AppHandle,
    session: &str,
    dir: PathBuf,
    server: String,
    auth: Value,
    requests: Rx,
    reply: Tx,
) -> Result<()> {
    let builder = Endpoint::builder(presets::Minimal).relay_mode(RelayMode::Default);
    if let Some(id) = server.strip_prefix("efir://") {
        let id = id
            .parse::<EndpointId>()
            .map_err(|_| crate::language::tr("Неверное приглашение", "Invalid invitation"))?;
        let ep = builder
            .bind()
            .await
            .map_err(|_| crate::language::tr("Не удалось подключить сеть", "Could not connect to the network"))?;
        return dial(&ep, target(id), auth, requests, reply).await;
    }
    let existing = server
        .strip_prefix("efir-host://")
        .ok_or(crate::language::tr("Неизвестный тип офиса", "Unknown office type"))?;
    if existing.is_empty() != (auth["op"] == "create") {
        return Err(crate::language::tr("Проверьте профиль владельца", "Check the host profile").into());
    }
    let net = app.state::<Network>();
    let guard = net.2.lock().await;
    if !net
        .0
        .lock()
        .unwrap()
        .as_ref()
        .is_some_and(|a| a.session == session)
    {
        return Ok(());
    }
    let title = if existing.is_empty() {
        if auth["name"].as_str().unwrap_or("").trim().is_empty()
            || auth["title"].as_str().unwrap_or("").trim().is_empty()
        {
            return Err(crate::language::tr("Заполни имя и название", "Enter a name and a title").into());
        }
        Some(auth["title"].as_str().unwrap().trim().into())
    } else {
        hosts::host_id(&server)?;
        None
    };
    let (ep, hub) = hosts::start(app, &dir, existing, title).await?;
    let server = format!("efir-host://{}", ep.id());
    {
        let mut active = net.0.lock().unwrap();
        let Some(a) = active.as_mut().filter(|a| a.session == session) else {
            return Ok(());
        };
        a.server = server.clone();
    }
    drop(guard);
    hosts::changed(app);
    reply
        .send(json!({"type":"host","server":server}))
        .await
        .map_err(|_| crate::language::tr("Окно закрыто", "The window was closed"))?;
    // Dropping the foreground future must not interrupt serve's presence cleanup.
    let owner = tokio::spawn(serve(hub, auth, requests, reply.clone(), true));
    let health = async {
        let mut previous = None;
        loop {
            let online = ep.addr().relay_urls().next().is_some();
            if previous != Some(online) {
                if reply
                    .send(json!({"type":"network","online":online}))
                    .await
                    .is_err()
                {
                    break;
                }
                previous = Some(online)
            }
            tokio::time::sleep(Duration::from_secs(3)).await;
        }
    };
    tokio::select! {_=health=>(),_=owner=>()}
    Ok(())
}
#[tauri::command]
pub async fn office_connect(
    app: AppHandle,
    session: String,
    server: String,
    auth: Value,
    events: Channel<Value>,
) -> Result<()> {
    let dir = app.path().app_data_dir().map_err(|e| e.to_string())?;
    let (tx, requests) = mpsc::channel(64);
    let (reply, mut responses) = mpsc::channel(64);
    let (cancel, stop) = tokio::sync::oneshot::channel();
    let active = Active {
        server: server.clone(),
        session: session.clone(),
        tx,
        cancel,
    };
    if let Some(old) = app.state::<Network>().0.lock().unwrap().replace(active) {
        let _ = old.cancel.send(());
    }
    tauri::async_runtime::spawn(async move {
        let run = run(&app, &session, dir, server, auth, requests, reply);
        let forward = async {
            while let Some(v) = responses.recv().await {
                if events.send(v).is_err() {
                    break;
                }
            }
        };
        tokio::select! {
         _=stop=>{},
         result=run=>{if let Err(msg)=result{let _=events.send(json!({"type":"failure","msg":msg}));}},
         _=forward=>{}
        }
        while let Ok(v) = responses.try_recv() {
            let _ = events.send(v);
        }
        let _ = events.send(json!({"type":"closed"}));
        let net = app.state::<Network>();
        let mut active = net.0.lock().unwrap();
        if active.as_ref().is_some_and(|x| x.session == session) {
            *active = None
        }
        drop(active);
        hosts::changed(&app);
    });
    Ok(())
}
#[tauri::command]
pub fn office_send(app: AppHandle, session: String, value: Option<Value>) -> Result<()> {
    let net = app.state::<Network>();
    let mut active = net.0.lock().unwrap();
    if let Some(a) = active.as_ref().filter(|a| a.session == session) {
        if let Some(v) = value {
            if (v["op"] == "rtp" && a.tx.capacity() <= 4)
                || (v["op"] == "music" && a.tx.capacity() <= 16) {
                return Ok(());
            }
            a.tx.try_send(v).map_err(|_| crate::language::tr("Канал занят", "The channel is busy"))?
        } else if let Some(a) = active.take() {
            let _ = a.cancel.send(());
        }
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[tokio::test]
    async fn voice_overtakes_only_consecutive_music_in_both_directions() {
        for field in ["op", "type"] {
            let (tx, mut rx) = mpsc::channel(16);
            let mut pending = VecDeque::new();
            let kinds = [
                "music", "rtp", "music", "rtp", "dj", "music", "move", "rtp",
                "music", "photoPart", "music", "rtp",
            ];
            for (id, kind) in kinds.iter().enumerate() {
                tx.try_send(json!({(field):kind, "id":id})).unwrap();
            }
            drop(tx);
            let mut order = Vec::new();
            while let Some(frame) = next_wire_packet(&mut rx, &mut pending).await {
                order.push(frame["id"].as_u64().unwrap());
            }
            assert_eq!(order, [1, 3, 0, 2, 4, 5, 6, 7, 8, 9, 11, 10]);
        }
    }

    #[tokio::test]
    async fn recheck_voice_between_writes_without_waiting_for_more_packets() {
        let (tx, mut rx) = mpsc::channel(8);
        let mut pending = VecDeque::new();
        let music = json!({"op":"music"});
        let voice = json!({"op":"rtp"});
        tx.try_send(music.clone()).unwrap();
        tx.try_send(voice.clone()).unwrap();
        assert_eq!(next_wire_packet(&mut rx, &mut pending).await, Some(voice.clone()));
        tx.try_send(voice.clone()).unwrap();
        assert_eq!(next_wire_packet(&mut rx, &mut pending).await, Some(voice));
        assert_eq!(next_wire_packet(&mut rx, &mut pending).await, Some(music));
        assert!(pending.is_empty());
    }

    #[tokio::test]
    #[ignore = "requires a temporary test invitation from the desktop"]
    async fn desktop_guest() {
        let invitation = std::env::var("EFIR_TEST_INVITATION").unwrap();
        let (key, path) = invitation
            .strip_prefix("efir://")
            .unwrap()
            .split_once("/#")
            .unwrap();
        let (office, code) = path.split_once('/').unwrap();
        let (input, requests) = mpsc::channel(16);
        let (tx, mut rx) = mpsc::channel(16);
        let auth = json!({"op":"join","office":office,"code":code,"name":"Test guest"});
        let addr = target(key.parse().unwrap());
        let client = Endpoint::builder(presets::Minimal)
            .relay_mode(RelayMode::Default)
            .bind()
            .await
            .unwrap();
        let task = tokio::spawn(async move { dial(&client, addr, auth, requests, tx).await });
        let first = timeout(Duration::from_secs(26), rx.recv())
            .await
            .unwrap()
            .expect("guest response");
        if std::env::var_os("EFIR_TEST_REVOKED").is_some() {
            assert_eq!(first["type"], "denied");
            return;
        }
        assert_eq!(first["type"], "welcome");
        assert_eq!(
            rx.recv().await.unwrap()["peers"].as_array().unwrap().len(),
            2
        );
        input
            .send(json!({"op":"add","title":"Studio"}))
            .await
            .unwrap();
        timeout(Duration::from_secs(5), async {
            while let Some(v) = rx.recv().await {
                if v["rooms"].as_object().is_some_and(|x| x.len() == 2) {
                    return;
                }
            }
            panic!("missing room")
        })
        .await
        .unwrap();
        task.abort()
    }
    async fn scenario(relay: bool) {
        let db = rusqlite::Connection::open_in_memory().unwrap();
        let h = Hub::local(db).unwrap();
        let (owner, req) = mpsc::channel(8);
        let (tx, mut out) = mpsc::channel(32);
        tokio::spawn(serve(
            h.clone(),
            json!({"op":"create","name":"Owner","title":"Test"}),
            req,
            tx,
            true,
        ));
        let office = out.recv().await.unwrap()["office"].clone();
        out.recv().await.unwrap();
        owner.send(json!({"op":"invite"})).await.unwrap();
        let code = tokio::time::timeout(std::time::Duration::from_secs(10), async {
            loop {
                let frame = out.recv().await.unwrap();
                if frame["type"] == "invite" { break frame["code"].clone(); }
                // The independent cat timer can fire while waiting for the invite.
                if frame["type"] == "catVisit" { continue; }
                assert_eq!(frame["type"], "snapshot");
            }
        }).await.unwrap();
        assert!(code.is_string());
        let endpoint = || {
            Endpoint::builder(presets::Minimal).relay_mode(if relay {
                RelayMode::Default
            } else {
                RelayMode::Disabled
            })
        };
        let host = endpoint().alpns(vec![ALPN.to_vec()]).bind().await.unwrap();
        let client = endpoint().bind().await.unwrap();
        let addr = if relay {
            timeout(CONNECT, host.online())
                .await
                .expect("relay offline");
            target(host.id())
        } else {
            host.addr()
        };
        tokio::spawn(listen(host, h));
        let probe_addr = addr.clone();
        let (guest, requests) = mpsc::channel(8);
        let (reply, mut rx) = mpsc::channel(16);
        let task = tokio::spawn(async move {
            dial(
                &client,
                addr,
                json!({"op":"join","office":office,"code":code,"name":"Guest"}),
                requests,
                reply,
            )
            .await
        });
        let first = timeout(Duration::from_secs(26), rx.recv())
            .await
            .unwrap()
            .expect("guest connection");
        assert_eq!(first["type"], "welcome");
        // A map lookup uses a fresh connection, without claiming the guest's seat.
        timeout(CONNECT, async {
            let probe = endpoint().bind().await.unwrap();
            let conn = probe.connect(probe_addr, ALPN).await.unwrap();
            let (mut tx, mut rx) = conn.open_bi().await.unwrap();
            let request = json!({"op":"roster","office":first["office"],"token":first["token"]});
            write(&mut tx, &request).await.unwrap();
            let frame = read(&mut rx, 65536).await.unwrap();
            assert_eq!(frame["type"], "roster");
            let names: Vec<_> = frame["rooms"]
                .as_array()
                .unwrap()
                .iter()
                .flat_map(|group| group.as_array().unwrap())
                .collect();
            assert_eq!(names.len(), 1);
            assert_eq!(names[0], "Owner");
        })
        .await
        .unwrap();
        assert_eq!(
            rx.recv().await.unwrap()["peers"].as_array().unwrap().len(),
            2
        );
        guest
            .send(json!({"op":"state","mood":"OK","availability":"available","quiet":false}))
            .await
            .unwrap();
        timeout(Duration::from_secs(5), async {
            loop {
                let v = out.recv().await.unwrap();
                if v["type"] == "catVisit" {
                    continue;
                }
                if v["peers"]
                    .as_array()
                    .unwrap()
                    .iter()
                    .any(|p| p["mood"] == "OK")
                {
                    break;
                }
            }
        })
        .await
        .unwrap();
        guest.send(json!({"op":"studioGet"})).await.unwrap();
        timeout(Duration::from_secs(5),async {
            let mut room=String::new();
            while let Some(v)=rx.recv().await {
                if let Some(r)=v["rooms"].as_object(){room=r.keys().next().unwrap().clone();}
                if v["type"]=="studio"{break}
            }
            assert!(!room.is_empty());
            guest.send(json!({"op":"studioSave","rev":0,"data":{"library":[],"byRoom":{(room.clone()):{"left":0,"right":6,"sky":1,"objects":[{"id":2,"x":35,"y":9}]}}}})).await.unwrap();
            let saved=out.recv().await.unwrap();
            assert_eq!(saved["data"]["byRoom"][&room]["objects"][0]["y"],9);
            guest.send(json!({"op":"dj","room":room,"source":"test"})).await.unwrap();
            guest.send(json!({"op":"music","room":room,"data":"AQID"})).await.unwrap();
            while let Some(v)=out.recv().await {
                if v["type"]=="music" {
                    assert_eq!(v["data"],"AQID");
                    // Hand off to the host, then verify delivery at normal Opus cadence.
                    owner.send(json!({"op":"dj","room":room,"source":"host-test"})).await.unwrap();
                    let payload="AQID".repeat(90);
                    for _ in 0..50 {
                        owner.send(json!({"op":"music","room":room,"data":payload})).await.unwrap();
                        let mut msg=rx.recv().await.unwrap();
                        while msg["type"]!="music" { msg=rx.recv().await.unwrap(); }
                        assert_eq!(msg["room"],room);
                        assert_eq!(msg["data"],payload);
                        tokio::time::sleep(Duration::from_millis(20)).await;
                    }
                    return
                }
            }
            panic!("missing audio packet")
        }).await.unwrap();
        drop(guest);
        task.abort();
    }
    #[tokio::test]
    async fn direct() {
        scenario(false).await
    }
    #[tokio::test]
    #[ignore = "uses the public iroh relay network with ephemeral test keys"]
    async fn via_relay() {
        scenario(true).await
    }
}

fn profile_token(background: bool, server: &str, office: &str, member: &str) -> Result<String> {
    if ![office, member]
        .iter()
        .all(|s| s.len() == 32 && s.bytes().all(|b| b.is_ascii_hexdigit()))
    {
        return Err(crate::language::tr("Неверный профиль", "Invalid profile").into());
    }
    let account = format!("{server}|{office}|{member}");
    if background { return crate::integration::roster_credential(account); }
    crate::integration::credential(account, None)
        .map_err(|_| crate::language::tr("Профиль недоступен", "Profile unavailable").into())
}

#[tauri::command]
pub async fn village_roster(
    app: AppHandle,
    server: String,
    office: String,
    member: String,
) -> Result<Value> {
    if server.starts_with(hosts::PREFIX) {
        let host = hosts::host_id(&server)?;
        let token = profile_token(true, &server, &office, &member)?;
        let (_, hub) = hosts::running(&app, host).ok_or(crate::language::tr("Сервер остановлен", "The server has stopped"))?;
        let (tx, mut rx) = mpsc::channel(1);
        let (_, requests) = mpsc::channel(1);
        serve(
            hub,
            json!({"op":"roster","office":office,"token":token}),
            requests,
            tx,
            false,
        )
        .await;
        return rx
            .recv()
            .await
            .filter(|v| v["type"] == "roster")
            .ok_or(crate::language::tr("Нет доступа", "Access denied").into());
    }
    let id = server
        .strip_prefix("efir://")
        .and_then(|s| s.parse::<EndpointId>().ok())
        .ok_or(crate::language::tr("Неверный адрес", "Invalid address"))?;
    let token = profile_token(true, &server, &office, &member)?;
    let probe = async {
        let ep = Endpoint::builder(presets::Minimal)
            .relay_mode(RelayMode::Default)
            .bind()
            .await
            .ok()?;
        let conn = ep.connect(target(id), ALPN).await.ok()?;
        let (mut tx, mut rx) = conn.open_bi().await.ok()?;
        write(
            &mut tx,
            &json!({"op":"roster","office":office,"token":token}),
        )
        .await?;
        let data = read(&mut rx, 65536).await?;
        (data["type"] == "roster").then_some(data)
    };
    timeout(Duration::from_secs(10), probe)
        .await
        .ok()
        .flatten()
        .ok_or(crate::language::tr("Нет связи", "No connection").into())
}

#[tauri::command]
pub async fn village_edit(
    app: AppHandle,
    server: String,
    office: String,
    member: String,
    action: String,
    title: String,
) -> Result<()> {
    let host = server
        .strip_prefix("efir-host://")
        .ok_or(crate::language::tr("Только локальная деревня", "Only local villages are supported"))?;
    if host.len() != 64 || !host.bytes().all(|b| b.is_ascii_hexdigit()) {
        return Err(crate::language::tr("Неверный адрес", "Invalid address").into());
    }
    let name = match action.as_str() {
        "rename" => Some(title),
        "delete" => None,
        _ => return Err(crate::language::tr("Неизвестная операция", "Unknown operation").into()),
    };
    let token = profile_token(false, &server, &office, &member)?;
    let dir = app.path().app_data_dir().map_err(|e| e.to_string())?;
    let network = app.state::<Network>();
    let _guard = network.2.lock().await;
    if let Some((_, hub)) = hosts::running(&app, host) {
        let title = name.as_deref().ok_or(crate::language::tr(
            "Перед удалением останови сервер", "Stop the server before deleting this village",
        ))?;
        hub.lock().await.rename_local(&office, &token, title).await?;
        hosts::edited(&app, host, name);
        return Ok(());
    }
    let mut db = rusqlite::Connection::open_with_flags(
        dir.join(format!("office-{host}.sqlite")),
        rusqlite::OpenFlags::SQLITE_OPEN_READ_WRITE,
    )
    .map_err(|_| crate::language::tr("Деревня недоступна", "Village unavailable"))?;
    efir_server::edit_local(&mut db, &office, &token, name.clone())?;
    hosts::edited(&app, host, name);
    if action == "delete" {
        let _ = crate::integration::credential(format!("host:{host}"), Some(String::new()));
    }
    Ok(())
}
