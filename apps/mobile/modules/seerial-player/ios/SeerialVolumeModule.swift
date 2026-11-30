import ExpoModulesCore
import MediaPlayer

/// System volume slider (the one of Control Center): it also follows the volume buttons
public class SeerialVolumeModule: Module {
  public func definition() -> ModuleDefinition {
    Name("SeerialVolume")

    View(VolumeSliderView.self) {}
  }
}

public class VolumeSliderView: ExpoView {
  let volumeView = MPVolumeView(frame: .zero)

  public required init(appContext: AppContext? = nil) {
    super.init(appContext: appContext)
    volumeView.tintColor = .white
    addSubview(volumeView)
  }

  public override func layoutSubviews() {
    super.layoutSubviews()
    volumeView.frame = bounds
  }
}
