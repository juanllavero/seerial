//! Content kept on the device to play it without connection.
//!
//! The media files go to a folder the user can choose (always inside its own `SeerialDownloads`
//! subfolder, the only place files are ever deleted from). The catalog and the images stay in the
//! app data folder; images are served through the `seerial-dl` protocol.

use std::collections::HashMap;
use std::fs::{self, File, OpenOptions};
use std::hash::{DefaultHasher, Hash, Hasher};
use std::io::{Read, Write};
use std::path::{Component, Path, PathBuf};
use std::sync::atomic::{AtomicBool, AtomicU64, Ordering};
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};

use reqwest::blocking::Client;
use reqwest::header::{CONTENT_RANGE, CONTENT_TYPE, RANGE};
use reqwest::StatusCode;
use serde::Serialize;
use tauri::http::{header, Response};
use tauri::{AppHandle, Emitter, Manager};
use tauri_plugin_dialog::DialogExt;

pub const SCHEME: &str = "seerial-dl";
const MEDIA_FOLDER: &str = "SeerialDownloads";
const PROGRESS_EVERY: Duration = Duration::from_millis(500);
/// Error of a download stopped by the user
const CANCELLED: &str = "cancelled";

#[derive(Default)]
pub struct DownloadState {
    running: Mutex<HashMap<String, Arc<AtomicBool>>>,
}

fn data_folder(app: &AppHandle) -> Result<PathBuf, String> {
    let folder = app.path().app_data_dir().map_err(|e| e.to_string())?.join("downloads");
    fs::create_dir_all(&folder).map_err(|e| e.to_string())?;
    Ok(folder)
}

fn images_folder(app: &AppHandle) -> Result<PathBuf, String> {
    let folder = data_folder(app)?.join("images");
    fs::create_dir_all(&folder).map_err(|e| e.to_string())?;
    Ok(folder)
}

fn client() -> Result<Client, String> {
    // The timeout applies to each read, not to the whole download
    Client::builder()
        .timeout(Duration::from_secs(30))
        .build()
        .map_err(|e| e.to_string())
}

fn write_atomically(path: &Path, contents: &[u8]) -> std::io::Result<()> {
    static COUNTER: AtomicU64 = AtomicU64::new(0);
    let temporary = path.with_extension(format!("{}.tmp", COUNTER.fetch_add(1, Ordering::Relaxed)));
    fs::write(&temporary, contents)?;
    fs::rename(&temporary, path)
}

#[tauri::command]
pub fn downloads_load(app: AppHandle) -> Result<Option<String>, String> {
    match fs::read_to_string(data_folder(&app)?.join("catalog.json")) {
        Ok(text) => Ok(Some(text)),
        Err(error) if error.kind() == std::io::ErrorKind::NotFound => Ok(None),
        Err(error) => Err(error.to_string()),
    }
}

#[tauri::command]
pub fn downloads_save(app: AppHandle, catalog: String) -> Result<(), String> {
    write_atomically(&data_folder(&app)?.join("catalog.json"), catalog.as_bytes())
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub fn downloads_default_folder(app: AppHandle) -> Result<String, String> {
    Ok(data_folder(&app)?.to_string_lossy().into_owned())
}

#[tauri::command]
pub async fn downloads_pick_folder(app: AppHandle) -> Option<String> {
    app.dialog()
        .file()
        .blocking_pick_folder()
        .and_then(|folder| folder.into_path().ok())
        .map(|folder| folder.to_string_lossy().into_owned())
}

#[derive(Serialize)]
pub struct DiskSpace {
    free: u64,
    total: u64,
}

/// Space of the disk that holds `folder` (or its closest existing parent).
#[tauri::command]
pub fn downloads_disk_space(folder: String) -> Result<DiskSpace, String> {
    let existing = Path::new(&folder)
        .ancestors()
        .find(|path| path.exists())
        .ok_or("The folder is not available")?;
    Ok(DiskSpace {
        free: fs4::available_space(existing).map_err(|e| e.to_string())?,
        total: fs4::total_space(existing).map_err(|e| e.to_string())?,
    })
}

/// Only files of a `SeerialDownloads` folder, without `..`: the paths come from the page.
fn media_path(folder: &str, name: &str) -> Result<PathBuf, String> {
    let plain = Path::new(name)
        .components()
        .all(|part| matches!(part, Component::Normal(_)))
        && Path::new(name).components().count() == 1;
    if !plain || !Path::new(folder).is_absolute() {
        return Err("Invalid file name".to_string());
    }
    Ok(Path::new(folder).join(MEDIA_FOLDER).join(name))
}

fn is_media_file(path: &Path) -> bool {
    path.is_absolute()
        && !path.components().any(|part| part == Component::ParentDir)
        && path.parent().and_then(Path::file_name).is_some_and(|name| name == MEDIA_FOLDER)
}

#[tauri::command]
pub fn downloads_delete_files(paths: Vec<String>) {
    for path in paths.iter().map(PathBuf::from).filter(|path| is_media_file(path)) {
        let _ = fs::remove_file(&path);
        let mut part = path.into_os_string();
        part.push(".part");
        let _ = fs::remove_file(part);
    }
}

/// Removes the `.part` files of downloads that never finished: `<folder>/SeerialDownloads/<id>*`.
#[tauri::command]
pub fn downloads_delete_partial(prefix: String) {
    let prefix = PathBuf::from(prefix);
    if !is_media_file(&prefix) {
        return;
    }
    let (Some(folder), Some(start)) = (prefix.parent(), prefix.file_name().and_then(|n| n.to_str()))
    else {
        return;
    };
    for entry in fs::read_dir(folder).into_iter().flatten().flatten() {
        let name = entry.file_name();
        let name = name.to_string_lossy();
        if name.starts_with(start) && name.ends_with(".part") {
            let _ = fs::remove_file(entry.path());
        }
    }
}

#[tauri::command]
pub fn downloads_file_exists(path: String) -> bool {
    Path::new(&path).is_file()
}

#[derive(Serialize, Clone)]
struct Progress {
    id: String,
    received: u64,
    total: u64,
}

#[derive(Serialize)]
pub struct Downloaded {
    path: String,
    size: u64,
}

/// Downloads `url` into `<folder>/SeerialDownloads/<name>`, going on from what a previous attempt
/// left. Progress is reported with `download-progress` events.
#[tauri::command]
pub async fn downloads_fetch(
    app: AppHandle,
    id: String,
    url: String,
    folder: String,
    name: String,
) -> Result<Downloaded, String> {
    let target = media_path(&folder, &name)?;
    let cancel = Arc::new(AtomicBool::new(false));
    app.state::<DownloadState>()
        .running
        .lock()
        .map_err(|e| e.to_string())?
        .insert(id.clone(), cancel.clone());

    let worker = app.clone();
    let key = id.clone();
    let result = tauri::async_runtime::spawn_blocking(move || {
        fetch(&worker, &key, &url, &target, &cancel)
    })
    .await
    .map_err(|e| e.to_string())?;

    if let Ok(mut running) = app.state::<DownloadState>().running.lock() {
        running.remove(&id);
    }
    result
}

fn fetch(
    app: &AppHandle,
    id: &str,
    url: &str,
    target: &Path,
    cancel: &AtomicBool,
) -> Result<Downloaded, String> {
    if let Some(parent) = target.parent() {
        fs::create_dir_all(parent).map_err(|e| e.to_string())?;
    }
    let mut part = target.as_os_str().to_owned();
    part.push(".part");
    let part = PathBuf::from(part);
    let mut received = fs::metadata(&part).map(|m| m.len()).unwrap_or(0);

    let mut request = client()?.get(url);
    if received > 0 {
        request = request.header(RANGE, format!("bytes={received}-"));
    }
    let mut response = request.send().map_err(|e| e.to_string())?;

    let total = match response.status() {
        StatusCode::PARTIAL_CONTENT => response
            .headers()
            .get(CONTENT_RANGE)
            .and_then(|value| value.to_str().ok())
            .and_then(|value| value.rsplit('/').next())
            .and_then(|value| value.parse().ok())
            .unwrap_or(0),
        StatusCode::OK => {
            received = 0;
            response.content_length().unwrap_or(0)
        }
        // The part is not of this file: start again next time
        StatusCode::RANGE_NOT_SATISFIABLE => {
            let _ = fs::remove_file(&part);
            return Err("The partial download is no longer valid".to_string());
        }
        status => return Err(format!("The server answered {status}")),
    };

    let mut file: File = OpenOptions::new()
        .create(true)
        .write(true)
        .append(received > 0)
        .truncate(received == 0)
        .open(&part)
        .map_err(|e| e.to_string())?;
    let mut buffer = vec![0u8; 1024 * 1024];
    let mut reported = Instant::now();

    loop {
        if cancel.load(Ordering::SeqCst) {
            return Err(CANCELLED.to_string());
        }
        let read = response.read(&mut buffer).map_err(|e| e.to_string())?;
        if read == 0 {
            break;
        }
        file.write_all(&buffer[..read]).map_err(|e| e.to_string())?;
        received += read as u64;
        if reported.elapsed() >= PROGRESS_EVERY {
            reported = Instant::now();
            let _ = app.emit("download-progress", Progress { id: id.to_string(), received, total });
        }
    }

    if total > 0 && received < total {
        return Err("The connection was lost".to_string());
    }
    drop(file);
    fs::rename(&part, target).map_err(|e| e.to_string())?;
    Ok(Downloaded { path: target.to_string_lossy().into_owned(), size: received })
}

#[tauri::command]
pub fn downloads_cancel(state: tauri::State<'_, DownloadState>, id: String) {
    if let Ok(running) = state.running.lock() {
        if let Some(cancel) = running.get(&id) {
            cancel.store(true, Ordering::SeqCst);
        }
    }
}

/// Keeps a copy of an image and returns its name. `token` only for images of the server. `replace`
/// when the image is known to be another one.
#[tauri::command]
pub async fn downloads_image(
    app: AppHandle,
    url: String,
    token: Option<String>,
    replace: Option<bool>,
) -> Result<String, String> {
    if !url.starts_with("http://") && !url.starts_with("https://") {
        return Err("Invalid image address".to_string());
    }
    let folder = images_folder(&app)?;
    tauri::async_runtime::spawn_blocking(move || {
        let mut hasher = DefaultHasher::new();
        url.hash(&mut hasher);
        let name = format!("{:016x}", hasher.finish());
        let body = folder.join(&name);
        if body.exists() && !replace.unwrap_or(false) {
            return Ok(name);
        }

        let mut request = client()?.get(&url);
        if let Some(token) = token {
            request = request.bearer_auth(token);
        }
        let response = request.send().map_err(|e| e.to_string())?;
        if !response.status().is_success() {
            return Err(format!("The server answered {}", response.status()));
        }
        let content_type = response
            .headers()
            .get(CONTENT_TYPE)
            .and_then(|value| value.to_str().ok())
            .unwrap_or("image/jpeg")
            .to_string();
        let bytes = response.bytes().map_err(|e| e.to_string())?;
        write_atomically(&folder.join(format!("{name}.type")), content_type.as_bytes())
            .map_err(|e| e.to_string())?;
        write_atomically(&body, &bytes).map_err(|e| e.to_string())?;
        Ok(name)
    })
    .await
    .map_err(|e| e.to_string())?
}

fn is_image_name(name: &str) -> bool {
    name.len() == 16 && name.chars().all(|c| c.is_ascii_hexdigit())
}

#[tauri::command]
pub fn downloads_delete_images(app: AppHandle, names: Vec<String>) -> Result<(), String> {
    let folder = images_folder(&app)?;
    for name in names.iter().filter(|name| is_image_name(name)) {
        let _ = fs::remove_file(folder.join(name));
        let _ = fs::remove_file(folder.join(format!("{name}.type")));
    }
    Ok(())
}

/// Answers `seerial-dl://localhost/<name>` with the image.
pub fn handle(app: &AppHandle, path: &str) -> Response<Vec<u8>> {
    let name = path.trim_start_matches('/');
    let image = images_folder(app)
        .ok()
        .filter(|_| is_image_name(name))
        .and_then(|folder| {
            let content_type = fs::read_to_string(folder.join(format!("{name}.type"))).ok()?;
            Some((fs::read(folder.join(name)).ok()?, content_type))
        });

    let (status, content_type, body) = match image {
        Some((body, content_type)) => (200, content_type, body),
        None => (404, "text/plain".to_string(), Vec::new()),
    };
    Response::builder()
        .status(status)
        .header(header::CONTENT_TYPE, content_type)
        .header(header::CACHE_CONTROL, "max-age=3600")
        .header(header::ACCESS_CONTROL_ALLOW_ORIGIN, "*")
        .header(header::CONTENT_SECURITY_POLICY, "sandbox")
        .body(body)
        .unwrap_or_default()
}
