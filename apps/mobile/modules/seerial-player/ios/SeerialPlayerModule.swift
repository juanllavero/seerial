import AVKit
import ExpoModulesCore

public class SeerialPlayerModule: Module {
  private lazy var engine = PlayerEngine { [weak self] name, body in
    self?.sendEvent(name, body)
  }

  public func definition() -> ModuleDefinition {
    Name("SeerialPlayer")

    Events("onStateChange", "onTrackChange", "onProgress", "onQueueEnd", "onError", "onRouteChange")

    // AVFoundation objects are created on the main thread
    OnCreate {
      DispatchQueue.main.async { _ = self.engine }
    }

    Function("configure") { (configuration: PlayerConfiguration) in
      DispatchQueue.main.async { self.engine.configure(configuration) }
    }

    AsyncFunction("setQueue") { (tracks: [QueueTrack], startIndex: Int, positionMs: Double, autoplay: Bool) in
      self.engine.setQueue(tracks, startIndex: startIndex, positionMs: positionMs, autoplay: autoplay)
    }.runOnQueue(.main)

    AsyncFunction("updateQueue") { (tracks: [QueueTrack], currentKey: String) in
      self.engine.updateQueue(tracks, currentKey: currentKey)
    }.runOnQueue(.main)

    AsyncFunction("play") {
      self.engine.play()
    }.runOnQueue(.main)

    AsyncFunction("pause") {
      self.engine.pause()
    }.runOnQueue(.main)

    AsyncFunction("togglePlayback") {
      self.engine.togglePlayback()
    }.runOnQueue(.main)

    AsyncFunction("seekTo") { (positionMs: Double) in
      self.engine.seek(toMs: positionMs)
    }.runOnQueue(.main)

    AsyncFunction("skipToNext") {
      self.engine.skipToNext()
    }.runOnQueue(.main)

    AsyncFunction("skipToPrevious") {
      self.engine.skipToPrevious()
    }.runOnQueue(.main)

    AsyncFunction("skipTo") { (index: Int) in
      self.engine.skip(to: index)
    }.runOnQueue(.main)

    AsyncFunction("setRepeatMode") { (mode: String) in
      self.engine.setRepeatMode(mode)
    }.runOnQueue(.main)

    AsyncFunction("stop") {
      self.engine.stop()
    }.runOnQueue(.main)

    // Synchronous on purpose: synced lyrics read it every frame
    Function("getPosition") { () -> [String: Double] in
      self.engine.positionSnapshot()
    }

    Function("getAudioRoute") { () -> [String: Any?] in
      AudioRoute.current()
    }

    View(RoutePickerView.self) {
      Prop("tintColor") { (view: RoutePickerView, color: UIColor?) in
        view.picker.tintColor = color ?? .white
      }
      Prop("activeTintColor") { (view: RoutePickerView, color: UIColor?) in
        view.picker.activeTintColor = color ?? .systemPink
      }
    }
  }
}

/// System AirPlay / output picker button
public class RoutePickerView: ExpoView {
  let picker = AVRoutePickerView()

  public required init(appContext: AppContext? = nil) {
    super.init(appContext: appContext)
    picker.prioritizesVideoDevices = false
    picker.tintColor = .white
    addSubview(picker)
  }

  public override func layoutSubviews() {
    super.layoutSubviews()
    picker.frame = bounds
  }
}
