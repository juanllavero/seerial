import ExpoModulesCore
import UIKit

/// Container whose bottom edge fades to transparent, so what it holds (the end of the lyrics)
/// blends with whatever is behind it instead of being cut.
public class SeerialFadeEdgeModule: Module {
  public func definition() -> ModuleDefinition {
    Name("SeerialFadeEdge")

    View(FadeEdgeView.self) {
      Prop("fadeHeight") { (view: FadeEdgeView, height: Double) in
        view.fadeHeight = CGFloat(height)
        view.setNeedsLayout()
      }
    }
  }
}

public class FadeEdgeView: ExpoView {
  var fadeHeight: CGFloat = 96
  private let fade = CAGradientLayer()

  public required init(appContext: AppContext? = nil) {
    super.init(appContext: appContext)
    fade.colors = [UIColor.black.cgColor, UIColor.black.cgColor, UIColor.clear.cgColor]
    fade.startPoint = CGPoint(x: 0.5, y: 0)
    fade.endPoint = CGPoint(x: 0.5, y: 1)
    layer.mask = fade
  }

  public override func didMoveToWindow() {
    super.didMoveToWindow()
    hideScrollEdgeEffects(in: self)
  }

  /// iOS 26 draws its own soft/hard effect at the edges of scroll views, which is the line seen
  /// at the bottom of the lyrics: the fade of this view replaces it.
  private func hideScrollEdgeEffects(in view: UIView) {
    if let scrollView = view as? UIScrollView, #available(iOS 26.0, *) {
      scrollView.topEdgeEffect.isHidden = true
      scrollView.bottomEdgeEffect.isHidden = true
      scrollView.leftEdgeEffect.isHidden = true
      scrollView.rightEdgeEffect.isHidden = true
    }
    for subview in view.subviews { hideScrollEdgeEffects(in: subview) }
  }

  public override func layoutSubviews() {
    super.layoutSubviews()
    hideScrollEdgeEffects(in: self)
    layer.mask = fade
    guard bounds.height > 0 else { return }
    let solid = max(0, 1 - fadeHeight / bounds.height)
    CATransaction.begin()
    CATransaction.setDisableActions(true)
    fade.frame = bounds
    fade.locations = [0, NSNumber(value: Double(solid)), 1]
    CATransaction.commit()
  }
}
