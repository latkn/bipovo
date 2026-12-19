use std::time::Duration;
use tauri::{AppHandle, Emitter};
use tauri_plugin_updater::{Update, UpdaterExt};

async fn available(app: &AppHandle) -> Result<Option<Update>, String> {
    let updater = app
        .updater_builder()
        .timeout(Duration::from_secs(90))
        .build()
        .map_err(|_| "config")?;
    let update = updater.check().await.map_err(|_| "check")?;
    if let Some(item) = &update {
        let url = &item.download_url;
        if url.scheme() != "https"
            || url.host_str() != Some("github.com")
            || !url.path().starts_with("/latkn/bipovo/releases/download/")
        {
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
                let _ = app.emit_to("main", "bipovo-update", update.version);
            }
            tokio::time::sleep(Duration::from_secs(6 * 3600)).await;
        }
    });
}

#[tauri::command]
pub async fn check_update(app: AppHandle) -> Result<Option<String>, String> {
    Ok(available(&app).await?.map(|u| u.version))
}

#[tauri::command]
pub async fn install_update(
    app: AppHandle,
    window: tauri::Window,
    version: String,
) -> Result<(), String> {
    if window.label() != "main" {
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
