import AVFoundation
import ExpoModulesCore
import UIKit

/// Animated album covers. Not `expo-video`: it reconfigures the shared audio session to mix with
/// others as soon as a muted player exists, which removes the music from the lock screen.
public class SeerialArtworkModule: Module {
  public func definition() -> ModuleDefinition {
    Name("SeerialArtwork")

    View(LoopingVideoView.self) {
      Prop("source") { (view: LoopingVideoView, source: VideoSource) in
        view.load(source)
      }
    }
  }
}

struct VideoSource: Record {
  @Field var uri: String = ""
  @Field var headers: [String: String]? = nil
}

public class LoopingVideoView: ExpoView {
  private let player = AVQueuePlayer()
  private let playerLayer = AVPlayerLayer()
  private var looper: AVPlayerLooper?
  private var uri = ""
  private var activeToken: NSObjectProtocol?

  public required init(appContext: AppContext? = nil) {
    super.init(appContext: appContext)
    player.isMuted = true
    player.allowsExternalPlayback = false
    player.preventsDisplaySleepDuringVideoPlayback = false
    playerLayer.player = player
    playerLayer.videoGravity = .resizeAspectFill
    layer.addSublayer(playerLayer)
    // iOS pauses videos in the background
    activeToken = NotificationCenter.default.addObserver(
      forName: UIApplication.didBecomeActiveNotification, object: nil, queue: .main
    ) { [weak self] _ in
      if self?.window != nil { self?.player.play() }
    }
  }

  deinit {
    if let activeToken { NotificationCenter.default.removeObserver(activeToken) }
  }

  func load(_ source: VideoSource) {
    guard source.uri != uri, let url = URL(string: source.uri) else { return }
    uri = source.uri
    var options: [String: Any] = [:]
    if let headers = source.headers { options["AVURLAssetHTTPHeaderFieldsKey"] = headers }
    let item = AVPlayerItem(asset: AVURLAsset(url: url, options: options))
    player.removeAllItems()
    looper = AVPlayerLooper(player: player, templateItem: item)
    player.play()
  }

  public override func didMoveToWindow() {
    super.didMoveToWindow()
    window == nil ? player.pause() : player.play()
  }

  public override func layoutSubviews() {
    super.layoutSubviews()
    playerLayer.frame = bounds
  }
}
