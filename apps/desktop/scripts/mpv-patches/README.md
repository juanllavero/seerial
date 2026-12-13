# Patched libmpv (Windows)

Seerial ships its own libmpv for Windows: the stock shinchiro build plus these patches, so the
receiver never loses the stream with exclusive audio / S/PDIF passthrough.

| Patch | What it does |
|---|---|
| `0001-spdif-filler-bursts` | Sends IEC 61937 null/pause bursts while paused or seeking (`--audio-stream-silence`), so the receiver keeps its decoder locked. Tunable with `MPV_SPDIF_FILLER` (`null`/`pause`/`off`) and `MPV_SPDIF_FILLER_MS`. |
| `0002-keep-ao-while-idle` | Keeps the audio device open between songs (idle loop resets the AO instead of closing it). |
| `0003-pcm-noise-filler` | Fills PCM padding with very low noise (default -84 dBFS, `MPV_PCM_NOISE_DB`, `off` disables) because a receiver treats pure zeros as "no signal". |
| `0004-mix-sound` | Adds `ao-overlay`, which mixes a short sound on top of the PCM output without touching playback: the feedback sounds of the app, the only ones that can be heard with exclusive audio. Not possible with passthrough. |

## Where the build comes from

Releases do not compile anything: `fetch-libmpv-windows.ps1` downloads the asset
`mpv-dev-x86_64-*.7z` of the GitHub release tagged `libmpv-patched` (a pre-release, it must be
published, not a draft). `-Stock` downloads the unpatched shinchiro build instead.

## Rebuilding (new mpv version or changed patches)

Needs Docker Desktop. The first run builds the whole toolchain (hours); later ones only recompile
mpv (minutes) because the build lives in the Docker volume `mpvbuild`.

```powershell
pwsh apps/desktop/scripts/build-libmpv-local.ps1 -WorkDir 'F:\MPV Build' -Install
```

The result is `F:\MPV Build\out\mpv-dev-x86_64-<date>-git-<hash>.7z`; `-Install` also puts it in
`src-tauri/lib`. Then publish it: replace the asset of the `libmpv-patched` release (delete the old
`.7z`, upload the new one; keep only one `mpv-dev-x86_64-*.7z`).

If a patch stops applying after updating mpv, fix it against the new sources (the build log says
which hunk failed). Patches are plain unified diffs, applied with `patch -p1` by
`build-libmpv-inner.sh`; keep them LF (`.gitattributes` does).

mpv is built with GPL: the patches and this recipe are the corresponding source of the changes.
