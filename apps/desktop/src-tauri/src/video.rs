use std::collections::HashMap;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};
use libmpv2::{Mpv, mpv_node::MpvNode};
use serde::Serialize;
use tauri::{AppHandle, State, Window};
use raw_window_handle::{HasWindowHandle};
use crate::ui_sound;

// ─── Enums ───────────────────────────────────────────────────────────────────

#[derive(serde::Deserialize, Debug)]
#[serde(rename_all = "camelCase")]
pub enum SubtitleColor {
    White, Yellow, Black, Cyan, Blue, Green, Magenta, Red, Gray,
    Orange, Gold, Pink,
}

#[derive(serde::Deserialize, Debug)]
#[serde(rename_all = "camelCase")]
pub enum SubtitleSize {
    Tiny, Small, Normal, Large, Huge,
}

#[derive(serde::Deserialize, Debug)]
#[serde(rename_all = "camelCase")]
pub enum SubtitlePosition {
    BottomLeft, BottomCenter, BottomRight,
    TopLeft, TopCenter, TopRight,
}

/// Hardware decoders to try, in order; mpv falls back to software if none works.
/// `d3d11va` covers the common formats on any GPU, `nvdec-copy` adds what only NVIDIA
/// can decode (e.g. 10-bit H.264 on RTX 50). Vulkan is left out on purpose: it returns
/// grey frames for 10-bit H.264, which `auto` would pick without reporting an error.
#[cfg(target_os = "windows")]
const HWDEC_APIS: &str = "d3d11va,nvdec-copy";
#[cfg(not(target_os = "windows"))]
const HWDEC_APIS: &str = "auto";

fn get_window_id<W: HasWindowHandle>(window: &W) -> Option<i64> {
    let window_handle = window.window_handle().ok()?;
    let raw_handle = window_handle.as_raw();

    #[cfg(target_os = "windows")]
    {
        if let raw_window_handle::RawWindowHandle::Win32(handle) = raw_handle {
            return Some(handle.hwnd.get() as i64);
        }
    }

    #[cfg(target_os = "linux")]
    {
        if let raw_window_handle::RawWindowHandle::Xlib(handle) = raw_handle {
            return Some(handle.window as i64);
        }
    }

    None
}

#[cfg(not(target_os = "macos"))]
pub fn bind_mpv_to_window<W: HasWindowHandle>(window: &W, state: &MpvState) -> Result<(), String> {
    let Some(wid) = get_window_id(window) else {
        return Ok(());
    };

    *state.window_id.lock().map_err(|e| e.to_string())? = Some(wid);

    state.with_mpv(|mpv| {
        mpv.set_property("wid", wid)?;
        mpv.set_property("force-window", "yes")
    })
}

fn map_ff_index_to_mpv_track_id(mpv: &Mpv, track_type: &str, ff_index: i64) -> Result<i64, libmpv2::Error> {
    let track_list: MpvNode = mpv.get_property("track-list")?;

    let Some(track_items) = track_list.array() else {
        return Ok(ff_index);
    };

    for track in track_items {
        let Some(fields) = track.map() else {
            continue;
        };

        let mut current_type: Option<String> = None;
        let mut current_ff_index: Option<i64> = None;
        let mut current_id: Option<i64> = None;
        let mut external = false;

        for (key, value) in fields {
            match key.as_str() {
                "type" => {
                    current_type = value.str().map(ToOwned::to_owned);
                }
                "external" => {
                    external = value.bool().unwrap_or(false);
                }
                "ff-index" => {
                    current_ff_index = value.i64();
                }
                "id" => {
                    current_id = value.i64();
                }
                _ => {}
            }
        }

        // A file added with sub-add numbers its streams on its own: never one of the video
        if !external && current_type.as_deref() == Some(track_type) && current_ff_index == Some(ff_index) {
            if let Some(id) = current_id {
                return Ok(id);
            }
        }
    }

    Ok(ff_index)
}

/// Titles written in the file for its tracks, by ffprobe stream index.
#[cfg_attr(not(target_os = "macos"), tauri::command)]
#[cfg_attr(target_os = "macos", tauri::command(async))]
pub fn get_track_titles(state: State<MpvState>) -> Result<HashMap<i64, String>, String> {
    state.with_mpv(|mpv| {
        let track_list: MpvNode = mpv.get_property("track-list")?;
        let mut titles = HashMap::new();

        for track in track_list.array().into_iter().flatten() {
            let Some(fields) = track.map() else {
                continue;
            };
            let mut ff_index = None;
            let mut title = None;
            let mut external = false;

            for (key, value) in fields {
                match key.as_str() {
                    "ff-index" => ff_index = value.i64(),
                    "title" => title = value.str().map(ToOwned::to_owned),
                    "external" => external = value.bool().unwrap_or(false),
                    _ => {}
                }
            }

            if external {
                continue;
            }

            if let (Some(index), Some(title)) = (ff_index, title) {
                titles.insert(index, title);
            }
        }

        Ok(titles)
    })
}

// NOTE on the `tauri::command(async)` pairs below (macOS only):
// plain `fn` commands run on the *main* thread, but on macOS mpv creates and
// destroys its window with DispatchQueue.main.sync from its own threads. Any
// mpv call made from the main thread while that happens deadlocks the whole app
// (black screen + beachball). `command(async)` runs them on a worker thread.
// Windows keeps the original `#[tauri::command]` behaviour.
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PlaybackStatus {
    pub position: Option<f64>,
    pub duration: Option<f64>,
    pub paused_for_cache: bool,
    pub seeking: bool,
    pub idle_active: bool,
    pub eof_reached: bool,
    /// Entry of the playlist that is playing: 1 once mpv has moved on to the one of `queue_next`
    pub playlist_pos: Option<i64>,
    /// Seconds buffered ahead of the position
    pub cache_duration: Option<f64>,
    /// Frames dropped since the file was loaded (slow decoding or rendering)
    pub dropped_frames: i64,
}

#[derive(serde::Deserialize, Debug)]
#[serde(rename_all = "camelCase")]
pub enum VideoQuality {
    Low,
    Normal,
    High,
    Ultra,
    Maximum,
}

/// Every level sets the same options, so switching never leaves any of the previous one behind.
/// Columns: low, normal, high, ultra, maximum.
const QUALITY_OPTIONS: [(&str, [&str; 5]); 13] = [
    ("scale", ["bilinear", "spline36", "ewa_lanczossharp", "ewa_lanczos4sharpest", "ewa_lanczos4sharpest"]),
    ("cscale", ["bilinear", "spline36", "spline36", "spline36", "ewa_lanczos4sharpest"]),
    ("dscale", ["bilinear", "mitchell", "mitchell", "mitchell", "mitchell"]),
    ("scale-antiring", ["0", "0", "0.6", "0.6", "1"]),
    ("correct-downscaling", ["no", "yes", "yes", "yes", "yes"]),
    ("linear-downscaling", ["no", "yes", "yes", "yes", "yes"]),
    ("sigmoid-upscaling", ["no", "yes", "yes", "yes", "yes"]),
    ("deband", ["no", "no", "yes", "yes", "yes"]),
    ("deband-iterations", ["1", "1", "2", "4", "4"]),
    ("deband-threshold", ["48", "48", "48", "48", "64"]),
    ("hdr-compute-peak", ["no", "auto", "auto", "auto", "auto"]),
    ("hdr-peak-percentile", ["100", "100", "99.995", "99.995", "99.995"]),
    ("hdr-contrast-recovery", ["0", "0", "0.3", "0.3", "0.3"]),
];

#[cfg_attr(not(target_os = "macos"), tauri::command)]
#[cfg_attr(target_os = "macos", tauri::command(async))]
pub fn set_video_quality(state: State<MpvState>, quality: VideoQuality) -> Result<(), String> {
    let level = quality as usize;
    state.with_mpv(|mpv| {
        for (name, values) in QUALITY_OPTIONS.iter() {
            // An option this libmpv does not know must not stop the rest from being applied
            if let Err(error) = mpv.set_property(name, values[level]) {
                eprintln!("mpv rejected {name}: {error}");
            }
        }
        Ok(())
    })
}

/// macOS: pointers (as usize) of the app window and of mpv's own window.
#[cfg(target_os = "macos")]
#[derive(Default)]
pub struct MacVideo {
    pub app: Option<AppHandle>,
    pub parent: usize,
    pub child: usize,
    /// Number of the mpv instance: a window watch of a previous one must not attach anything
    pub generation: u64,
}

pub struct MpvState {
    pub mpv: Arc<Mutex<Option<Mpv>>>,
    pub window_id: Arc<Mutex<Option<i64>>>,
    /// Audio passthrough preference. `stop` recreates the mpv instance, so it has to be
    /// remembered here and re-applied to every new instance.
    pub exclusive_audio: Arc<AtomicBool>,
    /// mpv `audio-spdif` list: what the receiver decodes. Remembered for the same reason.
    pub passthrough_codecs: Arc<Mutex<String>>,
    #[cfg(target_os = "macos")]
    pub mac: Arc<Mutex<MacVideo>>,
}

impl MpvState {
    pub fn new() -> Self {
        let mpv = Self::create_mpv_instance();
        MpvState { 
            mpv: Arc::new(Mutex::new(Some(mpv))),
            window_id: Arc::new(Mutex::new(None)),
            exclusive_audio: Arc::new(AtomicBool::new(false)),
            passthrough_codecs: Arc::new(Mutex::new(PASSTHROUGH_CODECS.to_string())),
            #[cfg(target_os = "macos")]
            mac: Arc::new(Mutex::new(MacVideo::default())),
        }
    }

    /// Remembers the app window (call once, main thread).
    #[cfg(target_os = "macos")]
    pub fn macos_bind(&self, app: AppHandle, ns_window: *mut std::ffi::c_void) {
        unsafe { crate::macos_video::prepare_parent(ns_window) };
        if let Ok(mut mac) = self.mac.lock() {
            mac.app = Some(app);
            mac.parent = ns_window as usize;
        }
    }

    /// After a load, waits for mpv to create its window and glues it under the
    /// app window. Never touches the mpv instance (see `find_mpv_window`).
    #[cfg(target_os = "macos")]
    pub fn macos_watch(&self) {
        let mac = self.mac.clone();
        let Ok(generation) = mac.lock().map(|m| m.generation) else { return };
        std::thread::spawn(move || {
            for _ in 0..200 {
                std::thread::sleep(std::time::Duration::from_millis(50));
                let (app, parent, current, latest) = match mac.lock() {
                    Ok(m) => (m.app.clone(), m.parent, m.child, m.generation),
                    Err(_) => return,
                };
                if latest != generation {
                    return; // that mpv instance is gone
                }
                if current != 0 {
                    return; // already attached to this mpv instance
                }
                let Some(app) = app else { return };

                let (tx, rx) = std::sync::mpsc::channel::<bool>();
                let mac2 = mac.clone();
                let queued = app.run_on_main_thread(move || {
                    if !mac2.lock().is_ok_and(|m| m.generation == generation) {
                        let _ = tx.send(false);
                        return;
                    }
                    let found = unsafe {
                        crate::macos_video::find_mpv_window(parent as *mut _).map(|w| {
                            crate::macos_video::attach_child(parent as *mut _, w);
                            w as usize
                        })
                    };
                    if let Some(w) = found {
                        let stale = match mac2.lock() {
                            Ok(mut m) if m.generation == generation => {
                                m.child = w;
                                false
                            }
                            _ => true,
                        };
                        // Replaced while attaching: mpv cannot destroy the window before this
                        // main thread closure ends, so it is still safe to release it
                        if stale {
                            unsafe {
                                crate::macos_video::detach_child(parent as *mut _, w as *mut _)
                            };
                        }
                    }
                    let _ = tx.send(found.is_some());
                });
                if queued.is_err() {
                    return;
                }
                if rx.recv_timeout(std::time::Duration::from_secs(2)).unwrap_or(false) {
                    return;
                }
            }
        });
    }

    /// Keeps mpv's window under the app window (main thread).
    #[cfg(target_os = "macos")]
    pub fn macos_sync(&self) {
        if let Ok(m) = self.mac.lock() {
            unsafe { crate::macos_video::sync_frame(m.parent as *mut _, m.child as *mut _) };
        }
    }

    /// Releases the app window from mpv's window before that one is destroyed
    /// (called from a worker thread; waits for the main thread to do it).
    #[cfg(target_os = "macos")]
    fn macos_detach(&self) {
        let (app, parent, child) = match self.mac.lock() {
            Ok(mut m) => {
                m.generation += 1;
                let child = std::mem::take(&mut m.child);
                (m.app.clone(), m.parent, child)
            }
            Err(_) => return,
        };
        let Some(app) = app else { return };
        if child == 0 {
            return;
        }
        let (tx, rx) = std::sync::mpsc::channel::<()>();
        if app
            .run_on_main_thread(move || {
                unsafe { crate::macos_video::detach_child(parent as *mut _, child as *mut _) };
                let _ = tx.send(());
            })
            .is_ok()
        {
            let _ = rx.recv_timeout(std::time::Duration::from_secs(2));
        }
    }

    fn create_mpv_instance() -> Mpv {
        Mpv::with_initializer(|init| {
            #[cfg(not(target_os = "macos"))]
            {
                init.set_property("vo", "gpu-next")?;
                init.set_property("gpu-api", "d3d11")?;
                init.set_property("hwdec", HWDEC_APIS)?;

                init.set_property("d3d11-exclusive-fs", "yes")?;

                init.set_property("target-colorspace-hint", "yes")?;
                init.set_property("icc-profile-auto", false)?;

                init.set_property("video-output-levels", "auto")?;

                // init.set_property("profile", "high-quality")?;

                init.set_property("fullscreen", "yes")?;
            }

            // macOS: mpv renders in its own window (Vulkan via Metal => real
            // HDR/EDR). macos_video.rs glues it under the transparent app window.
            #[cfg(target_os = "macos")]
            {
                init.set_property("vo", "gpu-next")?;
                init.set_property("gpu-api", "vulkan")?;
                init.set_property("gpu-context", "macvk")?;
                init.set_property("hwdec", "videotoolbox")?;
                init.set_property("target-colorspace-hint", "yes")?;
                // The hint defaults to the display's colorspace, which MoltenVK does not report:
                // mpv then stays in SDR. Passing the source one (PQ/HLG) through enables EDR.
                // Ignored if this libmpv does not know the option.
                let _ = init.set_property("target-colorspace-hint-mode", "source");
                init.set_property("icc-profile-auto", false)?;
                init.set_property("video-output-levels", "auto")?;

                // The window is only a background: no chrome, no input, no focus.
                init.set_property("border", false)?;
                init.set_property("title-bar", false)?;
                init.set_property("focus-on", "never")?;
                init.set_property("input-cursor", false)?;
                init.set_property("input-default-bindings", false)?;
                init.set_property("input-vo-keyboard", false)?;
                init.set_property("osc", false)?;
                init.set_property("window-dragging", false)?;
                init.set_property("auto-window-resize", false)?;
                init.set_property("keepaspect-window", false)?;
                init.set_property("macos-menu-shortcuts", false)?;
                init.set_property("audio-display", "no")?;
                init.set_property("force-window", "no")?;
            }

            // Network streams: a bigger buffer rides out the dips of the connection (150 MB is only
            // 15 s of a 4K film), and refilling a few seconds avoids stalling again at once
            init.set_property("demuxer-max-bytes", "400MiB")?;
            init.set_property("cache-pause-wait", "3")?;

            init.set_property("idle", "once")?;
            init.set_property("keep-open", "always")?;
            init.set_property("cursor-autohide", "100")?;
            init.set_property("msg-level", "all=debug")?;
            #[cfg(not(target_os = "macos"))]
            init.set_property("log-file", "./logs/mpv_log.txt")?;
            // macOS: every `stop` recreates mpv, which truncated the log of the video just played
            #[cfg(target_os = "macos")]
            {
                let started = std::time::SystemTime::now()
                    .duration_since(std::time::UNIX_EPOCH)
                    .map(|d| d.as_millis())
                    .unwrap_or_default();
                init.set_property("log-file", format!("./logs/mpv_log_{started}.txt"))?;
            }
            #[cfg(not(target_os = "macos"))]
            {
                init.set_property("force-window", "no")?;   // yes to open new window for MPV
                init.set_property("wid", 0i64)?;
            }
            Ok(())
        }).expect("Failed to initialize MPV")
    }

    fn recreate_mpv_instance(&self) -> Result<(), String> {
        #[cfg(target_os = "macos")]
        self.macos_detach();

        let mut mpv_guard = self.mpv.lock().map_err(|e| e.to_string())?;
        let window_id_guard = self.window_id.lock().map_err(|e| e.to_string())?;
        
        // Create a new instance
        let new_mpv = Self::create_mpv_instance();
        
        // If we have a saved window_id, apply it to the new instance
        if let Some(wid) = *window_id_guard {
            let _ = new_mpv.set_property("wid", wid);
            let _ = new_mpv.set_property("force-window", "yes");
        }

        // A fresh instance knows nothing about the user's audio passthrough preference
        if self.exclusive_audio.load(Ordering::SeqCst) {
            let codecs = self.passthrough_codecs.lock().map_err(|e| e.to_string())?;
            let _ = apply_audio_passthrough(&new_mpv, true, &codecs);
        }

        let old_mpv = mpv_guard.replace(new_mpv);

        // Dropping an Mpv waits for its VO thread to tear down; on macOS that
        // needs the main thread, so it must happen with no lock held.
        drop(mpv_guard);
        drop(window_id_guard);
        drop(old_mpv);

        Ok(())
    }

    fn with_mpv<F, R>(&self, f: F) -> Result<R, String> 
    where
        F: FnOnce(&Mpv) -> Result<R, libmpv2::Error>
    {
        let mpv_guard = self.mpv.lock().map_err(|e| e.to_string())?;
        if let Some(ref mpv) = *mpv_guard {
            f(mpv).map_err(|e| e.to_string())
        } else {
            Err("MPV instance not available".to_string())
        }
    }
}

#[cfg_attr(not(target_os = "macos"), tauri::command)]
#[cfg_attr(target_os = "macos", tauri::command(async))]
pub fn embed_mpv(window: Window, state: State<MpvState>) -> Result<(), String> {
    #[cfg(not(target_os = "macos"))]
    {
        bind_mpv_to_window(&window, &state)
    }
    // On macOS the surface is created once at startup (main thread).
    #[cfg(target_os = "macos")]
    {
        let _ = (&window, &state);
        Ok(())
    }
}

#[cfg_attr(not(target_os = "macos"), tauri::command)]
#[cfg_attr(target_os = "macos", tauri::command(async))]
pub fn play(state: State<MpvState>) -> Result<(), String> {
    state.with_mpv(|mpv| mpv.set_property("pause", false))
}

#[cfg_attr(not(target_os = "macos"), tauri::command)]
#[cfg_attr(target_os = "macos", tauri::command(async))]
pub fn pause(state: State<MpvState>) -> Result<(), String> {
    state.with_mpv(|mpv| mpv.set_property("pause", true))
}

#[cfg_attr(not(target_os = "macos"), tauri::command)]
#[cfg_attr(target_os = "macos", tauri::command(async))]
pub fn toggle_play_pause(state: State<MpvState>) -> Result<(), String> {
    state.with_mpv(|mpv| {
        let is_paused: bool = mpv.get_property("pause")?;
        mpv.set_property("pause", !is_paused)
    })
}

#[cfg_attr(not(target_os = "macos"), tauri::command)]
#[cfg_attr(target_os = "macos", tauri::command(async))]
pub fn stop(state: State<MpvState>) -> Result<(), String> {
    // Stop current playback first.
    // Kept alive on Windows with exclusive audio (see below): `idle=once` makes mpv quit after
    // `stop`, and a dead instance ignores every later `loadfile`.
    #[cfg(target_os = "windows")]
    let keep_instance = state.exclusive_audio.load(Ordering::SeqCst);
    #[cfg(target_os = "windows")]
    if keep_instance {
        let _ = state.with_mpv(|mpv| mpv.set_property("idle", "yes"));
    }
    let _ = state.with_mpv(|mpv| mpv.command("stop", &[]));

    // With exclusive audio the instance is kept: recreating it tears down the audio device and
    // the whole HDMI chain has to lock onto the format again (seconds of silence) on the next
    // playback. Whatever the last file left in the session is put back to its defaults, which is
    // what a fresh instance would have.
    #[cfg(target_os = "windows")]
    if keep_instance {
        return state.with_mpv(reset_session_properties);
    }

    // Recreate the MPV instance to release resources.
    state.recreate_mpv_instance()?;
    
    Ok(())
}

/// Properties a playback can change and that outlive the file, back to a new instance's values.
#[cfg(target_os = "windows")]
fn reset_session_properties(mpv: &Mpv) -> Result<(), libmpv2::Error> {
    mpv.set_property("pause", false)?;
    mpv.set_property("speed", 1.0f64)?;
    mpv.set_property("video-zoom", 0.0f64)?;
    mpv.set_property("audio-delay", 0.0f64)?;
    mpv.set_property("sub-delay", 0.0f64)?;
    mpv.set_property("volume-gain", 0.0f64)?;
    Ok(())
}

#[cfg_attr(not(target_os = "macos"), tauri::command)]
#[cfg_attr(target_os = "macos", tauri::command(async))]
pub fn exit_app(app: AppHandle, state: State<MpvState>) -> Result<(), String> {
    let _ = state.with_mpv(|mpv| mpv.command("quit", &[]));

    app.exit(0);

    Ok(())
}

#[cfg_attr(not(target_os = "macos"), tauri::command)]
#[cfg_attr(target_os = "macos", tauri::command(async))]
pub fn loadfile(state: State<MpvState>, file: String) -> Result<(), String> {
    use std::path::PathBuf;

    let pathbuf = PathBuf::from(&file);
    if !pathbuf.exists() {
        return Err(format!("File does not exist: {}", file));
    }

    let path_str = pathbuf.to_str().ok_or("Invalid path string")?.replace('\\', "/");
    let escaped_path = format!("\"{}\"", path_str);

    let result = state.with_mpv(|mpv| {
        mpv.command("loadfile", &[escaped_path.as_str(), "replace"])
    });
    #[cfg(target_os = "macos")]
    state.macos_watch();
    result
}

#[cfg_attr(not(target_os = "macos"), tauri::command)]
#[cfg_attr(target_os = "macos", tauri::command(async))]
pub fn load_url(
    state: State<MpvState>,
    url: String,
    gain_db: Option<f64>,
    audio_only: Option<bool>,
    decode: Option<bool>,
    start: Option<f64>,
    end: Option<f64>,
) -> Result<(), String> {
    let target = load_target(&url)?;
    let options = format!("{}{}", gain_option(gain_db), segment_options(start, end));

    // With `decode`, nothing goes bit for bit to the receiver: it is background sound, and only
    // decoded sound can have the feedback sounds mixed in. Set on every load so it never leaks
    let exclusive = state.exclusive_audio.load(Ordering::SeqCst);
    let passthrough = match decode.unwrap_or(false) {
        true => String::new(),
        false => state.passthrough_codecs.lock().map_err(|e| e.to_string())?.clone(),
    };

    let result = state.with_mpv(|mpv| {
        if exclusive {
            mpv.set_property("audio-spdif", passthrough.as_str())?;
        }
        // The end of a file stops there: only `queue_next` lets mpv go on by itself
        mpv.set_property("keep-open", "always")?;
        // Only the sound of a video (the theme video of the details, whose picture is drawn by the
        // webview). Set on every load so it never leaks into the next file
        mpv.set_property("vid", if audio_only.unwrap_or(false) { "no" } else { "auto" })?;
        mpv.command("loadfile", &[target.as_str(), "replace", "-1", options.as_str()])
    });
    #[cfg(target_os = "macos")]
    state.macos_watch();
    result
}

/// Plays only the part of the file between `start` and `end` (seconds of the file): a chapter.
/// They go with the file, like the gain, so they never leak into the next one.
fn segment_options(start: Option<f64>, end: Option<f64>) -> String {
    let mut options = String::new();
    if let Some(start) = start.filter(|start| *start > 0.0) {
        options.push_str(&format!(",start={start}"));
    }
    if let Some(end) = end.filter(|end| *end > 0.0) {
        options.push_str(&format!(",end={end}"));
    }
    options
}

/// A stream of the server, or a downloaded file (mpv splits its arguments by spaces: quoted)
fn load_target(url: &str) -> Result<String, String> {
    if url.starts_with("http://") || url.starts_with("https://") {
        Ok(url.to_string())
    } else if std::path::Path::new(url).is_absolute() && std::path::Path::new(url).is_file() {
        Ok(quote_mpv_arg(url))
    } else {
        Err("Invalid URL: neither an address nor a file".to_string())
    }
}

/// Fixed gain on top of the volume slider, used to even out the loudness of the songs. It goes with
/// the file, so it never leaks into another one, and it only affects decoded audio: a passthrough
/// bitstream is never modified.
fn gain_option(gain_db: Option<f64>) -> String {
    format!("volume-gain={}", gain_db.unwrap_or(0.0).clamp(-40.0, 0.0))
}

/// Leaves ready what follows the current file, so mpv goes on to it without a gap: it keeps the
/// audio device open between files of the same format. Without `url` nothing follows.
///
/// @returns false, changing nothing, when mpv has already moved on to the previous one
#[cfg_attr(not(target_os = "macos"), tauri::command)]
#[cfg_attr(target_os = "macos", tauri::command(async))]
pub fn queue_next(state: State<MpvState>, url: Option<String>, gain_db: Option<f64>) -> Result<bool, String> {
    let target = url.as_deref().map(load_target).transpose()?;
    let options = gain_option(gain_db);
    state.with_mpv(|mpv| {
        if mpv.get_property::<i64>("playlist-pos").unwrap_or(-1) != 0 {
            return Ok(false);
        }
        mpv.command("playlist-clear", &[])?;
        let Some(target) = &target else {
            mpv.set_property("keep-open", "always")?;
            return Ok(true);
        };
        mpv.set_property("gapless-audio", "weak")?;
        // Opens it before the current one ends, so a slow server does not leave a gap
        mpv.set_property("prefetch-playlist", "yes")?;
        mpv.set_property("keep-open", "yes")?;
        mpv.command("loadfile", &[target.as_str(), "append", "-1", options.as_str()])?;
        Ok(true)
    })
}

/// To call once mpv has moved on: drops the previous entry, so the current one is the only one.
#[cfg_attr(not(target_os = "macos"), tauri::command)]
#[cfg_attr(target_os = "macos", tauri::command(async))]
pub fn keep_current_only(state: State<MpvState>) -> Result<(), String> {
    state.with_mpv(|mpv| {
        mpv.command("playlist-clear", &[])?;
        mpv.set_property("keep-open", "always")
    })
}

#[cfg_attr(not(target_os = "macos"), tauri::command)]
#[cfg_attr(target_os = "macos", tauri::command(async))]
pub fn get_position(state: State<MpvState>) -> Result<f64, String> {
    state.with_mpv(|mpv| mpv.get_property("time-pos"))
}

#[cfg_attr(not(target_os = "macos"), tauri::command)]
#[cfg_attr(target_os = "macos", tauri::command(async))]
pub fn set_position(state: State<MpvState>, position: f64) -> Result<(), String> {
    state.with_mpv(|mpv| mpv.set_property("time-pos", position))
}

/// Seeks to the keyframe nearest to `position`. Used to resume: an exact seek has to download
/// and decode everything from the previous keyframe up to the position (seconds on a 4K stream).
#[cfg_attr(not(target_os = "macos"), tauri::command)]
#[cfg_attr(target_os = "macos", tauri::command(async))]
pub fn seek_keyframe(state: State<MpvState>, position: f64) -> Result<(), String> {
    let target = position.to_string();
    state.with_mpv(|mpv| mpv.command("seek", &[target.as_str(), "absolute+keyframes"]))
}

#[cfg_attr(not(target_os = "macos"), tauri::command)]
#[cfg_attr(target_os = "macos", tauri::command(async))]
pub fn get_duration(state: State<MpvState>) -> Result<f64, String> {
    state.with_mpv(|mpv| mpv.get_property("duration"))
}

#[cfg_attr(not(target_os = "macos"), tauri::command)]
#[cfg_attr(target_os = "macos", tauri::command(async))]
pub fn get_playback_status(state: State<MpvState>) -> Result<PlaybackStatus, String> {
    state.with_mpv(|mpv| {
        Ok(PlaybackStatus {
            position: mpv.get_property("time-pos").ok(),
            duration: mpv.get_property("duration").ok(),
            paused_for_cache: mpv.get_property("paused-for-cache").unwrap_or(false),
            seeking: mpv.get_property("seeking").unwrap_or(false),
            idle_active: mpv.get_property("idle-active").unwrap_or(false),
            eof_reached: mpv.get_property("eof-reached").unwrap_or(false),
            playlist_pos: mpv.get_property("playlist-pos").ok(),
            cache_duration: mpv.get_property("demuxer-cache-duration").ok(),
            dropped_frames: mpv.get_property::<i64>("decoder-frame-drop-count").unwrap_or(0)
                + mpv.get_property::<i64>("frame-drop-count").unwrap_or(0),
        })
    })
}

#[cfg_attr(not(target_os = "macos"), tauri::command)]
#[cfg_attr(target_os = "macos", tauri::command(async))]
pub fn set_volume(state: State<MpvState>, volume: f64) -> Result<(), String> {
    state.with_mpv(|mpv| mpv.set_property("volume", volume))
}

#[cfg_attr(not(target_os = "macos"), tauri::command)]
#[cfg_attr(target_os = "macos", tauri::command(async))]
pub fn get_volume(state: State<MpvState>) -> Result<f64, String> {
    state.with_mpv(|mpv| mpv.get_property("volume"))
}

/// Set audio track. Incoming track_id is an ffprobe stream index.
/// We map it to mpv `track-list/N/id` through `track-list/N/ff-index`.
#[cfg_attr(not(target_os = "macos"), tauri::command)]
#[cfg_attr(target_os = "macos", tauri::command(async))]
pub fn set_audio_track(state: State<MpvState>, track_id: i64) -> Result<(), String> {
    state.with_mpv(|mpv| {
        // Stream 0 is a valid audio track (files without a video stream first, like some extras):
        // only a negative id turns the audio off
        let resolved_track_id = if track_id < 0 {
            track_id
        } else {
            map_ff_index_to_mpv_track_id(mpv, "audio", track_id)?
        };

        mpv.set_property("aid", resolved_track_id)
    })
}

/// Set subtitle track. Incoming track_id is an ffprobe stream index.
/// We map it to mpv `track-list/N/id` through `track-list/N/ff-index`.
#[cfg_attr(not(target_os = "macos"), tauri::command)]
#[cfg_attr(target_os = "macos", tauri::command(async))]
pub fn set_subtitle_track(state: State<MpvState>, track_id: i64) -> Result<(), String> {
    state.with_mpv(|mpv| {
        let resolved_track_id = if track_id <= 0 {
            track_id
        } else {
            map_ff_index_to_mpv_track_id(mpv, "sub", track_id)?
        };

        mpv.set_property("sid", resolved_track_id)
    })
}

/// Quotes an argument of an mpv command string: libmpv2 joins the arguments with spaces.
fn quote_mpv_arg(value: &str) -> String {
    format!("\"{}\"", value.replace('\\', "\\\\").replace('"', "\\\""))
}

/// mpv id of the last subtitle track loaded from `url` with sub-add.
fn find_external_subtitle_id(mpv: &Mpv, url: &str) -> Result<Option<i64>, libmpv2::Error> {
    let track_list: MpvNode = mpv.get_property("track-list")?;
    let mut found = None;

    for track in track_list.array().into_iter().flatten() {
        let Some(fields) = track.map() else {
            continue;
        };
        let mut is_sub = false;
        let mut filename = None;
        let mut id = None;

        for (key, value) in fields {
            match key.as_str() {
                "type" => is_sub = value.str() == Some("sub"),
                "external-filename" => filename = value.str().map(ToOwned::to_owned),
                "id" => id = value.i64(),
                _ => {}
            }
        }

        if is_sub && filename.as_deref() == Some(url) {
            found = id.max(found);
        }
    }

    Ok(found)
}

/// Adds a subtitle file next to the video (served by the server) to the playing file, without
/// selecting it. Returns its mpv track id, for `set_external_subtitle_track`, or None when mpv
/// could not read it. mpv drops these tracks on every load, so it is called after each one.
#[cfg_attr(not(target_os = "macos"), tauri::command)]
#[cfg_attr(target_os = "macos", tauri::command(async))]
pub fn add_external_subtitle(
    state: State<MpvState>,
    url: String,
    title: Option<String>,
    language: Option<String>,
) -> Result<Option<i64>, String> {
    let remote = url.starts_with("http://") || url.starts_with("https://");
    if !remote && !std::path::Path::new(&url).is_file() {
        return Err("Invalid URL: must start with http:// or https://".to_string());
    }

    let args = [
        quote_mpv_arg(&url),
        "auto".to_string(),
        quote_mpv_arg(title.as_deref().unwrap_or("")),
        quote_mpv_arg(language.as_deref().unwrap_or("")),
    ];
    let arg_refs: Vec<&str> = args.iter().map(String::as_str).collect();

    state.with_mpv(|mpv| {
        mpv.command("sub-add", &arg_refs)?;
        find_external_subtitle_id(mpv, &url)
    })
}

/// Selects a subtitle track added with `add_external_subtitle`, by its mpv id.
#[cfg_attr(not(target_os = "macos"), tauri::command)]
#[cfg_attr(target_os = "macos", tauri::command(async))]
pub fn set_external_subtitle_track(state: State<MpvState>, mpv_id: i64) -> Result<(), String> {
    state.with_mpv(|mpv| mpv.set_property("sid", mpv_id))
}

/// Set zoom level. 0 = no zoom, positive values zoom in, negative values zoom out.
#[cfg_attr(not(target_os = "macos"), tauri::command)]
#[cfg_attr(target_os = "macos", tauri::command(async))]
pub fn set_zoom(state: State<MpvState>, zoom_level: f64) -> Result<(), String> {
    state.with_mpv(|mpv| mpv.set_property("video-zoom", zoom_level))
}

/// Playback speed (1.0 is normal). The pitch is kept: used to sync lyrics at a slower pace.
#[cfg_attr(not(target_os = "macos"), tauri::command)]
#[cfg_attr(target_os = "macos", tauri::command(async))]
pub fn set_speed(state: State<MpvState>, speed: f64) -> Result<(), String> {
    let speed = speed.clamp(0.25, 2.0);
    state.with_mpv(|mpv| mpv.set_property("speed", speed))
}

#[cfg_attr(not(target_os = "macos"), tauri::command)]
#[cfg_attr(target_os = "macos", tauri::command(async))]
pub fn set_audio_delay(state: State<MpvState>, delay: f64) -> Result<(), String> {
    state.with_mpv(|mpv| mpv.set_property("audio-delay", delay))
}

#[cfg_attr(not(target_os = "macos"), tauri::command)]
#[cfg_attr(target_os = "macos", tauri::command(async))]
pub fn set_subtitle_delay(state: State<MpvState>, delay: f64) -> Result<(), String> {
    state.with_mpv(|mpv| mpv.set_property("sub-delay", delay))
}

#[cfg_attr(not(target_os = "macos"), tauri::command)]
#[cfg_attr(target_os = "macos", tauri::command(async))]
pub fn set_subtitle_font_size(state: State<MpvState>, size: f64) -> Result<(), String> {
    state.with_mpv(|mpv| mpv.set_property("sub-font-size", size))
}

#[cfg_attr(not(target_os = "macos"), tauri::command)]
#[cfg_attr(target_os = "macos", tauri::command(async))]
pub fn set_subtitle_color(state: State<MpvState>, color: String) -> Result<(), String> {
    state.with_mpv(|mpv| mpv.set_property("sub-color", color.as_str()))
}

#[cfg_attr(not(target_os = "macos"), tauri::command)]
#[cfg_attr(target_os = "macos", tauri::command(async))]
pub fn set_subtitle_border_size(state: State<MpvState>, size: f64) -> Result<(), String> {
    state.with_mpv(|mpv| mpv.set_property("sub-border-size", size))
}

#[cfg_attr(not(target_os = "macos"), tauri::command)]
#[cfg_attr(target_os = "macos", tauri::command(async))]
pub fn set_subtitle_shadow_offset(state: State<MpvState>, offset: f64) -> Result<(), String> {
    state.with_mpv(|mpv| mpv.set_property("sub-shadow-offset", offset))
}

#[cfg_attr(not(target_os = "macos"), tauri::command)]
#[cfg_attr(target_os = "macos", tauri::command(async))]
pub fn set_subtitle_position(state: State<MpvState>, position: i64) -> Result<(), String> {
    state.with_mpv(|mpv| mpv.set_property("sub-pos", position))
}

// ─── Video ───────────────────────────────────────────────────────────────────

/// Toggles hardware-accelerated decoding. When enabled, uses `HWDEC_APIS`.
#[cfg_attr(not(target_os = "macos"), tauri::command)]
#[cfg_attr(target_os = "macos", tauri::command(async))]
pub fn set_hwdec(state: State<MpvState>, enabled: bool) -> Result<(), String> {
    state.with_mpv(|mpv| {
        mpv.set_property("hwdec", if enabled { HWDEC_APIS } else { "no" })
    })
}

// ─── Audio ───────────────────────────────────────────────────────────────────

/// Normalizes multichannel audio when downmixing to stereo,
/// preventing volume spikes on surround content.
#[cfg_attr(not(target_os = "macos"), tauri::command)]
#[cfg_attr(target_os = "macos", tauri::command(async))]
pub fn set_audio_normalize(state: State<MpvState>, enabled: bool) -> Result<(), String> {
    state.with_mpv(|mpv| {
        mpv.set_property("audio-normalize-downmix", enabled)
    })
}

/// Enables S/PDIF passthrough for lossless and lossy surround formats
/// (AC3, DTS, E-AC3, DTS-HD MA, TrueHD). When disabled, MPV decodes internally.
#[cfg_attr(not(target_os = "macos"), tauri::command)]
#[cfg_attr(target_os = "macos", tauri::command(async))]
pub fn set_audio_exclusive(
    state: State<MpvState>,
    enabled: bool,
    codecs: Option<Vec<String>>,
) -> Result<(), String> {
    let list = match codecs {
        Some(codecs) => codecs
            .iter()
            .map(String::as_str)
            .filter(|codec| PASSTHROUGH_CODECS.split(',').any(|known| known == *codec))
            .collect::<Vec<_>>()
            .join(","),
        None => PASSTHROUGH_CODECS.to_string(),
    };
    state.exclusive_audio.store(enabled, Ordering::SeqCst);
    // Released before using mpv: recreating the instance locks them in the opposite order
    *state.passthrough_codecs.lock().map_err(|e| e.to_string())? = list.clone();
    state.with_mpv(|mpv| apply_audio_passthrough(mpv, enabled, &list))
}

/// Decodes the sound of what is loaded, instead of sending it bit for bit to the receiver, or goes
/// back to it. A bitstream cannot be slowed down: mpv repeats packets and the receiver goes silent.
#[cfg_attr(not(target_os = "macos"), tauri::command)]
#[cfg_attr(target_os = "macos", tauri::command(async))]
pub fn set_audio_decoded(state: State<MpvState>, decoded: bool) -> Result<(), String> {
    if !state.exclusive_audio.load(Ordering::SeqCst) {
        return Ok(());
    }
    let list = state.passthrough_codecs.lock().map_err(|e| e.to_string())?.clone();
    state.with_mpv(|mpv| {
        mpv.set_property("audio-spdif", if decoded { "" } else { list.as_str() })?;

        // The decoder is chosen when the track is selected: again, only if it would be another one
        let (Ok(track), Ok(codec)) =
            (mpv.get_property::<i64>("aid"), mpv.get_property::<String>("audio-codec-name"))
        else {
            return Ok(());
        };
        let passes = list
            .split(',')
            .any(|known| known == codec || (known == "dts-hd" && codec == "dts"));
        if passes {
            mpv.set_property("aid", "no")?;
            mpv.set_property("aid", track)?;
        }
        Ok(())
    })
}

/// Keeps sending silence to the audio device while paused, so a receiver can lock onto the format
/// during the pause that precedes playback.
#[cfg_attr(not(target_os = "macos"), tauri::command)]
#[cfg_attr(target_os = "macos", tauri::command(async))]
pub fn set_audio_stream_silence(state: State<MpvState>, enabled: bool) -> Result<(), String> {
    state.with_mpv(|mpv| mpv.set_property("audio-stream-silence", enabled))
}

/// Opens the audio device once, with a silent source, and leaves it open. The first exclusive open
/// of the session is the slow one (over a second of `AUDCLNT_E_DEVICE_IN_USE` while the driver
/// lets go of the device); later format changes reopen it in milliseconds. Doing it at startup
/// keeps that cost out of the first song.
#[tauri::command]
pub async fn warm_audio_device(state: State<'_, MpvState>) -> Result<(), String> {
    open_audio_device(&state)
}

/// Opens the device in PCM (also when it was left open in a passthrough format) and leaves it open.
fn open_audio_device(state: &MpvState) -> Result<(), String> {
    #[cfg(target_os = "windows")]
    {
        const SOURCE: &str = "av://lavfi:anullsrc=r=48000:cl=stereo";
        if !state.exclusive_audio.load(Ordering::SeqCst) {
            return Ok(());
        }
        // Never get in the way of something already playing (or already warmed up)
        let idle: bool = state.with_mpv(|mpv| mpv.get_property("idle-active")).unwrap_or(false);
        if !idle {
            return Ok(());
        }
        state.with_mpv(|mpv| {
            mpv.set_property("pause", true)?;
            mpv.set_property("audio-stream-silence", "yes")?;
            mpv.set_property("idle", "yes")?;
            mpv.command("loadfile", &[SOURCE, "replace"])
        })?;
        for _ in 0..40 {
            std::thread::sleep(std::time::Duration::from_millis(100));
            // A real song replaced the silent source: leave it alone
            let path: String = state.with_mpv(|mpv| mpv.get_property("path")).unwrap_or_default();
            if path != SOURCE {
                return Ok(());
            }
            // Until it has been reopened, the format is still the previous one
            if state
                .with_mpv(|mpv| mpv.get_property::<String>("audio-out-params/format"))
                .is_ok_and(|format| !format.starts_with("spdif"))
            {
                break;
            }
        }
        let path: String = state.with_mpv(|mpv| mpv.get_property("path")).unwrap_or_default();
        if path == SOURCE {
            // The idle loop keeps the device open (patch 0002)
            let _ = state.with_mpv(|mpv| mpv.command("stop", &[]));
            return state.with_mpv(reset_session_properties);
        }
    }
    #[cfg(not(target_os = "windows"))]
    let _ = &state;
    Ok(())
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct UiSound {
    /// False when mpv cannot play it: it does not hold the device, or it is in a passthrough format
    pub played: bool,
    /// The device was reopened in PCM: the next playback has to warm the receiver up again
    pub changed_format: bool,
}

/// Plays a feedback sound of the interface through mpv: with exclusive audio nothing else can be
/// heard. It is mixed into what is playing, without touching it. `volume`: 1 is that of its file.
#[tauri::command(async)]
pub fn play_ui_sound(state: State<'_, MpvState>, sound: String, volume: f64) -> Result<UiSound, String> {
    let mut result = UiSound { played: false, changed_format: false };
    if !cfg!(target_os = "windows") || !state.exclusive_audio.load(Ordering::SeqCst) {
        return Ok(result);
    }

    // The device stays in the passthrough format of what was played last, where nothing can be
    // mixed: with nothing loaded, it goes back to PCM. Paused means a playback is being prepared
    let left_in_passthrough = state.with_mpv(|mpv| {
        Ok(mpv.get_property("idle-active").unwrap_or(false)
            && !mpv.get_property("pause").unwrap_or(false)
            && mpv
                .get_property::<String>("audio-out-params/format")
                .is_ok_and(|format| format.starts_with("spdif")))
    })?;
    if left_in_passthrough {
        open_audio_device(&state)?;
        result.changed_format = true;
    }

    let target = quote_mpv_arg(&ui_sound::file(&sound)?.to_string_lossy());
    let rate = ui_sound::RATE.to_string();
    let gain = volume.clamp(0.0, 4.0).to_string();
    result.played = state
        .with_mpv(|mpv| mpv.command("ao-overlay", &[target.as_str(), rate.as_str(), gain.as_str()]))
        .is_ok();
    Ok(result)
}

/// Forces the PCM sample rate (0 = each file's own). It does not apply to passthrough.
#[cfg_attr(not(target_os = "macos"), tauri::command)]
#[cfg_attr(target_os = "macos", tauri::command(async))]
pub fn set_audio_samplerate(state: State<MpvState>, rate: i64) -> Result<(), String> {
    state.with_mpv(|mpv| mpv.set_property("audio-samplerate", rate))
}

#[cfg_attr(not(target_os = "macos"), tauri::command)]
#[cfg_attr(target_os = "macos", tauri::command(async))]
pub fn is_paused(state: State<MpvState>) -> Result<bool, String> {
    state.with_mpv(|mpv| mpv.get_property("pause"))
}

/// mpv id of the audio track that is playing.
#[cfg_attr(not(target_os = "macos"), tauri::command)]
#[cfg_attr(target_os = "macos", tauri::command(async))]
pub fn get_audio_track(state: State<MpvState>) -> Result<i64, String> {
    state.with_mpv(|mpv| mpv.get_property("aid"))
}

/// What is sent to the audio device: format (e.g. "spdif-truehd"), sample rate and channels.
#[cfg_attr(not(target_os = "macos"), tauri::command)]
#[cfg_attr(target_os = "macos", tauri::command(async))]
pub fn get_audio_output_format(state: State<MpvState>) -> Result<String, String> {
    state.with_mpv(|mpv| {
        let format: String = mpv.get_property("audio-out-params/format")?;
        let rate: i64 = mpv.get_property("audio-out-params/samplerate")?;
        let channels: i64 = mpv.get_property("audio-out-params/channel-count")?;
        Ok(format!("{format}/{rate}/{channels}"))
    })
}

/// Codecs sent bit-for-bit to the receiver. TrueHD carries Dolby Atmos (MAT), E-AC-3 carries
/// Dolby Digital Plus/Atmos (JOC) and DTS-HD also covers DTS:X. `dts-hd` implies the DTS core.
const PASSTHROUGH_CODECS: &str = "ac3,eac3,dts,dts-hd,truehd";

fn apply_audio_passthrough(
    mpv: &Mpv,
    enabled: bool,
    codecs: &str,
) -> Result<(), libmpv2::Error> {
    // Passthrough needs exclusive access to the device (WASAPI exclusive / CoreAudio hog mode),
    // and must not be combined with audio filters that would force a decode.
    mpv.set_property("audio-exclusive", enabled)?;
    mpv.set_property("audio-spdif", if enabled { codecs } else { "" })?;
    // Keeps the stream fed with silence while paused/seeking so the receiver doesn't drop the
    // decoder connection (audio cut-outs after pause/seek).
    mpv.set_property("audio-stream-silence", if enabled { "yes" } else { "no" })?;
    if enabled {
        mpv.set_property("af", "")?;
    }
    Ok(())
}

// ─── Subtitles ───────────────────────────────────────────────────────────────

/// Sets subtitle text color using a predefined palette.
/// Colors are expressed as RGBA hex strings (`#RRGGBBAA`).
#[cfg_attr(not(target_os = "macos"), tauri::command)]
#[cfg_attr(target_os = "macos", tauri::command(async))]
pub fn set_subtitle_color_preset(state: State<MpvState>, color: SubtitleColor) -> Result<(), String> {
    let hex = match color {
        SubtitleColor::White   => "#FFFFFFFF",
        SubtitleColor::Yellow  => "#FFFF00FF",
        SubtitleColor::Black   => "#000000FF",
        SubtitleColor::Cyan    => "#00FFFFFF",
        SubtitleColor::Blue    => "#0000FFFF",
        SubtitleColor::Green   => "#00FF00FF",
        SubtitleColor::Magenta => "#FF00FFFF",
        SubtitleColor::Red     => "#FF0000FF",
        SubtitleColor::Gray    => "#808080FF",
        SubtitleColor::Orange  => "#FF8000FF",
        SubtitleColor::Gold    => "#FFD700FF",
        SubtitleColor::Pink    => "#FF69B4FF",
    };
    state.with_mpv(|mpv| mpv.set_property("sub-color", hex))
}

/// Maps a named size preset to a concrete `sub-font-size` value.
/// Values are tuned for a typical 1080p/4K living-room viewing distance.
#[cfg_attr(not(target_os = "macos"), tauri::command)]
#[cfg_attr(target_os = "macos", tauri::command(async))]
pub fn set_subtitle_size_preset(state: State<MpvState>, size: SubtitleSize) -> Result<(), String> {
    let value: f64 = match size {
        SubtitleSize::Tiny   => 18.0,
        SubtitleSize::Small  => 28.0,
        SubtitleSize::Normal => 40.0,
        SubtitleSize::Large  => 55.0,
        SubtitleSize::Huge   => 72.0,
    };
    state.with_mpv(|mpv| mpv.set_property("sub-font-size", value))
}

/// Positions subtitles using a combination of `sub-pos` (vertical %, 0 = top),
/// `sub-align-x` (horizontal alignment), and `sub-align-y` (vertical anchor).
///
/// `sub-pos` also shifts ASS lines placed by the file's own styles (song translations ended up on
/// top of the on-screen lyrics), so at the bottom it stays at 100 and the gap from the edge comes
/// from `sub-margin-y`, which only affects plain text subtitles. 34 is mpv's default margin.
#[cfg_attr(not(target_os = "macos"), tauri::command)]
#[cfg_attr(target_os = "macos", tauri::command(async))]
pub fn set_subtitle_position_preset(state: State<MpvState>, position: SubtitlePosition) -> Result<(), String> {
    state.with_mpv(|mpv| {
        let (pos, margin_y, align_x, align_y) = match position {
            SubtitlePosition::BottomLeft   => (100i64, 67i64, "left",   "bottom"),
            SubtitlePosition::BottomCenter => (100i64, 67i64, "center", "bottom"),
            SubtitlePosition::BottomRight  => (100i64, 67i64, "right",  "bottom"),
            SubtitlePosition::TopLeft      => (5i64,   34i64, "left",   "top"),
            SubtitlePosition::TopCenter    => (5i64,   34i64, "center", "top"),
            SubtitlePosition::TopRight     => (5i64,   34i64, "right",  "top"),
        };
        mpv.set_property("sub-pos", pos)?;
        mpv.set_property("sub-margin-y", margin_y)?;
        mpv.set_property("sub-align-x", align_x)?;
        mpv.set_property("sub-align-y", align_y)
    })
}
