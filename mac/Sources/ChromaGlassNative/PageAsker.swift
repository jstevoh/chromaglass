import AppKit
import ChromaGlassShellCore
import QuartzCore
import WebKit

/// The projector's Metal wall asking the page for a frame when none comes (PLAN 54n-11g).
///
/// Why it is needed, what was measured and the rule itself are in `PageAsk`, which can be
/// asked known answers without a Mac. This is the part that needs one: the refresh of the
/// screen the wall is on, and the call into the page.
///
/// The refresh is a display link of the wall's own window, so it runs at the projector's
/// rate and goes on while the show window is in the Dock; the show window's own link would
/// have stopped with it. It is not the clock the wall gives the helper's plate
/// (`wall.onRefresh`): a wall with that set keeps two frames waiting, which is right for a
/// plate it orders ahead and would put a page-fed wall one frame further behind.
///
/// `evaluateJavaScript` and not a message the page has to listen for: it runs in a page
/// whose window is not on any screen (its timers do too, at 19 of 20 a second where this
/// was read), and it brings the page's answer back.
final class PageAsker: NSObject {
    private weak var web: WKWebView?
    private let byPage: () -> Bool
    private var link: CADisplayLink?
    /// Frames arrive on the wall's queue and the refresh comes on the main thread.
    private let lock = NSLock()
    private var ask = PageAsk()
    private var sent = 0

    /// Asks made since the wall opened, for the check.
    var asks: Int { lock.withLock { sent } }

    /// `byPage` is asked on the main thread, at each refresh: whether the page is what feeds
    /// this wall now.
    init(web: WKWebView, wall window: NSWindow, byPage: @escaping () -> Bool) {
        self.web = web
        self.byPage = byPage
        super.init()
        let l = window.displayLink(target: self, selector: #selector(tick(_:)))
        l.add(to: .main, forMode: .common)
        link = l
    }

    /// A page frame reached the wall. On the wall's queue.
    func arrived() { lock.withLock { ask.frame(at: CACurrentMediaTime()) } }

    /// The wall has gone. The link holds this object, so this is what lets both go.
    func stop() {
        link?.invalidate()
        link = nil
    }

    @objc private func tick(_ l: CADisplayLink) {
        let page = byPage()
        let now = lock.withLock { () -> Bool in
            let may = ask.mayAsk(byPage: page, at: CACurrentMediaTime())
            if may { sent += 1 }
            return may
        }
        guard now else { return }
        guard let web else { return stop() }
        web.evaluateJavaScript(PageAsk.script) { [weak self] said, _ in
            guard let self else { return }
            // An error is a page that has gone or is loading: the same as one with no show.
            let own = (said as? NSNumber)?.intValue ?? -1
            self.lock.withLock { self.ask.answered(own, at: CACurrentMediaTime()) }
        }
    }
}
