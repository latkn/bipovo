use std::{
    fs,
    io::{Read, Write},
    path::{Path, PathBuf},
    time::Duration,
};
use tauri::{AppHandle, Emitter, Manager};
use tauri_plugin_updater::{Update, UpdaterExt};
const LIMIT: u64 = 256 * 1024 * 1024;
const HEADER: usize = 64 * 1024;

fn cache(app: &AppHandle) -> Option<PathBuf> {
    if cfg!(debug_assertions) {
        return None;
    }
    let exe = std::env::current_exe().ok()?;
    let dir = exe.parent()?;
    // A portable ZIP must never silently turn into a Windows installation.
    let installed = if cfg!(windows) {
        dir.join("uninstall.exe").is_file()
    } else {
        cfg!(target_os = "macos")
            && dir.ends_with("Contents/MacOS")
            && !exe.starts_with("/Volumes")
            && !exe
                .components()
                .any(|c| c.as_os_str() == "AppTranslocation")
    };
    if !installed {
        return None;
    }
    Some(
        app.path()
            .app_cache_dir()
            .ok()?
            .join("updates")
            .join(std::env::consts::ARCH),
    )
}

fn save(dir: &Path, manifest: &serde_json::Value, bytes: &[u8]) -> std::io::Result<()> {
    let json = serde_json::to_vec(manifest)?;
    if json.len() > HEADER || bytes.is_empty() || bytes.len() as u64 > LIMIT {
        return Err(std::io::ErrorKind::InvalidData.into());
    }
    fs::create_dir_all(dir)?;
    let tmp = dir.join("download.part");
    // Discard a partial write from a previous process. Only ready is ever installed.
    if tmp.exists() {
        fs::remove_file(&tmp)?;
    }
    let result = (|| {
        let mut file = fs::File::create_new(&tmp)?;
        file.write_all(&(json.len() as u32).to_le_bytes())?;
        file.write_all(&json)?;
        file.write_all(bytes)?;
        file.sync_all()?;
        drop(file);
        fs::rename(&tmp, dir.join("ready"))
    })();
    if result.is_err() {
        let _ = fs::remove_file(tmp);
    }
    result
}

fn read_package(path: &Path) -> Option<(serde_json::Value, Vec<u8>)> {
    let mut file = fs::File::open(path).ok()?;
    let mut n = [0; 4];
    file.read_exact(&mut n).ok()?;
    let size = u32::from_le_bytes(n) as usize;
    if size > HEADER {
        return None;
    }
    let mut json = vec![0; size];
    file.read_exact(&mut json).ok()?;
    let manifest = serde_json::from_slice(&json).ok()?;
    let mut bytes = Vec::new();
    file.take(LIMIT + 1).read_to_end(&mut bytes).ok()?;
    if bytes.is_empty() || bytes.len() as u64 > LIMIT {
        return None;
    }
    Some((manifest, bytes))
}

fn trusted(item: &Update) -> bool {
    official(&item.download_url, &item.version)
}

fn official(url: &tauri::Url, version: &str) -> bool {
    url.scheme() == "https"
        && url.host_str() == Some("github.com")
        && url
            .path()
            .starts_with(&format!("/latkn/bipovo/releases/download/v{}/", version))
}

// Rebuild using the installed client's public key, version and platform, even offline.
fn restore(app: &AppHandle, dir: &Path) -> Option<(Update, Vec<u8>)> {
    let (manifest, bytes) = read_package(&dir.join("ready"))?;
    let item = app.updater().ok()?.restore_update(manifest).ok()??;
    if !trusted(&item) {
        return None;
    }
    item.verify(&bytes).ok()?;
    Some((item, bytes))
}

pub fn install_pending(app: &AppHandle) {
    let Some(dir) = cache(app) else { return };
    let path = dir.join("ready");
    if !path.is_file() {
        return;
    }
    let pending = restore(app, &dir);
    // Consume before launching NSIS (it exits this process). Never loop on a failed install.
    if fs::remove_file(path).is_err() {
        return;
    }
    let Some((item, bytes)) = pending else {
        return;
    };
    if !mark_attempt(&dir, &item.version) {
        return;
    }
    if item.install(bytes).is_ok() {
        #[cfg(not(windows))]
        app.restart();
    }
}

fn mark_attempt(dir: &Path, version: &str) -> bool {
    let path = dir.join("attempted");
    if fs::read_to_string(&path).ok().as_deref() == Some(version) {
        return false;
    }
    fs::write(path, version).is_ok()
}

async fn stage(app: &AppHandle, dir: &Path, item: &Update) -> Result<(), ()> {
    if fs::read_to_string(dir.join("attempted")).ok().as_ref() == Some(&item.version) {
        return Err(());
    }
    if restore(app, dir).is_some_and(|(cached, _)| {
        cached.version == item.version && cached.signature == item.signature
    }) {
        return Ok(());
    }
    let bytes = item.download(|_, _| {}, || {}).await.map_err(|_| ())?;
    save(dir, &item.raw_json, &bytes).map_err(|_| ())
}

async fn available(app: &AppHandle) -> Result<Option<Update>, String> {
    let updater = app
        .updater_builder()
        .timeout(Duration::from_secs(90))
        .build()
        .map_err(|_| "config")?;
    let update = updater.check().await.map_err(|_| "check")?;
    if let Some(item) = &update {
        if !trusted(item) {
            return Err("source".into());
        }
    }
    Ok(update)
}

pub fn background(app: AppHandle) {
    tauri::async_runtime::spawn(async move {
        tokio::time::sleep(Duration::from_secs(20)).await;
        loop {
            if let Ok(Some(update)) = available(&app).await {
                let staged = match cache(&app) {
                    Some(dir) => stage(&app, &dir, &update).await.is_ok(),
                    None => false,
                };
                if !staged {
                    let _ = app.emit_to("main", "bipovo-update", update.version);
                }
            }
            tokio::time::sleep(Duration::from_secs(6 * 3600)).await;
        }
    });
}

#[tauri::command]
pub async fn check_update(app: AppHandle) -> Result<serde_json::Value, String> {
    let version = available(&app).await?.map(|u| u.version);
    if crate::parallel_profile() {
        return Ok(serde_json::json!({ "preview": true, "version": version }));
    }
    Ok(serde_json::json!(version))
}

#[tauri::command]
pub async fn install_update(
    app: AppHandle,
    window: tauri::Window,
    version: String,
) -> Result<(), String> {
    if crate::parallel_profile() || window.label() != "main" {
        return Err("window".into());
    }
    let item = available(&app)
        .await?
        .filter(|u| u.version == version)
        .ok_or("changed")?;
    item.download_and_install(|_, _| {}, || {})
        .await
        .map_err(|_| "install")?;
    #[cfg(not(windows))]
    app.restart();
    #[cfg(windows)]
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn only_official_release_for_this_version() {
        let good = "https://github.com/latkn/bipovo/releases/download/v1.0.2/Bipovo.exe";
        assert!(official(&good.parse().unwrap(), "1.0.2"));
        assert!(!official(&good.parse().unwrap(), "1.0.1"));
        for url in [
            good.replace("https:", "http:"),
            good.replace("github.com", "github.com.example.org"),
            good.replace("latkn", "other"),
        ] {
            assert!(!official(&url.parse().unwrap(), "1.0.2"));
        }
    }

    #[test]
    fn staged_download_survives_partial_replacement_and_consumes_once() {
        let dir = std::env::temp_dir().join(uuid::Uuid::new_v4().to_string());
        let meta = serde_json::json!({"version":"1.0.2"});
        let path = dir.join("ready");
        save(&dir, &meta, b"first").unwrap();
        fs::write(dir.join("download.part"), b"interrupted").unwrap();
        assert_eq!(read_package(&path), Some((meta.clone(), b"first".to_vec())));
        assert!(save(&dir, &meta, &[]).is_err());
        save(&dir, &meta, b"second").unwrap();
        assert_eq!(read_package(&path), Some((meta, b"second".to_vec())));
        assert!(mark_attempt(&dir, "1.0.2"));
        assert!(!mark_attempt(&dir, "1.0.2"));
        assert!(mark_attempt(&dir, "1.0.3"));
        for bytes in [
            &[0u8; 2][..],
            &u32::MAX.to_le_bytes(),
            b"\x02\0\0\0{}",
            b"\x01\0\0\0x1",
        ] {
            fs::write(&path, bytes).unwrap();
            assert!(read_package(&path).is_none());
        }
        fs::remove_file(path).unwrap();
        fs::remove_file(dir.join("attempted")).unwrap();
        fs::remove_dir(dir).unwrap();
    }
}
