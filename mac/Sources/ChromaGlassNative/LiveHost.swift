#if canImport(AppKit)
import ChromaGlassShellCore
import Foundation

/// The live stream in the app (PLAN.md 13-native-5): the bridge's `live` messages, the
/// page's packets at the byte door, and what the stream says back, all handed to the
/// core's LiveHelper, which runs the Electron app's RTMP client in a Node process of its
/// own and keeps the keys in the login Keychain.
///
/// The page's side does not change: `src/lib/liveStream.ts` encodes the plate and the
/// sound with WebCodecs and hands packets to `__CHROMAGLASS_NATIVE__.live` exactly as it
/// does in the Electron app. Only the wire under the bridge is this app's (bridge.js and
/// the core's LiveWire.swift say why it is bytes by `cgframe://frame/live`).
///
/// Only the show's window streams, as only the Electron app's show window hears
/// `chromaglass:live-event`: the projectors' pages never start a stream.
final class LiveHost {
    static let route = "live"
    /// The pictures the page burns in over the app's own stream picture (13-native-9c).
    static let overRoute = "liveover"

    let helper: LiveHelper
    /// The stream's picture from the Metal plate's surfaces (SurfaceStreamer, 13-native-9c):
    /// made with the host, so the plate can be told where to hand its frames before any
    /// stream starts; it encodes nothing until the page's `video` message.
    let streamer: SurfaceStreamer?
    /// The byte door's work for this route: one queue, so the page's bodies are written
    /// down the pipe in the order they were answered, one at a time.
    private let queue = DispatchQueue(label: "art.chromaglass.live.door", qos: .userInitiated)

    /// `tell` is the page told on `live-event`, called on the main thread.
    init(launch: Launch, frames: FrameDoor, tell: @escaping ([String: Any]) -> Void) {
        // The repository's `desktop/` beside its `server/` (a packed app's, inside it, from
        // 13-native-4: the folder the server is in holds the client too).
        let liveRoot = launch.config.serverRoot.deletingLastPathComponent().appendingPathComponent("desktop")
        // A check's launch keeps its keys under a service of its own, so a check's
        // `remove` can never take the performer's key of the same name.
        let keys = LiveKeys(service: launch.checkFile != nil ? "art.chromaglass.check.stream-key" : LiveKeys.appService)
        helper = LiveHelper(config: LiveHelper.Config(
            node: launch.config.node, liveRoot: liveRoot, packed: launch.packed, keys: keys,
            environment: launch.config.environment
        ))
        helper.onEvent = { payload in
            // A stream that fails on air says so in the host log too (54n item 6): the page's
            // banner is gone by the time anyone writes a note about it.
            if payload["event"] as? String == "failed" {
                AppLog.shared.write("live", payload["detail"] as? String ?? "the stream failed")
            }
            DispatchQueue.main.async { tell(payload) }
        }
        let helper = self.helper
        frames.route(Self.route, on: queue) { body in helper.media(body) }
        // No Metal device is the only way this fails; the page is then told, at its `video`
        // message, that the app cannot make the picture, and streams its own canvas.
        streamer = try? SurfaceStreamer(helper: helper)
        let streamer = self.streamer
        frames.route(Self.overRoute, on: queue) { body in
            if let o = LiveOverlay.parse(body) { streamer?.overlay(o) }
        }
    }

    /// The bridge's `live` message, on the main thread; `reply` on the main thread.
    ///
    /// Two ops are the app's, not the stream helper's (13-native-9c): `video`, the page
    /// asking the app to make the stream's picture from the plate (`{ op: 'video', video:
    /// { outputs, fps, keySeconds, t0Ago } }`, answered `true` or with why not), and
    /// `video-stop`. A `stop` ends the picture too, and `state` carries its counts as
    /// `appVideo` beside the helper's own answer.
    func handle(_ body: Any?, reply: @escaping (Any?, String?) -> Void) {
        let said = body as? [String: Any] ?? [:]
        let op = said["op"] as? String ?? ""
        switch op {
        case "video":
            let (plan, problem) = LiveVideoPlan.parse(said["video"])
            guard let plan else { reply(nil, problem); return }
            guard let streamer else { reply(nil, "this Mac gave the app no Metal device to make the stream's picture"); return }
            if let why = streamer.start(plan) { reply(nil, why) } else { reply(true, nil) }
            return
        case "video-stop":
            streamer?.stop()
            reply(true, nil)
            return
        case "stop":
            streamer?.stop()
        default:
            break
        }
        let streamer = self.streamer
        helper.answer(body) { value, error in
            var value = value
            // The picture's counts ride on the state answer when the app makes it, so the
            // page's panel and the checks read one answer.
            if op == "state", let streamer, var state = value as? [String: Any] {
                state["appVideo"] = streamer.counts()
                value = state
            }
            DispatchQueue.main.async { reply(value, error) }
        }
    }

    /// The show is closing: the stream ends with it, the picture, and the helper.
    func close() {
        streamer?.stop()
        helper.stop()
    }
}
#endif
