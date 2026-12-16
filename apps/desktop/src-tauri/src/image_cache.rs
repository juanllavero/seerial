//! `seerial-img` protocol: the images of the server, cached on disk.
//!
//! An `<img>` cannot send the session token, and the webview forgets everything it downloaded when
//! the app closes. This protocol adds the token and keeps the images between sessions. A cached
//! image is answered right away and, if it is old, checked against the server in the background
//! (`ETag`), so a replaced file shows up the next time it is requested.

use std::collections::HashSet;
use std::fs;
use std::hash::{DefaultHasher, Hash, Hasher};
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::{Condvar, Mutex, OnceLock};
use std::time::{Duration, SystemTime};

use reqwest::blocking::Client;
use reqwest::header::{CONTENT_TYPE, ETAG, IF_NONE_MATCH};
use reqwest::StatusCode;
use tauri::http::{header, Response};
use tauri::{AppHandle, Manager};

pub const SCHEME: &str = "seerial-img";

const REVALIDATE_AFTER: Duration = Duration::from_secs(5 * 60);
const SESSION_WAIT: Duration = Duration::from_secs(5);
/// How long a kept image waits for the server to say whether it was replaced, before it is shown
/// as it is.
const CHECK_TIMEOUT: Duration = Duration::from_secs(3);
const MAX_CACHE_BYTES: u64 = 750 * 1024 * 1024;

#[derive(Clone)]
struct Session {
    /// Value of the `s` parameter of the image addresses that belong to this server
    key: String,
    server_url: String,
    token: Option<String>,
}

#[derive(Default)]
pub struct ImageCacheState {
    session: Mutex<Option<Session>>,
    session_changed: Condvar,
    revalidating: Mutex<HashSet<String>>,
}

#[tauri::command]
pub fn set_image_session(
    state: tauri::State<'_, ImageCacheState>,
    key: String,
    server_url: String,
    token: Option<String>,
) {
    if let Ok(mut session) = state.session.lock() {
        *session = Some(Session { key, server_url, token });
        state.session_changed.notify_all();
    }
}

fn client() -> Option<&'static Client> {
    static CLIENT: OnceLock<Option<Client>> = OnceLock::new();
    CLIENT
        .get_or_init(|| Client::builder().timeout(Duration::from_secs(30)).build().ok())
        .as_ref()
}

/// The first images may be requested before the app has said which server it is using.
fn wait_for_session(state: &ImageCacheState, key: &str) -> Option<Session> {
    let guard = state.session.lock().ok()?;
    let (guard, _) = state
        .session_changed
        .wait_timeout_while(guard, SESSION_WAIT, |session| {
            session.as_ref().map_or(true, |s| s.key != key)
        })
        .ok()?;
    guard.clone().filter(|s| s.key == key)
}

struct Entry {
    body: PathBuf,
    /// Content type and `ETag`, one per line. Its date is that of the last check with the server.
    meta: PathBuf,
}

impl Entry {
    fn new(folder: &Path, server_key: &str, query: &str) -> Self {
        let mut hasher = DefaultHasher::new();
        (server_key, query).hash(&mut hasher);
        let name = format!("{:016x}", hasher.finish());
        Self {
            body: folder.join(format!("{name}.img")),
            meta: folder.join(format!("{name}.meta")),
        }
    }

    fn read(&self) -> Option<(Vec<u8>, String, String)> {
        let meta = fs::read_to_string(&self.meta).ok()?;
        let body = fs::read(&self.body).ok()?;
        let mut lines = meta.lines();
        let content_type = lines.next()?.to_string();
        let etag = lines.next().unwrap_or_default().to_string();
        Some((body, content_type, etag))
    }

    /// When the image was downloaded or the server last confirmed it.
    fn checked_at(&self) -> Option<SystemTime> {
        fs::metadata(&self.meta).and_then(|m| m.modified()).ok()
    }

    fn is_stale(&self) -> bool {
        self.checked_at()
            .and_then(|date| SystemTime::now().duration_since(date).ok())
            .map_or(true, |age| age > REVALIDATE_AFTER)
    }

    fn mark_checked(&self) {
        if let Ok(meta) = fs::File::options().write(true).open(&self.meta) {
            let _ = meta.set_modified(SystemTime::now());
        }
    }

    fn write(&self, body: &[u8], content_type: &str, etag: &str) {
        if write_atomically(&self.body, body).is_ok() {
            let _ = write_atomically(&self.meta, format!("{content_type}\n{etag}").as_bytes());
        }
    }

    fn remove(&self) {
        let _ = fs::remove_file(&self.meta);
        let _ = fs::remove_file(&self.body);
    }
}

fn write_atomically(path: &Path, contents: &[u8]) -> std::io::Result<()> {
    static COUNTER: AtomicU64 = AtomicU64::new(0);
    let temporary = path.with_extension(format!("{}.tmp", COUNTER.fetch_add(1, Ordering::Relaxed)));
    fs::write(&temporary, contents)?;
    fs::rename(&temporary, path)
}

enum Download {
    Image(Vec<u8>, String),
    NotModified,
    Failed(u16),
}

fn download(
    session: &Session,
    query: &str,
    entry: &Entry,
    etag: &str,
    timeout: Option<Duration>,
) -> Download {
    let Some(client) = client() else {
        return Download::Failed(500);
    };
    let mut request = client.get(format!("{}/api/images/local?{query}", session.server_url));
    if let Some(timeout) = timeout {
        request = request.timeout(timeout);
    }
    if let Some(token) = &session.token {
        request = request.bearer_auth(token);
    }
    if !etag.is_empty() {
        request = request.header(IF_NONE_MATCH, etag);
    }

    let Ok(response) = request.send() else {
        return Download::Failed(502);
    };
    if response.status() == StatusCode::NOT_MODIFIED {
        return Download::NotModified;
    }
    if !response.status().is_success() {
        return Download::Failed(response.status().as_u16());
    }

    let header_value = |name| {
        response
            .headers()
            .get(name)
            .and_then(|value| value.to_str().ok())
            .unwrap_or_default()
            .to_string()
    };
    let content_type = header_value(CONTENT_TYPE);
    let new_etag = header_value(ETAG);
    if !content_type.starts_with("image/") {
        return Download::Failed(502);
    }
    let Ok(body) = response.bytes() else {
        return Download::Failed(502);
    };
    entry.write(&body, &content_type, &new_etag);
    Download::Image(body.to_vec(), content_type)
}

fn revalidate(app: AppHandle, key: String, query: String, entry: Entry, etag: String) {
    let id = entry.body.to_string_lossy().into_owned();
    let state = app.state::<ImageCacheState>();
    if !state.revalidating.lock().is_ok_and(|mut ids| ids.insert(id.clone())) {
        return;
    }

    tauri::async_runtime::spawn_blocking(move || {
        let state = app.state::<ImageCacheState>();
        if let Some(session) = wait_for_session(&state, &key) {
            match download(&session, &query, &entry, &etag, None) {
                Download::NotModified => entry.mark_checked(),
                Download::Failed(404) => entry.remove(),
                Download::Image(..) | Download::Failed(_) => {}
            }
        }
        if let Ok(mut ids) = state.revalidating.lock() {
            ids.remove(&id);
        };
    });
}

fn cache_folder(app: &AppHandle) -> Option<PathBuf> {
    let folder = app.path().app_cache_dir().ok()?.join("images");
    fs::create_dir_all(&folder).ok()?;
    Some(folder)
}

fn image_response(status: u16, content_type: &str, body: Vec<u8>) -> Response<Vec<u8>> {
    let cache_control = if status == 200 { "max-age=300" } else { "no-store" };
    Response::builder()
        .status(status)
        .header(header::CONTENT_TYPE, content_type)
        .header(header::CACHE_CONTROL, cache_control)
        .header(header::ACCESS_CONTROL_ALLOW_ORIGIN, "*")
        // An SVG opened on its own must not run scripts
        .header(header::CONTENT_SECURITY_POLICY, "sandbox")
        .body(body)
        .unwrap_or_default()
}

/// Answers `seerial-img://…?s=<server key>&path=<file>[&width=<px>][&v=<ms>]`. `v` is the moment
/// since which the file may have been replaced: a copy not checked since then is checked before it
/// is returned. Blocking.
pub fn handle(app: &AppHandle, query: &str) -> Response<Vec<u8>> {
    let mut server_key = "";
    let mut check_since = None;
    let mut forwarded = Vec::new();
    for parameter in query.split('&') {
        if let Some(value) = parameter.strip_prefix("s=") {
            server_key = value;
        } else if let Some(value) = parameter.strip_prefix("v=") {
            check_since = value
                .parse()
                .ok()
                .and_then(|ms| SystemTime::UNIX_EPOCH.checked_add(Duration::from_millis(ms)));
        } else {
            forwarded.push(parameter);
        }
    }
    let forwarded = forwarded.join("&");

    let Some(folder) = cache_folder(app) else {
        return image_response(500, "text/plain", Vec::new());
    };
    let entry = Entry::new(&folder, server_key, &forwarded);

    if let Some((body, content_type, etag)) = entry.read() {
        let checked_at = entry.checked_at();
        if check_since.is_some_and(|since| checked_at.map_or(true, |date| date < since)) {
            let state = app.state::<ImageCacheState>();
            if let Some(session) = wait_for_session(&state, server_key) {
                match download(&session, &forwarded, &entry, &etag, Some(CHECK_TIMEOUT)) {
                    Download::Image(new_body, new_type) => {
                        return image_response(200, &new_type, new_body);
                    }
                    Download::NotModified => entry.mark_checked(),
                    Download::Failed(404) => {
                        entry.remove();
                        return image_response(404, "text/plain", Vec::new());
                    }
                    Download::Failed(_) => {}
                }
            }
        } else if entry.is_stale() {
            revalidate(app.clone(), server_key.to_string(), forwarded, entry, etag);
        }
        return image_response(200, &content_type, body);
    }

    let state = app.state::<ImageCacheState>();
    let Some(session) = wait_for_session(&state, server_key) else {
        return image_response(503, "text/plain", Vec::new());
    };
    match download(&session, &forwarded, &entry, "", None) {
        Download::Image(body, content_type) => image_response(200, &content_type, body),
        Download::NotModified => image_response(502, "text/plain", Vec::new()),
        Download::Failed(status) => image_response(status, "text/plain", Vec::new()),
    }
}

/// Deletes the images checked longest ago while the cache is over its size limit.
pub fn prune(app: &AppHandle) {
    let Some(folder) = cache_folder(app) else {
        return;
    };
    let Ok(files) = fs::read_dir(&folder) else {
        return;
    };

    let mut total = 0;
    let mut images = Vec::new();
    for file in files.flatten() {
        let path = file.path();
        match path.extension().and_then(|e| e.to_str()) {
            // Left behind by a write that did not finish
            Some("tmp") => {
                let _ = fs::remove_file(path);
            }
            Some("img") => {
                let size = file.metadata().map(|m| m.len()).unwrap_or(0);
                let meta = path.with_extension("meta");
                let date = fs::metadata(&meta)
                    .and_then(|m| m.modified())
                    .unwrap_or(SystemTime::UNIX_EPOCH);
                total += size;
                images.push((date, size, Entry { body: path, meta }));
            }
            _ => {}
        }
    }

    images.sort_by_key(|(date, _, _)| *date);
    for (_, size, entry) in images {
        if total <= MAX_CACHE_BYTES {
            break;
        }
        entry.remove();
        total -= size;
    }
}
