import SwiftUI

@main
struct MinhasPartidasApp: App {
  var body: some Scene {
    WindowGroup {
      WebAppView()
        .background(Color(red: 33 / 255, green: 31 / 255, blue: 29 / 255).ignoresSafeArea())
        .preferredColorScheme(.dark)
    }
  }
}
