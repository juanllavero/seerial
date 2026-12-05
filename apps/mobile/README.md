# @seerial/mobile — Seerial Music

Music-only client for iPhone (Expo / React Native, iOS 26+), with an Apple Music-like interface.
The user's music is the one of their Seerial server; everything else comes from a public catalog
(Deezer) and is played — and added to the library — through the server, which downloads it with
yt-dlp (like YouTube Music).

## Features

- **Tabs** (native Liquid Glass tab bar): Home, Library, Search; mini player above the tab bar.
- **Home**: recently played (server history), recommendations (based on the history and the
  library artists), new releases of your artists, charts, recently added, your playlists.
- **Library**: playlists, artists, albums, songs and **Downloaded** (the same sections with only
  what is on the device; it works without the server).
- **Search**: "Catalog | Your library". Catalog songs play right away and can be added to the
  library with **+** (administrators).
- **Player**: animated artwork, synced lyrics (word by word, translation, pronunciation; LRCLIB for
  catalog songs), queue (shuffle, repeat, remove), autoplay of similar songs, AirPlay, system
  volume, Dolby Atmos with spatial audio.
- **Playlists**: create, rename, delete, add and remove songs (each user their own ones).
- **Offline**: download songs, albums and playlists (background downloads, covers and lyrics
  included); plays made offline are sent later.

## Architecture

```
app/                    Expo Router routes (thin files that re-export screens)
  (tabs)/               NativeTabs: home, library, search (+ mini player accessory)
  player.tsx            Full player (modal)
  connect.tsx           Server + user sign-in
src/
  features/             Screens by feature (home, library, catalog, search, downloaded, player...)
  shared/               Components, player core, catalog, offline store, session, settings
modules/seerial-player/ Local Expo Module (Swift): audio engine + AirPlay and volume views
```

- **Data**: `@seerial/api` hooks over the server `/music` and `/catalog` endpoints, typed with
  `@seerial/domain`. The Bearer token is kept in the Keychain (`expo-secure-store`).
- **Audio**: `modules/seerial-player` plays the queue with `AVQueuePlayer` (current + next song
  preloaded) and asks the server for each stream itself, so the queue keeps going with the screen
  locked. Dolby Atmos (E-AC-3 JOC in M4A/MP4) is sent untouched by the server and rendered by iOS
  with spatial audio and head tracking. Downloaded songs play from the device.
- **Offline**: `expo-sqlite` (metadata, lyrics, covers) + `expo-file-system` background downloads.

## Installing it on your iPhone with one command (always up to date)

From the repository root, with the iPhone paired with this Mac (unlocked, and on the same Wi-Fi
if it is not connected by cable):

```bash
pnpm mobile:install     # builds the working copy (Release, JS embedded) and installs it, signed
pnpm mobile:auto on     # reinstalls it by itself before the 7-day signature of a free Apple ID expires
pnpm mobile:auto status # enabled? when was it last installed?
pnpm mobile:auto off
```

- `mobile:install` replaces the installed app and keeps its data (session, downloads).
- With `mobile:auto on`, a launchd job runs every hour; when the install is 4+ days old and the
  iPhone is reachable it builds and installs again, which also renews the signature. If the iPhone
  is not reachable it tries again the next hour (a notification tells you when an install fails).
  Log: `~/.seerial/mobile-install.log`.
- `SEERIAL_IPHONE="<name or UDID>"` chooses the iPhone when there are several;
  `SEERIAL_REFRESH_DAYS` changes the 4 days.
- For Wi-Fi installs enable *Connect via network* for the iPhone in Xcode (Window › Devices and
  Simulators). The Mac must be awake, signed in and have the Apple ID of the team in Xcode.

## Running it on an iPhone (macOS)

Requirements: macOS with **Xcode 26+**, CocoaPods (`brew install cocoapods`), Node 22+, pnpm,
and an iPhone with **iOS 26+**.

```bash
pnpm install                     # from the repository root
cd apps/mobile
npx expo run:ios --device        # builds, installs and starts Metro
```

The first time:

1. Connect the iPhone with a cable and enable **Developer Mode** on it
   (Settings › Privacy & Security › Developer Mode).
2. If the build stops asking for a signing team, open `ios/SeerialMusic.xcworkspace` in Xcode,
   select the *SeerialMusic* target › *Signing & Capabilities* › *Team* and choose your Apple ID
   (a free "Personal Team" works). If the bundle identifier `com.seerial.music` is taken, change
   it there (and in `app.json`). Then run `npx expo run:ios --device` again.
3. On the iPhone, trust the developer: Settings › General › VPN & Device Management.

With a free Apple ID the app must be reinstalled every 7 days (run the same command again).

After that, JavaScript changes only need Metro: `pnpm dev:mobile` (or `npx expo start --dev-client`)
and the app reloads them. Native changes (Swift module, `app.json`, new native packages) need
`npx expo run:ios --device` again.

### Connecting to the server

The server must run the version of this branch (it adds the `/music` and `/catalog` endpoints and
creates four new tables on start). In the app, type the address of the server (e.g.
`192.168.1.10`; port 34200 is added for plain IPs). The iPhone must reach it: same Wi-Fi network,
or the public HTTPS address of the server. iOS asks for local network access the first time: allow
it. The user must have remote access allowed on the server when it is not the same machine.

Catalog playback and "Add to library" need the server to have internet access and its yt-dlp
binary (downloaded automatically by the server). The first play of a catalog song takes a few
seconds (the server downloads it); the next songs of the queue are prepared in advance.
