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

    let helper: LiveHelper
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
    }

    /// The bridge's `live` message, on the main thread; `reply` on the main thread.
    func handle(_ body: Any?, reply: @escaping (Any?, String?) -> Void) {
        helper.answer(body) { value, error in DispatchQueue.main.async { reply(value, error) } }
    }

    /// The show is closing: the stream ends with it, and the helper.
    func close() {
        helper.stop()
    }
}
#endif
