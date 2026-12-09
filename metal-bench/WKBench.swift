// Temporary bench (the Metal re-plan, 2026-12-08): dispatch-body.js in the system's web view
// (WebKit's own WebGPU on Metal, what the native Mac app's plate runs on), on a blank page.
// Build: swiftc -O WKBench.swift -o wkbench   Run: ./wkbench dispatch-body.js > webkit.json
import AppKit
import WebKit

final class Runner: NSObject, NSApplicationDelegate, WKNavigationDelegate {
  let body: String
  var window: NSWindow!
  var web: WKWebView!
  init(body: String) { self.body = body }
  func applicationDidFinishLaunching(_ n: Notification) {
    window = NSWindow(contentRect: NSRect(x: 80, y: 80, width: 320, height: 240), styleMask: [.titled], backing: .buffered, defer: false)
    web = WKWebView(frame: window.contentView!.bounds, configuration: WKWebViewConfiguration())
    web.navigationDelegate = self
    window.contentView!.addSubview(web)
    window.makeKeyAndOrderFront(nil)
    NSApp.activate(ignoringOtherApps: true)
    web.loadHTMLString("<!doctype html><title>bench</title><body>bench</body>", baseURL: URL(string: "https://localhost/"))
    DispatchQueue.main.asyncAfter(deadline: .now() + 600) { print("RESULT {\"error\":\"timeout\"}"); exit(2) }
  }
  func webView(_ w: WKWebView, didFinish nav: WKNavigation!) {
    w.callAsyncJavaScript(body, arguments: [:], in: nil, in: .page) { r in
      switch r {
      case .success(let v): print(v as? String ?? "{\"error\":\"not a string\"}")
      case .failure(let e): print("{\"error\":\(String(reflecting: e.localizedDescription))}")
      }
      exit(0)
    }
  }
}
let path = CommandLine.arguments.count > 1 ? CommandLine.arguments[1] : "dispatch-body.js"
let body = (try? String(contentsOfFile: path, encoding: .utf8)) ?? "return JSON.stringify({error:'no body'})"
let app = NSApplication.shared
let runner = Runner(body: body)
app.delegate = runner
app.setActivationPolicy(.regular)
app.run()
