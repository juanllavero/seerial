# Releases and auto-update

Every push to `main` runs `.github/workflows/release.yml`, which builds and publishes **only the apps that changed** since their last release.

| App | Platforms | Update |
|---|---|---|
| Server + web (Electron) | Windows (NSIS), macOS arm64 (dmg/zip), Linux (AppImage) | Downloaded in the background; an admin installs it from the web (floating "Update ready" button) and the server restarts. With *Settings → Server → General → Update automatically* it is installed after the scheduled library scan. *Search for updates* checks right away |
| HTPC (`apps/desktop`, Tauri) | Windows (NSIS), macOS arm64 (app/dmg) | Checked at startup only: downloaded and installed before the app opens, then it restarts |

Both apps show their version in their settings (web: *Server → General*; HTPC: last section, *About*).

## Platforms

Each app is built for the platforms in its repository variable (*Settings → Secrets and variables → Actions → Variables*), comma separated `windows`, `macos`, `linux`:

| Variable | Default |
|---|---|
| `SERVER_PLATFORMS` | `windows` |
| `DESKTOP_PLATFORMS` (HTPC) | `windows,macos` |

A manual run (*Actions → Release → Run workflow*) can override both with the `platforms` input.

- **macOS** does not need a Mac: it is built on GitHub's macOS runners (Apple silicon, free for public repositories). Set `SERVER_PLATFORMS=windows,macos` to publish the server for macOS too (its packaging is ready but untested on a Mac).
- **Linux** (server only, AppImage) is ready but announced as "coming soon"; the HTPC has no Linux build yet.
- If one platform fails, nothing of that app is published (so the next push retries all of them).

## What each installer needs on the user's machine

Checked on a clean install (`pnpm install --frozen-lockfile` as in CI) and running the packaged server with an empty profile: database, bcrypt, sharp, ffmpeg/ffprobe, yt-dlp, the web and a library scan work.

- **Server:** nothing. It ships ffmpeg, ffprobe, sharp/libvips, SQLite and the web; yt-dlp is downloaded on first start. The TMDB key is entered from the web (not shipped).
- **HTPC, Windows:** WebView2 (preinstalled on Windows 11; the installer downloads it otherwise) and a GPU driver with Vulkan (`vulkan-1.dll`, installed by any NVIDIA/AMD/Intel driver): libmpv links it even though playback uses Direct3D 11. Without it (e.g. a VM with the basic display adapter) the app does not start. The C runtime is linked statically.
- **HTPC, macOS:** Apple silicon and macOS 15+ (libmpv and its dylibs come from Homebrew's macOS 15 bottles and are shipped inside the app).
- **Build scripts:** every dependency with an install script must be listed in `allowBuilds` (`pnpm-workspace.yaml`) with `true` or `false`: pnpm 11 stops the install otherwise (`ERR_PNPM_IGNORED_BUILDS`), and `ffmpeg-static` needs it to download ffmpeg.

The download page (seerial.es, repository `seerial-landing-page`) reads these releases from the GitHub API: each platform links to the newest release that has its installer, and shows "Coming soon" until there is one. After publishing, the workflow calls `https://www.seerial.es/api/revalidate` (`.github/scripts/refresh-landing.mjs`) so the page shows the new version right away; it needs the repository secret `LANDING_REVALIDATE_SECRET` with the same value as `REVALIDATE_SECRET` in the Vercel project. Without it the page still refreshes by itself, at most 10 minutes later (on the first visit after that time).

## How a release is decided

`.github/scripts/release-info.mjs`:

- **Changed?** `git diff <last tag>..HEAD` over the paths the app is built from (server: `apps/server`, `apps/web`, `libs`; desktop: `apps/desktop`, `libs`; both: root `package.json`, `pnpm-lock.yaml`). Markdown and tests are ignored. Comparing with the last *release tag* (not the previous push) means a failed run is retried on the next push.
- **Version:** `MAJOR.MINOR` from `apps/server/package.json` / `apps/desktop/src-tauri/tauri.conf.json` (bump by hand when you want) + `PATCH` = number of commits. Always grows, no manual bumps.
- **Notes (changelog):** commit subjects since the last release of that app (repeated subjects once), plus a link comparing both versions. Write meaningful commit subjects: they are what users read in the apps and on the website.
- Force a release without changes: *Actions → Release → Run workflow* with `force = server,desktop`.

## Where it is published

`.github/scripts/publish-release.mjs`:

- `server-vX.Y.Z` / `desktop-vX.Y.Z`: one prerelease ("beta") per version with the installers (history and manual downloads). HTPC files are named `seerial-htpc-*`.
- `server-channel` / `desktop-channel`: fixed releases the installed apps poll. They only hold the manifests (`latest*.yml` for electron-updater, `latest.json` for the Tauri updater), pointing at the versioned release. **Do not delete them.**

## Native libraries (libmpv)

The desktop app ships its own libmpv: users do not need mpv installed.

- **Windows:** `apps/desktop/scripts/fetch-libmpv-windows.ps1` downloads Seerial's own patched build (asset `mpv-dev-x86_64-*.7z` of the release tagged `libmpv-patched` in this repository; `-Stock` takes the unpatched shinchiro build instead) and creates `src-tauri/lib/mpv.dll` (shipped next to the .exe) + `mpv.lib` (link time only). Needs the MSVC build tools and 7-Zip.
- **macOS:** `pnpm --dir apps/desktop bundle:libmpv:mac` (needs `brew install mpv`) copies libmpv and its ~50 dylibs into `src-tauri/lib/macos`, rewritten to load from `Contents/Frameworks`, plus MoltenVK and its Vulkan ICD manifest (`main.rs` points `VK_DRIVER_FILES` at it). The app is ad-hoc signed without hardened runtime (required to load ad-hoc signed dylibs) and needs macOS 15+.
- `pnpm --dir apps/desktop dev:app` / `build:app` use the bundled libmpv when present (dev falls back to Homebrew).

## No Apple Developer account

Both macOS apps are ad-hoc signed and not notarized:

- **First install:** after copying the app to Applications, open it once with right click → *Open* (or *System Settings → Privacy & Security → Open anyway*). If macOS says it is damaged: `xattr -cr "/Applications/<App>.app"`.
- **Updates** are not affected: files downloaded by the apps themselves are not quarantined. The server replaces its own `.app` with a small script (Squirrel.Mac, electron-updater's macOS installer, only accepts Developer ID signed apps).

## One-time setup

1. Repository secret `TAURI_SIGNING_PRIVATE_KEY` (content of `~/.tauri/seerial-desktop.key`). The key has no password, so the workflow passes an empty one (GitHub does not allow empty secrets: a `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` secret is ignored). Its public half is `plugins.updater.pubkey` in `tauri.conf.json`. Losing the key means installed HTPC apps can no longer update: keep a backup.
2. `pnpm-lock.yaml` must be committed (CI installs with `--frozen-lockfile`).
3. *Settings → Actions → General → Workflow permissions*: read and write (the workflow also declares `contents: write`).
4. Install each app once by hand from its `*-vX.Y.Z` release; from then on they update themselves.
