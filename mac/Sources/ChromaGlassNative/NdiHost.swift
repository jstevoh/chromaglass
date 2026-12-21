#if canImport(AppKit)
import ChromaGlassShellCore
import Foundation

/// NDI® Out in the app (PLAN.md 13.3-7, Gate A row 23): the Show menu's switch, the
/// bridge's `ndi` calls, and the page's frames at the byte door, all handed to the
/// core's NdiOut, which loads the NDI runtime by hand and sends what it is given.
///
/// The page's side does not change: `src/lib/ndiOut.ts` reads the plate back and posts
/// each frame on the MessagePort it is handed, exactly as in the Electron app. Only the
/// wire under the bridge is this app's: Resources/bridge.js makes the port in the page
/// and carries each frame here as bytes by `cgframe://frame/ndi` (the core's NdiOut.swift
/// says why a frame crosses as bytes and never as JSON).
///
/// Every NdiOut call runs on one serial queue, the byte door's for this route, so a
/// frame being sent and a switch thrown from the menu never meet halfway through a send.
/// Nothing here waits on that queue from the main thread: a send to a slow receiver can
/// take a frame's time, and the menu must not stall behind it.
final class NdiHost {
    static let route = "ndi"

    private let out: NdiOut
    private let queue = DispatchQueue(label: "art.chromaglass.ndi.door", qos: .userInitiated)
    private var tick: DispatchSourceTimer?

    /// The newest state, on the main thread, for the menu (`ShowHost`).
    private(set) var last = NdiState()
    /// Told on the main thread whenever NdiOut says its state changed.
    var onChange: (NdiState) -> Void = { _ in }

    /// `packed` is `Launch.packed`: a packed app never takes a library path from its
    /// environment (LicenceDoor.swift, PLAN.md 13-native-4d-3).
    init(packed: Bool) {
        // Where desktop/ndi.js `candidates` looks, in its order: a path the environment
        // names (from the repository only), the app's own copy (Contents/Resources/ndi/,
        // which scripts/macpack.mjs packs and signs with the app, PLAN 13.3-7b), the NDI
        // runtime's folder, then NDI Tools.
        out = NdiOut(places: NdiLibrary.places(resources: Bundle.main.resourceURL, packed: packed))
        out.onChange = { [weak self] state in
            DispatchQueue.main.async {
                guard let self else { return }
                self.last = state
                self.onChange(state)
            }
        }
    }

    /// The show's byte door, once its window has one: frames from then on reach NdiOut.
    func attach(_ frames: FrameDoor) {
        let out = self.out
        frames.route(Self.route, on: queue) { body in _ = out.take(body) }
    }

    /// The switch (the menu's or the bridge's `ndi.set`). `reply` on the main thread with
    /// what desktop/main.js answers `chromaglass:ndi-set`: the reason it did not start, or
    /// null, and the state after.
    func set(_ on: Bool, pro: Bool, reply: @escaping (String?, NdiState) -> Void = { _, _ in }) {
        let out = self.out
        queue.async { [weak self] in
            let why = out.set(on, pro: pro)
            let state = out.state
            self?.polling(state.on)
            DispatchQueue.main.async { reply(why, state) }
        }
    }

    /// The bridge's `ndi.state`, `reply` on the main thread. Read on the queue, not from
    /// `last`: the counts (received, sent, dropped) move with every frame and say so
    /// only at the next second's poll.
    func state(reply: @escaping (NdiState) -> Void) {
        let out = self.out
        queue.async { let state = out.state; DispatchQueue.main.async { reply(state) } }
    }

    /// The licence moved (the helper's word, `ShowHost.serverSaid`): below Pro the sender
    /// stops and says why, as desktop/ndi.js `tierChanged` does.
    func tierChanged(pro: Bool) {
        let out = self.out
        queue.async { [weak self] in
            out.tierChanged(pro: pro)
            self?.polling(out.state.on)
        }
    }

    /// The show is closing: the sender goes with it, so receivers see the source leave
    /// rather than freeze on its last frame.
    func close() {
        let out = self.out
        queue.async { [weak self] in
            self?.polling(false)
            out.stop()
        }
    }

    /// Once a second while on (desktop/ndiHelper.js `tick`): how many receivers are
    /// watching, for the status line. On the queue.
    private func polling(_ on: Bool) {
        if on, tick == nil {
            let timer = DispatchSource.makeTimerSource(queue: queue)
            timer.schedule(deadline: .now() + 1, repeating: 1)
            let out = self.out
            timer.setEventHandler { out.poll() }
            timer.resume()
            tick = timer
        } else if !on, let timer = tick {
            timer.cancel()
            tick = nil
        }
    }
}
#endif
