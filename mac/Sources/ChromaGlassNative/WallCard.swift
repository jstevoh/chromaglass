import AVFoundation
import QuartzCore

/// The stand-by card on the projector drawn by Metal (PLAN 54r-0c-2).
///
/// The card (`public/live/standby.mp4`, src/lib/liveStandby.ts) went out on the stream only,
/// and a show in a room has no stream: pressed there, Stand by changed nothing anyone could
/// see. A web-view projector lays a `<video>` over its picture (src/components/StandbyLayer.tsx).
/// This window has no page in it, so the app plays the clip itself, in a layer over the wall's.
///
/// Why a player here and not the clip's frames sent down the door the plate's frames take: a
/// Metal wall is fed by the page, by the plate helper or by the ray tracer, and a card that
/// travelled as frames would have to hold off whichever of the three was drawing, and give way
/// again, on their queues. A layer above the wall's covers all three alike and touches none:
/// the plate goes on being presented underneath, so taking the card down shows the show
/// where it has got to, on that same refresh, with nothing to start up.
///
/// Silent: the room hears the show's own sound, and the card's organ is the stream's
/// (src/lib/liveStandby.ts plays it into the stream alone).
///
/// Main thread only, as the window is.
final class WallCard {
    /// Black behind the clip, so its 4:3 leaves the bars a film leaves and no plate shows in
    /// them. Hidden until the player has a picture to draw: a black wall while a file opens
    /// is a fault as an audience sees it, and the plate is right there to be seen instead.
    let layer = CALayer()
    private let screen = AVPlayerLayer()
    private var player: AVQueuePlayer?
    private var looper: AVPlayerLooper?
    private var ready: NSKeyValueObservation?
    private let clip: URL
    private(set) var on = false

    /// `site` is the folder the page is served from (Launch's `dist`): the clip on the wall is
    /// the file the stream plays, so a new card is one file and not two.
    init(site: URL) {
        clip = site.appendingPathComponent("live/standby.mp4")
        layer.backgroundColor = CGColor(gray: 0, alpha: 1)
        layer.isHidden = true
        screen.videoGravity = .resizeAspect
        layer.addSublayer(screen)
    }

    /// A wall laid out again: the card covers all of it, with no slide from the old size.
    func fit(_ bounds: CGRect) {
        still { layer.frame = bounds; screen.frame = CGRect(origin: .zero, size: bounds.size) }
    }

    /// Made on the first press and kept: a show that never stands by opens no file, and the
    /// second press has its picture at once. The looper plays the item end to start with no
    /// gap, which a seek at the end does not.
    func set(_ want: Bool) {
        guard want != on else { return }
        on = want
        guard want else {
            still { layer.isHidden = true }
            player?.pause()
            return
        }
        if player == nil, FileManager.default.isReadableFile(atPath: clip.path) {
            let queue = AVQueuePlayer()
            queue.isMuted = true
            // The clip is this window's: with AirPlay on, the system may offer it to a TV and
            // leave the wall with nothing.
            queue.allowsExternalPlayback = false
            looper = AVPlayerLooper(player: queue, templateItem: AVPlayerItem(url: clip))
            screen.player = queue
            player = queue
            ready = screen.observe(\.isReadyForDisplay) { [weak self] _, _ in
                DispatchQueue.main.async { self?.show() }
            }
        }
        // From the clip's first frame every time, as on the stream.
        player?.seek(to: .zero, toleranceBefore: .zero, toleranceAfter: .zero)
        player?.play()
        show()
    }

    /// The window is going.
    func close() {
        on = false
        ready = nil
        player?.pause()
        looper?.disableLooping()
        screen.player = nil
        looper = nil
        player = nil
        layer.removeFromSuperlayer()
    }

    /// For the page and the check. The wall's own numbers (`MetalProjector.look`) are read from
    /// the frame it drew, which lies under this, so they cannot say whether the card is up.
    /// `showing` is the layer uncovered with a decoded picture in it, and `seconds` is where the
    /// clip is, which a reader takes twice to see it run. `reason` is why there is no card.
    /// The rest is where it is, because a card showing in a layer of no size, under the plate's
    /// or on no window would say `showing` all the same: `covers` is the layer uncovered, and
    /// `wall`, `card` and `picture` are the sizes of the wall, of the black over it and of the
    /// clip's own picture in that black, as the system laid it out, in points.
    func state() -> [String: Any] {
        var out: [String: Any] = ["on": on, "showing": !layer.isHidden && screen.isReadyForDisplay, "covers": !layer.isHidden]
        if let wall = layer.superlayer {
            func box(_ r: CGRect) -> [Double] { [Double(r.minX), Double(r.minY), Double(r.width), Double(r.height)] }
            out["wall"] = box(wall.bounds)
            out["card"] = box(layer.frame)
            out["picture"] = box(screen.convert(screen.videoRect, to: wall))
            out["top"] = wall.sublayers?.last === layer
        }
        if let player {
            let at = player.currentTime().seconds
            out["seconds"] = at.isFinite ? at : 0
            if let error = player.currentItem?.error ?? looper?.error { out["reason"] = error.localizedDescription }
        } else if on {
            out["reason"] = "the stand-by clip is not in this app"
        }
        return out
    }

    private func show() {
        guard on, screen.isReadyForDisplay else { return }
        still { layer.isHidden = false }
    }

    /// A layer changed by hand fades over a quarter second unless told not to.
    private func still(_ change: () -> Void) {
        CATransaction.begin()
        CATransaction.setDisableActions(true)
        change()
        CATransaction.commit()
    }
}
