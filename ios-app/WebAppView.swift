import SwiftUI
import WebKit

struct WebAppView: UIViewRepresentable {
  func makeCoordinator() -> Coordinator { Coordinator() }
  func makeUIView(context: Context) -> WKWebView {
    let webView = WKWebView(frame: .zero)
    webView.isOpaque = false
    webView.backgroundColor = UIColor(
      red: 33.0 / 255, green: 31.0 / 255, blue: 29.0 / 255, alpha: 1)
    webView.scrollView.backgroundColor = webView.backgroundColor
    webView.navigationDelegate = context.coordinator
    webView.uiDelegate = context.coordinator
    if let root = Bundle.main.resourceURL?.appendingPathComponent("www", isDirectory: true) {
      webView.loadFileURL(root.appendingPathComponent("index.html"), allowingReadAccessTo: root)
    }
    return webView
  }
  func updateUIView(_ webView: WKWebView, context: Context) {}
  final class Coordinator: NSObject, WKNavigationDelegate, WKUIDelegate {
    func webView(
      _ webView: WKWebView, decidePolicyFor navigationAction: WKNavigationAction,
      decisionHandler: @escaping (WKNavigationActionPolicy) -> Void
    ) {
      guard let url = navigationAction.request.url else {
        decisionHandler(.cancel)
        return
      }
      if url.isFileURL {
        decisionHandler(.allow)
        return
      }
      if navigationAction.navigationType == .linkActivated, ["https", "http"].contains(url.scheme) {
        UIApplication.shared.open(url)
      }
      decisionHandler(.cancel)
    }
    func webView(
      _ webView: WKWebView, createWebViewWith configuration: WKWebViewConfiguration,
      for navigationAction: WKNavigationAction, windowFeatures: WKWindowFeatures
    ) -> WKWebView? {
      if let url = navigationAction.request.url, ["https", "http"].contains(url.scheme) {
        UIApplication.shared.open(url)
      }
      return nil
    }
    private func presenter(for webView: WKWebView) -> UIViewController? {
      var controller = webView.window?.rootViewController
      while let presented = controller?.presentedViewController { controller = presented }
      return controller
    }
    func webView(
      _ webView: WKWebView, runJavaScriptAlertPanelWithMessage message: String,
      initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping () -> Void
    ) {
      guard let presenter = presenter(for: webView) else {
        completionHandler()
        return
      }
      let alert = UIAlertController(title: nil, message: message, preferredStyle: .alert)
      alert.addAction(UIAlertAction(title: "OK", style: .default) { _ in completionHandler() })
      presenter.present(alert, animated: true)
    }
    func webView(
      _ webView: WKWebView, runJavaScriptConfirmPanelWithMessage message: String,
      initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping (Bool) -> Void
    ) {
      guard let presenter = presenter(for: webView) else {
        completionHandler(false)
        return
      }
      let alert = UIAlertController(title: nil, message: message, preferredStyle: .alert)
      alert.addAction(
        UIAlertAction(title: "Cancelar", style: .cancel) { _ in completionHandler(false) })
      alert.addAction(UIAlertAction(title: "OK", style: .default) { _ in completionHandler(true) })
      presenter.present(alert, animated: true)
    }
  }
}
