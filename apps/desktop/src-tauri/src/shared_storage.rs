//! Settings, servers and sessions kept in a file of the user's config folder.
//!
//! `localStorage` belongs to the origin of the page, which is not the same in development and in
//! the installed app. Both use the same app identifier, and so the same folder.

use std::collections::BTreeMap;
use std::fs;
use std::io::ErrorKind;
use std::path::PathBuf;
use std::sync::Mutex;

use tauri::{AppHandle, Manager};

const FILE_NAME: &str = "shared-storage.json";
static LOCK: Mutex<()> = Mutex::new(());

type Entries = BTreeMap<String, String>;

fn file_path(app: &AppHandle) -> Result<PathBuf, String> {
    let folder = app.path().app_config_dir().map_err(|e| e.to_string())?;
    fs::create_dir_all(&folder).map_err(|e| e.to_string())?;
    Ok(folder.join(FILE_NAME))
}

/// `None` when nothing has been saved yet.
fn read(path: &PathBuf) -> Result<Option<Entries>, String> {
    match fs::read_to_string(path) {
        Ok(text) => serde_json::from_str(&text).map(Some).map_err(|e| e.to_string()),
        Err(error) if error.kind() == ErrorKind::NotFound => Ok(None),
        Err(error) => Err(error.to_string()),
    }
}

#[tauri::command]
pub fn load_shared_storage(app: AppHandle) -> Result<Option<Entries>, String> {
    let _guard = LOCK.lock().map_err(|e| e.to_string())?;
    read(&file_path(&app)?)
}

/// Changes only the given keys (`None` deletes one), so the rest of the file is kept as it is.
#[tauri::command]
pub fn save_shared_storage(
    app: AppHandle,
    changes: BTreeMap<String, Option<String>>,
) -> Result<(), String> {
    let _guard = LOCK.lock().map_err(|e| e.to_string())?;
    let path = file_path(&app)?;
    let mut entries = read(&path)?.unwrap_or_default();
    for (key, value) in changes {
        match value {
            Some(value) => entries.insert(key, value),
            None => entries.remove(&key),
        };
    }
    let text = serde_json::to_string_pretty(&entries).map_err(|e| e.to_string())?;
    let temporary = path.with_extension("json.tmp");
    fs::write(&temporary, text).map_err(|e| e.to_string())?;
    fs::rename(&temporary, &path).map_err(|e| e.to_string())
}
