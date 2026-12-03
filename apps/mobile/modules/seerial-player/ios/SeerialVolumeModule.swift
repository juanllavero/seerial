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
  let volumeView = CenteredVolumeView(frame: .zero)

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

/// `MPVolumeView` draws its slider at the top of its frame: center it, to line up with the icons
final class CenteredVolumeView: MPVolumeView {
  override func volumeSliderRect(forBounds bounds: CGRect) -> CGRect {
    let height: CGFloat = 34
    return CGRect(x: bounds.minX, y: bounds.midY - height / 2, width: bounds.width, height: height)
  }
}
