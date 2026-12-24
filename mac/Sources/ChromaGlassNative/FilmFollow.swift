#if canImport(AppKit)
import AppKit
import Foundation

/// The files the page was handed by this app's open panel (ShowWindow's `runOpenPanelWith`),
/// kept so a film the desk loaded can be found again by its name and size (PLAN
/// 13-native-6b-3b).
///
/// Why a registry and not the page telling us the path. A page never learns a picked file's
/// path: WebKit hands it a `File` (a name, a size, the bytes), and the `<video>` plays it from
/// a `blob:` URL that means nothing outside the web view. The path is known only here, at the
/// moment the panel closes, so the app keeps every URL the panel gave and the page names the
/// film by what it can see (`filmPlay`'s `{kind:'file', name, size}`, src/engine/macFilm.ts).
/// Name and size together: two picks of the same name in two folders differ in size far more
/// often than not, and when they don't the later pick wins, which is the one the desk just
/// loaded. A file dragged onto the page never passes the panel; the drag's own pasteboard
/// still names it while the page's first line about it arrives, so `lookForDropped` reads it
/// there (PLAN 13-native-6b-3f).
enum PickedFiles {
    /// Written on the main thread (the open panel), read on the plate's frames queue
    /// (`FilmFollow.heard`, which DawnPlate runs there), so every touch holds the lock.
    private static var byKey: [String: URL] = [:]
    private static let lock = NSLock()

    private static func key(_ name: String, _ size: Int) -> String { "\(size)\u{0}\(name)" }

    /// Every URL the open panel returned, keyed by its file's name and size.
    static func picked(_ urls: [URL]) {
        for url in urls {
            guard let size = (try? url.resourceValues(forKeys: [.fileSizeKey]))?.fileSize else { continue }
            lock.lock(); byKey[key(url.lastPathComponent, size)] = url; lock.unlock()
        }
    }

    static func find(name: String, size: Int) -> URL? { lock.lock(); defer { lock.unlock() }; return byKey[key(name, size)] }

    /// A film the page names that the panel never handed over: looked for on the drag
    /// pasteboard (PLAN 13-native-6b-3f). What was wrong: a film dropped on the desk played in
    /// the page's `<video>` and the Metal plate showed none, since only the open panel filled
    /// this registry. WebKit reads a drop from the system's drag pasteboard and leaves it
    /// there until the next drag, so the file URLs are still on it when the page's first
    /// `filmPlay` line about the dropped film comes, a few milliseconds later. Reading it then,
    /// and keeping only a file of the very name and size the page named, finds the film
    /// without asking the page for a path it never had. A later drag of something else
    /// replaces the pasteboard, which is why the find is kept here and not read again each
    /// line. Main thread (the pasteboard's), so DawnPlate calls it before the line goes to
    /// the frames queue.
    static func lookForDropped(_ src: [String: Any]?) {
        guard let src, src["kind"] as? String == "file", let name = src["name"] as? String,
              let size = (src["size"] as? NSNumber)?.intValue, find(name: name, size: size) == nil else { return }
        let urls = NSPasteboard(name: .drag).readObjects(forClasses: [NSURL.self], options: [.urlReadingFileURLsOnly: true]) as? [URL] ?? []
        let named = urls.filter { url in
            url.lastPathComponent == name && (try? url.resourceValues(forKeys: [.fileSizeKey]))?.fileSize == size
        }
        if !named.isEmpty { dropped += named.count; picked(named) }
    }
    /// How many films were found on the drag pasteboard (the report's `follow.dropped`).
    static var dropped: Int { get { lock.lock(); defer { lock.unlock() }; return droppedCount } set { lock.lock(); droppedCount = newValue; lock.unlock() } }
    private static var droppedCount = 0
}

/// The desk's film played by this app's own decoder, following the page's transport (PLAN
/// 13-native-6b-3b).
///
/// What it was. With the plate drawn by the helper (View → Plate Drawn by Metal, or the
/// `--from-page` debug path) the page still played the desk's film in its `<video>` and the
/// helper got no frames of it: only the `--film <path>` flag fed `FilmFrames`, a fixed file
/// playing from its start whatever the desk did. Now the page sends the film's transport, not
/// its frames (`filmPlay`: which film, paused, where, how fast, src/engine/macFilm.ts), and
/// this follows it: it opens the film in a `FilmFrames` (decoder → IOSurfaces → the helper),
/// plays or pauses it, sets its rate, and seeks it when it has drifted from the page's clock.
///
/// Why these choices.
///  - The page stays the film's clock. Its `<video>` keeps playing (muted, as before), so what
///    the desk shows, useFilmSense's reading of the film and the plate's film all start from
///    one time. This decoder follows it; it is never the other way round.
///  - Seek only past a quarter second of drift. The page sends its time on every change and
///    once a second while playing; a seek is a decoder flush and a held frame, so a small
///    drift (the line's own travel, a refresh's rounding) is left alone and a real one (a
///    scrub on the desk, a stall in either decoder) is closed in one seek. Drift is wrapped by
///    the film's length, so the page looping a beat before this one does is not a seek.
///  - A film it cannot find or open plays nothing, and the helper is told the film is off so
///    the last film's frame does not linger (`showing`). `unfound` counts those for the
///    measuring run; an unfound file is looked for again on the next line (a beat).
///  - A camera or a shared window is live, not a file (PLAN 13-native-6b-3e/3g). The page
///    names a camera by its track's label and a window by its kind alone; this opens the same
///    camera itself (FilmCapture's AVCaptureSession), or shows the window the app's own picker
///    is already capturing (the page asked for it through `filmWindow.pick`), and passes their
///    newest frames to the helper as they come. No transport: a live source has no time to
///    follow, so its lines only say which source it is.
@available(macOS 14.0, *)
final class FilmFollow {
    private static let DRIFT = 0.25
    private var frames: FilmFrames?
    /// A camera's or a window's frames, when the page's film is live.
    private var live: LiveFilm?
    private var liveIsCamera = false
    private var src: String?
    private(set) var lines = 0
    private(set) var opened = 0
    private(set) var unfound = 0
    private(set) var driftSeeks = 0

    /// A follow that goes (its plate's helper ended, the plate handed back to the page) takes
    /// its camera with it: the capture lives in `FilmCapture.shared`, which outlives every
    /// plate, so without this the camera's light stayed on until some later page named another
    /// film. Only the camera this follow opened: one opened since by another follow stays.
    /// There is one camera and one window ring for the app; only the wall's plate hears
    /// `filmPlay` (the Preview's draft plate is never sent a film line), so two follows never
    /// share them.
    deinit { if liveIsCamera { FilmCapture.shared.closeCamera(live) } }

    /// One `filmPlay` line from the page.
    func heard(_ m: [String: Any]) {
        lines += 1
        let srcLine = m["src"] as? [String: Any]
        if let key = Self.liveKey(srcLine) {
            guard key != src else { return }
            src = key
            frames = nil
            if liveIsCamera { FilmCapture.shared.closeCamera(live) }
            liveIsCamera = key.hasPrefix("camera:")
            live = liveIsCamera ? FilmCapture.shared.openCamera(named: srcLine?["label"] as? String ?? "") : FilmCapture.shared.window
            opened += 1
            return
        }
        if live != nil {
            if liveIsCamera { FilmCapture.shared.closeCamera(live) }
            live = nil
            liveIsCamera = false
        }
        let (key, url) = Self.resolve(srcLine)
        // A new film, or the same one found only now (a file the panel handed over after the
        // page's first line named it): open it, so one miss is not the film's last word.
        if key != src || (frames == nil && url != nil) {
            src = key
            frames = nil
            if let url { frames = FilmFrames(url: url); opened += 1 } else if key != nil { unfound += 1 }
        }
        guard let frames else { return }
        let rate = (m["rate"] as? NSNumber)?.floatValue ?? 1
        frames.setRate(rate > 0 ? rate : 1)
        if m["paused"] as? Bool == true { frames.pause() } else if !frames.playing { frames.play() }
        guard let time = (m["time"] as? NSNumber)?.doubleValue, time.isFinite else { return }
        var drift = time - frames.seconds
        let length = frames.duration
        if length > 0 {
            drift = drift.truncatingRemainder(dividingBy: length)
            if drift > length / 2 { drift -= length } else if drift < -length / 2 { drift += length }
        }
        if abs(drift) > Self.DRIFT { frames.seek(to: time); driftSeeks += 1 }
    }

    /// A live source's key, or nil for a file or URL (or nothing).
    private static func liveKey(_ src: [String: Any]?) -> String? {
        switch src?["kind"] as? String {
        case "camera": return "camera:\(src?["label"] as? String ?? "")"
        case "window": return "window"
        default: return nil
        }
    }

    /// Which film a `src` names: a key that changes when the film does, and its URL if this
    /// app can open it (a file the panel handed the page, or an http(s) URL such as the show
    /// server's films).
    private static func resolve(_ src: [String: Any]?) -> (String?, URL?) {
        guard let src, let kind = src["kind"] as? String else { return (nil, nil) }
        if kind == "file", let name = src["name"] as? String, let size = (src["size"] as? NSNumber)?.intValue {
            return ("file:\(size):\(name)", PickedFiles.find(name: name, size: size))
        }
        if kind == "url", let s = src["url"] as? String, let url = URL(string: s), ["http", "https"].contains(url.scheme ?? "") {
            return ("url:\(s)", url)
        }
        return (nil, nil)
    }

    /// Whether a film is open to show: the helper is told when this changes (DawnPlate's
    /// `filmShown`), so a film it cannot open leaves no stale frame on the plate.
    var showing: Bool { frames != nil || live != nil }

    /// The frame due on screen at this refresh, as a helper `picture` line, or nil.
    func picture(forHostTime hostTime: CFTimeInterval) -> [String: Any]? {
        frames?.picture(forHostTime: hostTime) ?? live?.picture(forHostTime: hostTime)
    }

    /// The last frame shown, again, for an engine that came up after it (13-native-6b-3i).
    func again(forHostTime hostTime: CFTimeInterval) -> [String: Any]? {
        frames?.again(forHostTime: hostTime) ?? live?.again(forHostTime: hostTime)
    }

    var counts: [String: Any] {
        ["lines": lines, "opened": opened, "unfound": unfound, "driftSeeks": driftSeeks, "dropped": PickedFiles.dropped,
         "source": (frames?.counts as Any?) ?? (live?.counts as Any?) ?? NSNull(), "live": liveIsCamera ? "camera" : live != nil ? "window" : "none"]
    }
}
#endif
