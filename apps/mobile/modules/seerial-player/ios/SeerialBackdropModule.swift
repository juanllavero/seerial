import ExpoModulesCore
import UIKit

/// Background made of the colors of a cover, like the desktop client: one radial gradient from
/// each corner over a base color. New colors fade in over the previous ones.
public class SeerialBackdropModule: Module {
  public func definition() -> ModuleDefinition {
    Name("SeerialBackdrop")

    View(BackdropView.self) {
      Prop("colors") { (view: BackdropView, colors: [UIColor]) in
        view.colors = colors
      }
      Prop("baseColor") { (view: BackdropView, color: UIColor) in
        view.baseColor = color
      }
      OnViewDidUpdateProps { (view: BackdropView) in
        view.applyColors()
      }
    }
  }
}

public class BackdropView: ExpoView {
  private static let fadeDuration: CFTimeInterval = 0.7
  /// Corners in the order of the colors: bottom left, bottom right, top right, top left
  private static let corners = [
    CGPoint(x: 0, y: 1), CGPoint(x: 1, y: 1), CGPoint(x: 1, y: 0), CGPoint(x: 0, y: 0),
  ]

  var colors: [UIColor] = []
  var baseColor: UIColor = .black

  /// Colors on screen, or waiting for the view to be in a window
  private var shown: [UIColor] = []

  public required init(appContext: AppContext? = nil) {
    super.init(appContext: appContext)
    // Behind its siblings while being drawn after them: the first subview of a screen has to be
    // its scroll view, which iOS looks for to minimize the tab bar and to blur under the header
    layer.zPosition = -1
    isUserInteractionEnabled = false
    clipsToBounds = true
  }

  public override func didMoveToWindow() {
    super.didMoveToWindow()
    // Animations added outside a window are discarded
    applyColors()
  }

  public override func layoutSubviews() {
    super.layoutSubviews()
    CATransaction.begin()
    CATransaction.setDisableActions(true)
    for case let backdrop as BackdropLayer in layer.sublayers ?? [] {
      backdrop.frame = bounds
    }
    CATransaction.commit()
  }

  func applyColors() {
    let next = colors.isEmpty ? [] : [baseColor] + colors
    guard window != nil, next != shown else { return }
    shown = next

    let previous = (layer.sublayers ?? []).compactMap { $0 as? BackdropLayer }
    guard let last = colors.last else {
      previous.forEach { $0.removeFromSuperlayer() }
      return
    }

    CATransaction.begin()
    CATransaction.setDisableActions(true)
    let backdrop = BackdropLayer()
    backdrop.backgroundColor = baseColor.cgColor
    // The first color is drawn on top, as in the CSS of the desktop client
    for index in Self.corners.indices.reversed() {
      let color = index < colors.count ? colors[index] : last
      backdrop.addSublayer(CornerGradientLayer(color: color, corner: Self.corners[index]))
    }
    backdrop.frame = bounds
    layer.addSublayer(backdrop)
    CATransaction.commit()

    // The previous colors stay underneath until the new ones cover them
    CATransaction.begin()
    CATransaction.setCompletionBlock {
      previous.forEach { $0.removeFromSuperlayer() }
    }
    let fade = CABasicAnimation(keyPath: "opacity")
    fade.fromValue = 0
    fade.toValue = 1
    fade.duration = Self.fadeDuration
    fade.timingFunction = CAMediaTimingFunction(name: .easeInEaseOut)
    backdrop.add(fade, forKey: "fadeIn")
    CATransaction.commit()
  }
}

private final class BackdropLayer: CALayer {
  override func layoutSublayers() {
    super.layoutSublayers()
    CATransaction.begin()
    CATransaction.setDisableActions(true)
    for case let gradient as CornerGradientLayer in sublayers ?? [] {
      gradient.frame = bounds
      gradient.updateRadius()
    }
    CATransaction.commit()
  }
}

/// CSS `radial-gradient(circle farthest-side at <corner>, color, transparent)`
private final class CornerGradientLayer: CAGradientLayer {
  private var corner = CGPoint.zero

  init(color: UIColor, corner: CGPoint) {
    super.init()
    self.corner = corner
    type = .radial
    colors = [color.cgColor, color.withAlphaComponent(0).cgColor]
    locations = [0, 1]
    startPoint = corner
  }

  /// Used by Core Animation to copy the layer while it animates
  override init(layer: Any) {
    super.init(layer: layer)
    corner = (layer as? CornerGradientLayer)?.corner ?? .zero
  }

  @available(*, unavailable)
  required init?(coder: NSCoder) {
    fatalError("init(coder:) has not been implemented")
  }

  /// A circle reaching the farthest side: from a corner, the longest side of the view
  func updateRadius() {
    guard bounds.width > 0, bounds.height > 0 else { return }
    let radius = max(bounds.width, bounds.height)
    endPoint = CGPoint(x: corner.x + radius / bounds.width, y: corner.y + radius / bounds.height)
  }
}
