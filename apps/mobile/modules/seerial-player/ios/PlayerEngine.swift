import AVFoundation
import MediaPlayer
import UIKit

/// Audio engine of Seerial Music.
///
/// It plays the queue with an `AVQueuePlayer` (the current song plus the next one, preloaded) so
/// iOS decodes the audio itself: Dolby Atmos (E-AC-3 JOC) sent untouched by the server is
/// rendered with spatial audio and head tracking. The engine asks the server for the stream of
/// each song by itself, so the queue keeps playing while JavaScript is suspended.
final class PlayerEngine: NSObject {
  typealias Emit = (String, [String: Any?]) -> Void

  private let emit: Emit
  private let player = AVQueuePlayer()
  private let session = URLSession(configuration: .default)

  private var configuration = PlayerConfiguration()
  private var tracks: [QueueTrack] = []
  private var currentIndex = -1
  private var repeatMode: RepeatMode = .off
  /// Incremented each time the current song is replaced, to drop late async results
  private var generation = 0

  private var streams: [String: ResolvedStream] = [:]
  private var itemKeys: [ObjectIdentifier: String] = [:]
  private var itemObservations: [ObjectIdentifier: NSKeyValueObservation] = [:]
  private var playerObservations: [NSKeyValueObservation] = []
  private var notificationTokens: [NSObjectProtocol] = []
  private var timeObserver: Any?

  private var isLoading = false
  private var wasPlayingBeforeInterruption = false
  private var sessionActive = false

  private var artwork: (url: String, artwork: MPMediaItemArtwork)?

  private let snapshotLock = NSLock()
  private var snapshot: [String: Double] = [
    "positionMs": 0, "durationMs": 0, "rate": 0, "timestamp": 0,
  ]

  init(emit: @escaping Emit) {
    self.emit = emit
    super.init()
    player.automaticallyWaitsToMinimizeStalling = true
    observePlayer()
    observeAudioSession()
    setupRemoteCommands()
  }

  deinit {
    if let timeObserver { player.removeTimeObserver(timeObserver) }
    notificationTokens.forEach { NotificationCenter.default.removeObserver($0) }
  }

  // MARK: - Public API (main thread)

  func configure(_ configuration: PlayerConfiguration) {
    let atmosChanged = configuration.preferAtmos != self.configuration.preferAtmos
    self.configuration = configuration
    // The variant depends on the Atmos preference: resolve the streams again
    if atmosChanged { streams.removeAll() }
  }

  func setQueue(_ newTracks: [QueueTrack], startIndex: Int, positionMs: Double, autoplay: Bool) {
    tracks = newTracks
    guard !tracks.isEmpty else {
      stop()
      return
    }
    start(at: min(max(startIndex, 0), tracks.count - 1), positionMs: positionMs, autoplay: autoplay)
  }

  /// Replaces the queue keeping the current song playing (used for "play next", "add to queue",
  /// shuffle, reorder and remove). `currentKey` is the key of the playing song in the new queue.
  func updateQueue(_ newTracks: [QueueTrack], currentKey: String) {
    tracks = newTracks
    if let index = tracks.firstIndex(where: { $0.key == currentKey }) {
      currentIndex = index
      dropQueuedItems()
      prepareNext()
      emitTrackChange()
    } else if !tracks.isEmpty {
      start(at: min(max(currentIndex, 0), tracks.count - 1), positionMs: 0, autoplay: isPlaying)
    } else {
      stop()
    }
  }

  func play() {
    if player.currentItem == nil, currentIndex >= 0, currentIndex < tracks.count {
      start(at: currentIndex, positionMs: 0, autoplay: true)
      return
    }
    activateSession()
    player.play()
  }

  func pause() {
    player.pause()
  }

  func togglePlayback() {
    isPlaying ? pause() : play()
  }

  func seek(toMs positionMs: Double) {
    let time = CMTime(seconds: max(positionMs, 0) / 1000, preferredTimescale: 1000)
    player.seek(to: time, toleranceBefore: .zero, toleranceAfter: .zero) { [weak self] _ in
      DispatchQueue.main.async {
        self?.updateSnapshot()
        self?.updateNowPlayingProgress()
      }
    }
    setSnapshot(positionMs: max(positionMs, 0))
  }

  func skipToNext() {
    guard let next = nextIndex(after: currentIndex, ignoringRepeatOne: true) else { return }
    if player.items().count > 1, let queued = player.items().last,
       itemKeys[ObjectIdentifier(queued)] == tracks[next].key {
      player.advanceToNextItem()
      play()
    } else {
      start(at: next, positionMs: 0, autoplay: true)
    }
  }

  func skipToPrevious() {
    let position = player.currentTime().seconds
    if position.isFinite, position > 3 {
      seek(toMs: 0)
      return
    }
    let previous = currentIndex - 1
    if previous >= 0 {
      start(at: previous, positionMs: 0, autoplay: true)
    } else if repeatMode == .all, !tracks.isEmpty {
      start(at: tracks.count - 1, positionMs: 0, autoplay: true)
    } else {
      seek(toMs: 0)
    }
  }

  func skip(to index: Int) {
    guard index >= 0, index < tracks.count else { return }
    start(at: index, positionMs: 0, autoplay: true)
  }

  func setRepeatMode(_ mode: String) {
    repeatMode = RepeatMode(rawValue: mode) ?? .off
    player.actionAtItemEnd = repeatMode == .one ? .none : .advance
    dropQueuedItems()
    prepareNext()
  }

  func stop() {
    generation += 1
    player.pause()
    player.removeAllItems()
    clearItemObservations()
    currentIndex = -1
    isLoading = false
    MPNowPlayingInfoCenter.default().nowPlayingInfo = nil
    setSnapshot(positionMs: 0, durationMs: 0, rate: 0)
    emitState("idle")
    emit("onTrackChange", ["index": -1, "key": nil, "stream": nil])
  }

  /// Position of the playing song, for synced lyrics. JavaScript extrapolates it with `rate`
  /// and `timestamp`, so it can be read every frame without asking the player.
  func positionSnapshot() -> [String: Double] {
    snapshotLock.lock()
    defer { snapshotLock.unlock() }
    return snapshot
  }

  // MARK: - Queue handling

  private var isPlaying: Bool {
    player.timeControlStatus != .paused || isLoading
  }

  private func nextIndex(after index: Int, ignoringRepeatOne: Bool = false) -> Int? {
    guard !tracks.isEmpty else { return nil }
    if repeatMode == .one, !ignoringRepeatOne { return index }
    if index + 1 < tracks.count { return index + 1 }
    return repeatMode == .all ? 0 : nil
  }

  private func start(at index: Int, positionMs: Double, autoplay: Bool) {
    generation += 1
    let currentGeneration = generation
    currentIndex = index
    let track = tracks[index]

    player.pause()
    player.removeAllItems()
    clearItemObservations()
    isLoading = autoplay
    setSnapshot(positionMs: positionMs, durationMs: track.durationMs, rate: 0)
    emitState(autoplay ? "loading" : "paused")
    emitTrackChange()
    updateNowPlaying()

    makeItem(for: track) { [weak self] item in
      guard let self, currentGeneration == self.generation else { return }
      guard let item else {
        self.isLoading = false
        self.emitState("error")
        self.emit("onError", ["key": track.key, "message": "No se pudo cargar la canción"])
        // Keep the music going with the next song, if the user was playing
        if autoplay, self.nextIndex(after: index, ignoringRepeatOne: true) != nil {
          DispatchQueue.main.asyncAfter(deadline: .now() + 1.5) { [weak self] in
            guard let self, currentGeneration == self.generation else { return }
            self.skipToNext()
          }
        }
        return
      }

      self.player.insert(item, after: nil)
      if positionMs > 0 {
        self.player.seek(to: CMTime(seconds: positionMs / 1000, preferredTimescale: 1000))
      }
      if autoplay {
        self.activateSession()
        self.player.play()
      } else {
        self.isLoading = false
      }
      self.emitTrackChange()
      self.updateNowPlaying()
      self.prepareNext()
    }
  }

  /// Preloads the next song after the current one, so the change is (almost) gapless
  private func prepareNext() {
    guard let current = player.currentItem, player.items().count < 2,
          let next = nextIndex(after: currentIndex) else { return }
    // Repeat one replays the current item, nothing to preload
    if repeatMode == .one { return }

    let currentGeneration = generation
    let track = tracks[next]
    makeItem(for: track) { [weak self] item in
      guard let self, let item, currentGeneration == self.generation,
            self.player.currentItem === current, self.player.items().count < 2 else { return }
      self.player.insert(item, after: current)
    }
  }

  private func dropQueuedItems() {
    for item in player.items().dropFirst() {
      player.remove(item)
      forget(item)
    }
  }

  private func makeItem(for track: QueueTrack, completion: @escaping (AVPlayerItem?) -> Void) {
    if let localPath = track.localPath, !localPath.isEmpty {
      let url = localPath.hasPrefix("file://") ? URL(string: localPath) : URL(fileURLWithPath: localPath)
      completion(url.map { buildItem(url: $0, mimeType: nil, key: track.key) })
      return
    }

    resolveStream(for: track) { [weak self] stream in
      DispatchQueue.main.async {
        guard let self, let stream else {
          completion(nil)
          return
        }
        completion(self.buildItem(url: stream.url, mimeType: stream.mimeType, key: track.key))
      }
    }
  }

  private func buildItem(url: URL, mimeType: String?, key: String) -> AVPlayerItem {
    var options: [String: Any] = [:]
    // Stream URLs have no file extension: tell AVFoundation what the content is
    if let mimeType, !mimeType.isEmpty {
      options[AVURLAssetOverrideMIMETypeKey] = mimeType
    }
    let asset = AVURLAsset(url: url, options: options)
    let item = AVPlayerItem(asset: asset)
    // Multichannel and Dolby Atmos content is spatialized (head tracking with compatible AirPods)
    item.allowedAudioSpatializationFormats = .monoStereoAndMultichannel

    let id = ObjectIdentifier(item)
    itemKeys[id] = key
    itemObservations[id] = item.observe(\.status, options: [.new]) { [weak self] observed, _ in
      DispatchQueue.main.async { self?.itemStatusChanged(observed) }
    }
    return item
  }

  private func forget(_ item: AVPlayerItem) {
    let id = ObjectIdentifier(item)
    itemKeys.removeValue(forKey: id)
    itemObservations.removeValue(forKey: id)?.invalidate()
  }

  private func clearItemObservations() {
    itemObservations.values.forEach { $0.invalidate() }
    itemObservations.removeAll()
    itemKeys.removeAll()
  }

  private func itemStatusChanged(_ item: AVPlayerItem) {
    guard item.status == .failed, let key = itemKeys[ObjectIdentifier(item)] else { return }
    let message = item.error?.localizedDescription ?? "Playback failed"
    // A failed URL may be an expired token: resolve it again next time
    if let track = tracks.first(where: { $0.key == key }) { streams.removeValue(forKey: track.id) }
    emit("onError", ["key": key, "message": message])

    if item === player.currentItem {
      isLoading = false
      emitState("error")
    } else {
      player.remove(item)
      forget(item)
    }
  }

  // MARK: - Server streams

  private func resolveStream(for track: QueueTrack, completion: @escaping (ResolvedStream?) -> Void) {
    let songId = track.id
    if let cached = streams[songId], cached.isFresh {
      completion(cached)
      return
    }

    let base = configuration.baseUrl.trimmingCharacters(in: CharacterSet(charactersIn: "/"))
    let streamPath = track.streamPath ?? "/music/songs/\(songId)/stream"
    guard let url = URL(string: base + streamPath) else {
      completion(nil)
      return
    }

    var request = URLRequest(url: url)
    request.httpMethod = "POST"
    request.setValue("application/json", forHTTPHeaderField: "Content-Type")
    request.setValue("Bearer \(configuration.token)", forHTTPHeaderField: "Authorization")
    let body: [String: Any] = [
      "variant": "auto",
      "profile": "ios",
      "preferAtmos": configuration.preferAtmos,
    ]
    request.httpBody = try? JSONSerialization.data(withJSONObject: body)

    session.dataTask(with: request) { [weak self] data, response, error in
      guard let self else { return }
      guard error == nil, let http = response as? HTTPURLResponse, http.statusCode == 200,
            let data,
            let json = try? JSONSerialization.jsonObject(with: data) as? [String: Any],
            let payload = json["data"] as? [String: Any],
            let path = payload["url"] as? String,
            let streamUrl = URL(string: base + path)
      else {
        completion(nil)
        return
      }

      let stream = ResolvedStream(
        url: streamUrl,
        mimeType: payload["mimeType"] as? String,
        isAtmos: payload["isAtmos"] as? Bool ?? false,
        isLossless: payload["isLossless"] as? Bool ?? false,
        codec: payload["codec"] as? String ?? "",
        mode: payload["mode"] as? String ?? "passthrough",
        channels: payload["channels"] as? Int ?? 2,
        resolvedAt: Date()
      )
      DispatchQueue.main.async {
        self.streams[songId] = stream
        completion(stream)
      }
    }.resume()
  }

  // MARK: - Player observation

  private func observePlayer() {
    playerObservations.append(player.observe(\.currentItem, options: [.new]) { [weak self] _, _ in
      DispatchQueue.main.async { self?.currentItemChanged() }
    })

    playerObservations.append(player.observe(\.timeControlStatus, options: [.new]) { [weak self] _, _ in
      DispatchQueue.main.async { self?.timeControlStatusChanged() }
    })

    timeObserver = player.addPeriodicTimeObserver(
      forInterval: CMTime(value: 1, timescale: 4),
      queue: .main
    ) { [weak self] _ in
      self?.progressTick()
    }

    notificationTokens.append(NotificationCenter.default.addObserver(
      forName: AVPlayerItem.didPlayToEndTimeNotification,
      object: nil,
      queue: .main
    ) { [weak self] notification in
      guard let item = notification.object as? AVPlayerItem else { return }
      self?.itemDidPlayToEnd(item)
    })
  }

  private func currentItemChanged() {
    guard let item = player.currentItem,
          let key = itemKeys[ObjectIdentifier(item)],
          let index = tracks.firstIndex(where: { $0.key == key }) else { return }

    if index != currentIndex {
      currentIndex = index
      emitTrackChange()
      updateNowPlaying()
    }
    prepareNext()
  }

  private func itemDidPlayToEnd(_ item: AVPlayerItem) {
    guard item === player.currentItem || itemKeys[ObjectIdentifier(item)] != nil else { return }

    if repeatMode == .one {
      player.seek(to: .zero)
      player.play()
      return
    }

    // Nothing queued after it: the queue has ended
    if player.items().count <= 1, nextIndex(after: currentIndex) == nil {
      emit("onQueueEnd", [:])
      let lastIndex = currentIndex
      DispatchQueue.main.async { [weak self] in
        guard let self, lastIndex >= 0, lastIndex < self.tracks.count else { return }
        self.start(at: lastIndex, positionMs: 0, autoplay: false)
      }
    } else {
      forget(item)
    }
  }

  private func timeControlStatusChanged() {
    switch player.timeControlStatus {
    case .playing:
      isLoading = false
      emitState("playing")
    case .waitingToPlayAtSpecifiedRate:
      emitState("buffering")
    case .paused:
      if !isLoading { emitState("paused") }
    @unknown default:
      break
    }
    updateSnapshot()
    updateNowPlayingProgress()
  }

  private func progressTick() {
    updateSnapshot()
    let value = positionSnapshot()
    emit("onProgress", [
      "positionMs": value["positionMs"] ?? 0,
      "durationMs": value["durationMs"] ?? 0,
    ])
  }

  private func currentDurationMs() -> Double {
    if let duration = player.currentItem?.duration.seconds, duration.isFinite, duration > 0 {
      return duration * 1000
    }
    guard currentIndex >= 0, currentIndex < tracks.count else { return 0 }
    return tracks[currentIndex].durationMs
  }

  private func updateSnapshot() {
    let position = player.currentTime().seconds
    setSnapshot(
      positionMs: position.isFinite ? position * 1000 : 0,
      durationMs: currentDurationMs(),
      rate: player.timeControlStatus == .playing ? Double(player.rate) : 0
    )
  }

  private func setSnapshot(positionMs: Double, durationMs: Double? = nil, rate: Double? = nil) {
    snapshotLock.lock()
    snapshot["positionMs"] = positionMs
    if let durationMs { snapshot["durationMs"] = durationMs }
    if let rate { snapshot["rate"] = rate }
    snapshot["timestamp"] = Date().timeIntervalSince1970 * 1000
    snapshotLock.unlock()
  }

  // MARK: - Events

  private func emitState(_ state: String) {
    emit("onStateChange", ["state": state])
  }

  private func emitTrackChange() {
    guard currentIndex >= 0, currentIndex < tracks.count else { return }
    let track = tracks[currentIndex]
    emit("onTrackChange", [
      "index": currentIndex,
      "key": track.key,
      "stream": track.localPath != nil ? nil : streams[track.id]?.asDictionary,
    ])
  }

  // MARK: - Audio session

  private func activateSession() {
    guard !sessionActive else { return }
    let audioSession = AVAudioSession.sharedInstance()
    do {
      try audioSession.setCategory(.playback, mode: .default, policy: .longFormAudio, options: [])
      // Lets iOS receive multichannel (Dolby Atmos) audio and spatialize it
      try audioSession.setSupportsMultichannelContent(true)
      try audioSession.setActive(true)
      sessionActive = true
    } catch {
      emit("onError", ["key": nil, "message": "Audio session: \(error.localizedDescription)"])
    }
  }

  private func observeAudioSession() {
    let center = NotificationCenter.default
    let audioSession = AVAudioSession.sharedInstance()

    notificationTokens.append(center.addObserver(
      forName: AVAudioSession.interruptionNotification,
      object: audioSession,
      queue: .main
    ) { [weak self] notification in
      guard let self,
            let rawType = notification.userInfo?[AVAudioSessionInterruptionTypeKey] as? UInt,
            let type = AVAudioSession.InterruptionType(rawValue: rawType) else { return }

      if type == .began {
        self.wasPlayingBeforeInterruption = self.player.timeControlStatus != .paused
        self.sessionActive = false
      } else {
        let rawOptions = notification.userInfo?[AVAudioSessionInterruptionOptionKey] as? UInt ?? 0
        if AVAudioSession.InterruptionOptions(rawValue: rawOptions).contains(.shouldResume),
           self.wasPlayingBeforeInterruption {
          self.play()
        }
      }
    })

    notificationTokens.append(center.addObserver(
      forName: AVAudioSession.routeChangeNotification,
      object: audioSession,
      queue: .main
    ) { [weak self] notification in
      guard let self else { return }
      let rawReason = notification.userInfo?[AVAudioSessionRouteChangeReasonKey] as? UInt ?? 0
      // Headphones unplugged / AirPods removed: pause, like every music app
      if AVAudioSession.RouteChangeReason(rawValue: rawReason) == .oldDeviceUnavailable {
        self.pause()
      }
      self.emit("onRouteChange", AudioRoute.current())
    })
  }

  // MARK: - Now Playing and remote commands

  private func setupRemoteCommands() {
    let center = MPRemoteCommandCenter.shared()

    center.playCommand.addTarget { [weak self] _ in
      self?.play()
      return .success
    }
    center.pauseCommand.addTarget { [weak self] _ in
      self?.pause()
      return .success
    }
    center.togglePlayPauseCommand.addTarget { [weak self] _ in
      self?.togglePlayback()
      return .success
    }
    center.nextTrackCommand.addTarget { [weak self] _ in
      self?.skipToNext()
      return .success
    }
    center.previousTrackCommand.addTarget { [weak self] _ in
      self?.skipToPrevious()
      return .success
    }
    center.changePlaybackPositionCommand.addTarget { [weak self] event in
      guard let event = event as? MPChangePlaybackPositionCommandEvent else { return .commandFailed }
      self?.seek(toMs: event.positionTime * 1000)
      return .success
    }
  }

  private func updateNowPlaying() {
    guard currentIndex >= 0, currentIndex < tracks.count else {
      MPNowPlayingInfoCenter.default().nowPlayingInfo = nil
      return
    }
    let track = tracks[currentIndex]
    let position = player.currentTime().seconds

    var info: [String: Any] = [
      MPMediaItemPropertyTitle: track.title,
      MPMediaItemPropertyArtist: track.artist,
      MPMediaItemPropertyPlaybackDuration: currentDurationMs() / 1000,
      MPNowPlayingInfoPropertyElapsedPlaybackTime: position.isFinite ? position : 0,
      MPNowPlayingInfoPropertyPlaybackRate: player.timeControlStatus == .playing ? 1.0 : 0.0,
      MPNowPlayingInfoPropertyMediaType: MPNowPlayingInfoMediaType.audio.rawValue,
    ]
    if let album = track.album { info[MPMediaItemPropertyAlbumTitle] = album }

    if let artworkUrl = track.artworkUrl, !artworkUrl.isEmpty {
      if let artwork, artwork.url == artworkUrl {
        info[MPMediaItemPropertyArtwork] = artwork.artwork
      } else {
        loadArtwork(artworkUrl, forKey: track.key)
      }
    }

    MPNowPlayingInfoCenter.default().nowPlayingInfo = info
  }

  private func updateNowPlayingProgress() {
    guard var info = MPNowPlayingInfoCenter.default().nowPlayingInfo else { return }
    let position = player.currentTime().seconds
    info[MPNowPlayingInfoPropertyElapsedPlaybackTime] = position.isFinite ? position : 0
    info[MPNowPlayingInfoPropertyPlaybackRate] = player.timeControlStatus == .playing ? 1.0 : 0.0
    info[MPMediaItemPropertyPlaybackDuration] = currentDurationMs() / 1000
    MPNowPlayingInfoCenter.default().nowPlayingInfo = info
  }

  private func loadArtwork(_ urlString: String, forKey key: String) {
    guard let url = URL(string: urlString) else { return }
    var request = URLRequest(url: url)
    request.setValue("Bearer \(configuration.token)", forHTTPHeaderField: "Authorization")

    session.dataTask(with: request) { [weak self] data, _, _ in
      guard let data, let image = UIImage(data: data) else { return }
      let artwork = MPMediaItemArtwork(boundsSize: image.size) { _ in image }
      DispatchQueue.main.async {
        guard let self else { return }
        self.artwork = (urlString, artwork)
        guard self.currentIndex >= 0, self.currentIndex < self.tracks.count,
              self.tracks[self.currentIndex].key == key,
              var info = MPNowPlayingInfoCenter.default().nowPlayingInfo else { return }
        info[MPMediaItemPropertyArtwork] = artwork
        MPNowPlayingInfoCenter.default().nowPlayingInfo = info
      }
    }.resume()
  }
}

enum AudioRoute {
  /// Current audio output, so the app can show what is playing where (and if it is spatial)
  static func current() -> [String: Any?] {
    let audioSession = AVAudioSession.sharedInstance()
    let output = audioSession.currentRoute.outputs.first
    return [
      "name": output?.portName ?? "",
      "type": output?.portType.rawValue ?? "",
      "isSpatialAudioEnabled": output?.isSpatialAudioEnabled ?? false,
      "maxChannels": audioSession.maximumOutputNumberOfChannels,
    ]
  }
}
