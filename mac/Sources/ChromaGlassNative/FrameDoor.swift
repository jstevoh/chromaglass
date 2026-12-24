#if canImport(AppKit)
import Foundation
import ChromaGlassShellCore
import WebKit

/// The page's door for bytes: `cgframe://frame/<route>`, a URL scheme of this app's own
/// that the show page POSTs to with `fetch` (PLAN.md 13-native-1b).
///
/// Why this door and not the bridge's. The bridge (`window.webkit.messageHandlers`)
/// carries what the page says as property lists: a frame of 1280 x 720 would cross as
/// an array of 3.7 million numbers, or as base64 that both sides spend a frame's worth
/// of time on. A request body crosses as bytes. Measured on the Air on 2026-11-28 with
/// the show at 60 frames a second (~/cg-scratch/native-projector/RESULTS.md, round 2),
/// against a WebSocket to a listener in the app, which was the other way out that keeps
/// the bytes whole: 4 to 6 ms from send to receipt here against 16 to 28 ms there, and
/// the web engine's networking process at 0.5% of a core against 10 to 24%.
///
/// Routed by path, so that more than one thing can leave the page this way without a
/// second scheme: `projector` is the Metal projector's frame (MetalProjector.swift), and
/// a sibling (the ray tracer's named fields, PLAN 52-13d) registers its own name with
/// `route(_:on:_:)`. A path nobody has registered is answered 404 and costs nothing.
///
/// A request is answered only once its route has taken the bytes. So a request still
/// pending is the page's own backpressure: the page sends the next frame when the last
/// one's answer is in, and a receiver that falls behind is seen there, as a frame the
/// page did not send, rather than as frames queued in this process.
///
/// Only our own page may use it: a request from any other document is refused. The
/// door is the show window's, and every window the page opens inherits the scheme (the
/// web engine copies the configuration it hands over), so it checks the document, not
/// the window.
final class FrameDoor: NSObject, WKURLSchemeHandler {
    static let scheme = "cgframe"
    private static let host = "frame"

    typealias Take = (Data) -> Void

    private let port: Int
    /// Main thread only: who takes each route, and on which of their own queues.
    private var routes: [String: (queue: DispatchQueue, take: Take)] = [:]
    /// Main thread only: tasks the web engine called off before they were answered. A
    /// task must not be answered once it has been stopped, or WebKit raises.
    private var stopped = Set<ObjectIdentifier>()
    /// The routes a page reads from, by GET (`serve`): the live film's latest picture.
    private var serves: [String: (queue: DispatchQueue, give: () -> Data?)] = [:]
    /// Main thread only: the counts a check reads (`state`).
    private var answered = 0
    private var refused = 0

    init(port: Int) {
        self.port = port
        super.init()
    }

    /// Hand `name`'s bodies to `take`, on `queue`. A second call for one name replaces the first.
    func route(_ name: String, on queue: DispatchQueue, _ take: @escaping Take) {
        dispatchPrecondition(condition: .onQueue(.main))
        routes[name] = (queue, take)
    }

    func unroute(_ name: String) {
        dispatchPrecondition(condition: .onQueue(.main))
        routes[name] = nil
    }

    /// A route the page reads, by GET: `give` runs on `queue` and its bytes come back as a
    /// JPEG, or 204 when it has none yet (13-native-3e: the window this app captures, shown in
    /// the page's own `<video>`, src/lib/filmAppWindow.ts). The reverse of `route`, and kept
    /// apart from it so a POST can never read and a GET never feed the plate.
    ///
    /// Why the answer carries `Access-Control-Allow-Origin`. The page is served from
    /// http://127.0.0.1:<port> and this door is another scheme, so every request to it is
    /// cross-origin. The POST routes are sent `no-cors` and need no answer read; a picture
    /// the page draws must be read, and WebKit hands a cross-origin body to the page only when
    /// the answer names the page's origin. Only ever ours: the guard below has already
    /// refused any other document, so the name it echoes is our own page's.
    func serve(_ name: String, on queue: DispatchQueue, _ give: @escaping () -> Data?) {
        dispatchPrecondition(condition: .onQueue(.main))
        serves[name] = (queue, give)
    }

    func state() -> [String: Any] {
        ["routes": routes.keys.sorted(), "serves": serves.keys.sorted(), "answered": answered, "refused": refused]
    }

    func webView(_ webView: WKWebView, start task: WKURLSchemeTask) {
        let request = task.request
        // `cgframe://frame/projector`: the route is the first part of the path.
        let name = request.url?.pathComponents.dropFirst().first ?? ""
        if request.httpMethod == "GET" {
            let page = request.mainDocumentURL ?? webView.url
            guard request.url?.host == Self.host, Bridge.isOurs(page, port: port), let serve = serves[name],
                  let asker = page, let scheme = asker.scheme, let host = asker.host else {
                refused += 1
                answer(task, status: 404)
                return
            }
            let origin = "\(scheme)://\(host)" + (asker.port.map { ":\($0)" } ?? "")
            let id = ObjectIdentifier(task)
            serve.queue.async { [weak self] in
                let data = serve.give()
                DispatchQueue.main.async {
                    guard let self, self.stopped.remove(id) == nil else { return }
                    self.answered += 1
                    self.answer(task, status: data == nil ? 204 : 200, body: data, origin: origin)
                }
            }
            return
        }
        guard request.url?.host == Self.host, request.httpMethod == "POST",
              // The document that asked; where the engine leaves that out, the page the
              // web view is showing, which is the same thing for a request from its top.
              Bridge.isOurs(request.mainDocumentURL ?? webView.url, port: port),
              let route = routes[name] else {
            refused += 1
            answer(task, status: 404)
            return
        }
        let id = ObjectIdentifier(task)
        let body = request.httpBody
        let stream = body == nil ? request.httpBodyStream : nil
        route.queue.async { [weak self] in
            let data = body ?? Self.drain(stream)
            if let data { route.take(data) }
            DispatchQueue.main.async {
                guard let self, self.stopped.remove(id) == nil else { return }
                self.answered += 1
                self.answer(task, status: data == nil ? 400 : 204)
            }
        }
    }

    func webView(_ webView: WKWebView, stop task: WKURLSchemeTask) {
        stopped.insert(ObjectIdentifier(task))
    }

    private func answer(_ task: WKURLSchemeTask, status: Int, body: Data? = nil, origin: String? = nil) {
        var fields = ["Content-Length": String(body?.count ?? 0)]
        if let origin {
            fields["Access-Control-Allow-Origin"] = origin
            fields["Cache-Control"] = "no-store"
            if body != nil { fields["Content-Type"] = "image/jpeg" }
        }
        guard let url = task.request.url,
              let response = HTTPURLResponse(url: url, statusCode: status, httpVersion: "HTTP/1.1", headerFields: fields)
        else { return }
        task.didReceive(response)
        if let body { task.didReceive(body) }
        task.didFinish()
    }

    /// A body the engine hands over as a stream (it does for large ones) read whole.
    nonisolated private static func drain(_ stream: InputStream?) -> Data? {
        guard let stream else { return nil }
        stream.open()
        defer { stream.close() }
        var out = Data()
        var chunk = [UInt8](repeating: 0, count: 1 << 20)
        while true {
            let n = stream.read(&chunk, maxLength: chunk.count)
            if n <= 0 { break }
            out.append(chunk, count: n)
        }
        return out.isEmpty ? nil : out
    }
}
#endif
