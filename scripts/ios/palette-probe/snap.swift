import AppKit
import WebKit
// يصور صفحة محلية بـWKWebView: swift snap.swift <html> <png>
let args = CommandLine.arguments
let app = NSApplication.shared
app.setActivationPolicy(.accessory)
class D: NSObject, WKNavigationDelegate {
  func webView(_ w: WKWebView, didFinish n: WKNavigation!) {
    DispatchQueue.main.asyncAfter(deadline: .now() + 3) {
      w.takeSnapshot(with: nil) { img, err in
        guard let img, let t = img.tiffRepresentation, let r = NSBitmapImageRep(data: t), let p = r.representation(using: .png, properties: [:]) else { print("فشل", err as Any); exit(1) }
        try! p.write(to: URL(fileURLWithPath: args[2])); print("ok", img.size); exit(0)
      }
    }
  }
}
let d = D()
let url = URL(fileURLWithPath: args[1])
let win = NSWindow(contentRect: NSRect(x: 0, y: 0, width: 402, height: 760), styleMask: [.borderless], backing: .buffered, defer: false)
let w = WKWebView(frame: win.contentView!.bounds)
win.contentView!.addSubview(w); win.orderFrontRegardless()
w.navigationDelegate = d
w.loadFileURL(url, allowingReadAccessTo: url.deletingLastPathComponent())
DispatchQueue.main.asyncAfter(deadline: .now() + 40) { print("انتهت المهلة"); exit(2) }
app.run()
