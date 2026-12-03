import ExpoModulesCore

/// A song of the play queue, as sent from JavaScript.
struct QueueTrack: Record {
  /// Unique in the queue (the same song can be queued twice)
  @Field var key: String = ""
  /// Song id on the server
  @Field var id: String = ""
  @Field var title: String = ""
  @Field var artist: String = ""
  @Field var album: String? = nil
  /// Absolute URL of the cover (the server image endpoint, authenticated with the token)
  @Field var artworkUrl: String? = nil
  @Field var durationMs: Double = 0
  /// Downloaded file on the device. When set, the server is not asked for a stream.
  @Field var localPath: String? = nil
  /// API path that returns the stream (POST). Defaults to `/music/songs/{id}/stream`;
  /// catalog tracks use `/catalog/tracks/{id}/stream`.
  @Field var streamPath: String? = nil
}

/// Connection to the Seerial server, so the engine can ask for streams by itself
/// (also while JavaScript is suspended in the background).
struct PlayerConfiguration: Record {
  /// API base, e.g. `http://192.168.1.10:34200/api`
  @Field var baseUrl: String = ""
  @Field var token: String = ""
  /// Play the Dolby Atmos version of a song when there is one
  @Field var preferAtmos: Bool = true
}

/// Stream returned by `POST /music/songs/{id}/stream`
struct ResolvedStream {
  let url: URL
  let mimeType: String?
  let isAtmos: Bool
  let isLossless: Bool
  let codec: String
  let mode: String
  let channels: Int
  let resolvedAt: Date

  /// The server signs stream URLs for 12 hours; renew them a bit earlier
  var isFresh: Bool { Date().timeIntervalSince(resolvedAt) < 11 * 60 * 60 }

  var asDictionary: [String: Any?] {
    [
      "isAtmos": isAtmos,
      "isLossless": isLossless,
      "codec": codec,
      "mode": mode,
      "channels": channels,
    ]
  }
}

enum RepeatMode: String {
  case off
  case all
  case one
}
