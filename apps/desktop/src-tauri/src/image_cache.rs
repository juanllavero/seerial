//! `seerial-img` protocol: the images of the server, cached on disk.
//!
//! An `<img>` cannot send the session token, and the webview forgets everything it downloaded when
//! the app closes. This protocol adds the token and keeps the images between sessions. A cached
//! image is answered right away and, if it is old, checked against the server in the background
//! (`ETag`). When the file turns out to be another one the app is told (`image-changed`), and asks for
//! it again.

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
use tauri::{AppHandle, Emitter, Manager};

pub const SCHEME: &str = "seerial-img";

const REVALIDATE_AFTER: Duration = Duration::from_secs(5 * 60);
const SESSION_WAIT: Duration = Duration::from_secs(5);
/// How long a kept image waits for the server to say whether it was replaced, before it is shown
/// as it is.
const CHECK_TIMEOUT: Duration = Duration::from_secs(3);
/// A check that fails (a disk that has to wake up, a server that is busy) is tried again.
const CHECK_ATTEMPTS: u32 = 4;
const CHECK_RETRY_DELAY: Duration = Duration::from_secs(10);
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

    /// `date`: when the server was asked, not when it answered. The file may be replaced in between.
    fn mark_checked(&self, date: SystemTime) {
        if let Ok(meta) = fs::File::options().write(true).open(&self.meta) {
            let _ = meta.set_modified(date);
        }
    }

    fn write(&self, body: &[u8], content_type: &str, etag: &str, date: SystemTime) {
        if write_atomically(&self.body, body).is_ok()
            && write_atomically(&self.meta, format!("{content_type}\n{etag}").as_bytes()).is_ok()
        {
            self.mark_checked(date);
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

    let asked_at = SystemTime::now();
    let Ok(response) = request.send() else {
        return Download::Failed(502);
    };
    if response.status() == StatusCode::NOT_MODIFIED {
        entry.mark_checked(asked_at);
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
    entry.write(&body, &content_type, &new_etag, asked_at);
    Download::Image(body.to_vec(), content_type)
}

/// Checks a kept image in the background, and tells the app when it was replaced.
fn revalidate(app: AppHandle, key: String, query: String, entry: Entry) {
    let id = entry.body.to_string_lossy().into_owned();
    let state = app.state::<ImageCacheState>();
    if !state.revalidating.lock().is_ok_and(|mut ids| ids.insert(id.clone())) {
        return;
    }

    tauri::async_runtime::spawn_blocking(move || {
        let state = app.state::<ImageCacheState>();
        if let Some(session) = wait_for_session(&state, &key) {
            if check_until_answered(&session, &query, &entry) {
                let _ = app.emit("image-changed", &query);
            }
        }
        if let Ok(mut ids) = state.revalidating.lock() {
            ids.remove(&id);
        };
    });
}

/// Whether the image is not the one that was kept.
fn check_until_answered(session: &Session, query: &str, entry: &Entry) -> bool {
    for attempt in 0..CHECK_ATTEMPTS {
        if attempt > 0 {
            std::thread::sleep(CHECK_RETRY_DELAY);
        }
        let Some((old_body, _, etag)) = entry.read() else {
            return false;
        };
        match download(session, query, entry, &etag, None) {
            Download::NotModified => return false,
            Download::Image(body, _) => return body != old_body,
            Download::Failed(404) => {
                entry.remove();
                return true;
            }
            Download::Failed(_) => {}
        }
    }
    false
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

struct ImageQuery<'a> {
    server_key: &'a str,
    check_since: Option<SystemTime>,
    /// What the server is asked for
    forwarded: String,
}

fn parse_query(query: &str) -> ImageQuery<'_> {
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
    ImageQuery { server_key, check_since, forwarded: forwarded.join("&") }
}

/// For an image shown again: the webview keeps it in memory and does not ask for it here, so nobody
/// would notice that it was replaced. `query` is that of its address.
#[tauri::command(async)]
pub fn check_image(app: AppHandle, query: String) {
    let ImageQuery { server_key, forwarded, .. } = parse_query(&query);
    let Some(folder) = cache_folder(&app) else {
        return;
    };
    let entry = Entry::new(&folder, server_key, &forwarded);
    if entry.is_stale() {
        revalidate(app, server_key.to_string(), forwarded, entry);
    }
}

/// Answers `seerial-img://…?s=<server key>&path=<file>[&width=<px>][&v=<ms>]`. `v` is the moment
/// since which the file may have been replaced: a copy not checked since then is checked before it
/// is returned. Blocking.
pub fn handle(app: &AppHandle, query: &str) -> Response<Vec<u8>> {
    let ImageQuery { server_key, check_since, forwarded } = parse_query(query);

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
                    Download::NotModified => return image_response(200, &content_type, body),
                    Download::Failed(404) => {
                        entry.remove();
                        return image_response(404, "text/plain", Vec::new());
                    }
                    Download::Failed(_) => {}
                }
            }
            // Shown as it was, but not taken for good
            revalidate(app.clone(), server_key.to_string(), forwarded, entry);
        } else if entry.is_stale() {
            revalidate(app.clone(), server_key.to_string(), forwarded, entry);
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

#[cfg(test)]
mod tests {
    use super::*;
    use std::io::{Read, Write};
    use std::net::TcpListener;

    /// Gives these answers, one per request, and returns the requests.
    fn serve(answers: Vec<String>) -> (Session, std::thread::JoinHandle<Vec<String>>) {
        let listener = TcpListener::bind("127.0.0.1:0").unwrap();
        let server_url = format!("http://{}", listener.local_addr().unwrap());
        let requests = std::thread::spawn(move || {
            answers
                .into_iter()
                .map(|answer| {
                    let (mut stream, _) = listener.accept().unwrap();
                    let mut buffer = [0; 4096];
                    let length = stream.read(&mut buffer).unwrap();
                    stream.write_all(answer.as_bytes()).unwrap();
                    String::from_utf8_lossy(&buffer[..length]).into_owned()
                })
                .collect()
        });
        (Session { key: String::new(), server_url, token: None }, requests)
    }

    fn answer(status: &str, etag: &str, body: &str) -> String {
        format!(
            "HTTP/1.1 {status}\r\nContent-Type: image/png\r\nETag: {etag}\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{body}",
            body.len()
        )
    }

    fn kept_entry(name: &str) -> Entry {
        let folder = std::env::temp_dir().join(format!("seerial-images-{}-{name}", std::process::id()));
        fs::create_dir_all(&folder).unwrap();
        let entry = Entry::new(&folder, "server", "path=logo.png");
        entry.write(b"old", "image/png", "\"1\"", SystemTime::UNIX_EPOCH + Duration::from_secs(1));
        entry
    }

    #[test]
    fn a_replaced_image_is_found_although_the_first_check_fails() {
        let entry = kept_entry("replaced");
        let (session, requests) =
            serve(vec![answer("503 Busy", "", ""), answer("200 OK", "\"2\"", "new")]);

        assert!(entry.is_stale());
        assert!(check_until_answered(&session, "path=logo.png", &entry));

        assert_eq!(entry.read().unwrap().0, b"new");
        assert!(!entry.is_stale());
        assert!(requests.join().unwrap()[1].to_lowercase().contains("if-none-match: \"1\""));
    }

    #[test]
    fn an_image_that_is_the_same_is_only_marked() {
        let entry = kept_entry("same");
        let (session, _) = serve(vec!["HTTP/1.1 304 Not Modified\r\nConnection: close\r\n\r\n".into()]);

        assert!(!check_until_answered(&session, "path=logo.png", &entry));

        assert_eq!(entry.read().unwrap().0, b"old");
        assert!(!entry.is_stale());
    }

    #[test]
    fn the_address_is_split_into_what_is_for_the_cache_and_what_is_for_the_server() {
        let query = parse_query("s=http%3A%2F%2Fa&path=logo.png&width=500&v=1000");
        assert_eq!(query.server_key, "http%3A%2F%2Fa");
        assert_eq!(query.forwarded, "path=logo.png&width=500");
        assert_eq!(query.check_since, Some(SystemTime::UNIX_EPOCH + Duration::from_secs(1)));
    }
}
