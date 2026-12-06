import ExpoModulesCore
import UIKit

/// Gaussian blur of whatever it contains (React text, in practice), like the upcoming lines of
/// Apple Music's lyrics. React Native has no blur filter for iOS views, so this uses the same
/// Core Animation filter UIKit does for its own effects.
public class SeerialTextBlurModule: Module {
  public func definition() -> ModuleDefinition {
    Name("SeerialTextBlur")

    View(TextBlurView.self) {
      Prop("radius") { (view: TextBlurView, radius: Double) in
        view.radius = CGFloat(radius)
      }
      OnViewDidUpdateProps { (view: TextBlurView) in
        view.applyBlur()
      }
    }
  }
}

public class TextBlurView: ExpoView {
  var radius: CGFloat = 0

  public required init(appContext: AppContext? = nil) {
    super.init(appContext: appContext)
    clipsToBounds = false
    isUserInteractionEnabled = false
  }

  func applyBlur() {
    guard radius > 0,
      let filterClass = NSClassFromString("CAFilter") as? NSObject.Type,
      let created = filterClass.perform(NSSelectorFromString("filterWithType:"), with: "gaussianBlur"),
      let filter = created.takeUnretainedValue() as? NSObject
    else {
      layer.filters = nil
      return
    }
    filter.setValue(radius, forKey: "inputRadius")
    // Keeps the border of the text from fading into the transparent surroundings
    filter.setValue(false, forKey: "inputNormalizeEdges")
    layer.filters = [filter]
  }
}
