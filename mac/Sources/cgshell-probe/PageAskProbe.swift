import ChromaGlassShellCore
import Foundation

/// `cgshell-probe pageask <never|ask> [wall=60] [page=60] [seconds=6] [hidden=2-4]
/// [plate=2-4] [engine=4] [hook=1] [still=0]`: a made page feeding a made wall, half a
/// millisecond at a time (PLAN 54n-11g).
///
/// The page draws on its own animation frames, which stop while it is `hidden`, and answers
/// an ask a millisecond later. Its worker draws one frame at a time, `engine` ms each, in
/// the order it was told to, so asks that come faster than it draws wait. While the page's
/// own frames run it turns down an ask closer than 0.6 of a refresh to its last draw, as
/// `drawGate` does. `still` is a page on the screen that draws nothing by itself. During
/// `plate` the helper feeds the wall and the page draws nothing.
///
/// `never` is the wall as it was, which takes what it is sent and asks for nothing; `ask` is
/// `PageAsk`. The wall shows the newest frame sent at each of its refreshes.
func pageAskProbe(_ args: [String]) {
    var o: [String: String] = [:]
    for a in args.dropFirst() {
        let p = a.split(separator: "=", maxSplits: 1).map(String.init)
        if p.count == 2 { o[p[0]] = p[1] }
    }
    func number(_ k: String, _ d: Double) -> Double { o[k].flatMap(Double.init) ?? d }
    func during(_ k: String, _ t: Double) -> Bool {
        guard let s = o[k] else { return false }
        let e = s.split(separator: "-").compactMap { Double($0) }
        return e.count == 2 && t >= e[0] && t < e[1]
    }
    let asks = args.first == "ask"
    let wallHz = number("wall", 60), pageHz = number("page", 60), seconds = number("seconds", 6)
    let engine = number("engine", 4) / 1000, hook = number("hook", 1) == 1, still = number("still", 0) == 1

    var ask = PageAsk()
    var shown = [Int](repeating: 0, count: Int(seconds)), asked = shown
    var nextWall = 0.0, nextPage = 0.0003, lastDraw = -1.0
    var toDraw = 0, drawing: Double?, mostWaiting = 0
    var fresh = false, lastShown = 0.0, longest = 0.0
    var ownFired = false, answer: (at: Double, own: Int)?
    var t = 0.0
    var step = 0
    while t < seconds {
        let s = min(Int(t), shown.count - 1)
        let plate = during("plate", t), hidden = during("hidden", t)
        if t >= nextPage {
            nextPage += 1 / pageHz
            if !hidden {
                ownFired = true
                if !still, !plate, toDraw == 0 { toDraw += 1; lastDraw = t }
            }
        }
        if let d = drawing, t >= d {
            drawing = nil
            fresh = true
            ask.frame(at: t)
        }
        if drawing == nil, toDraw > 0 { toDraw -= 1; drawing = t + engine }
        if let a = answer, t >= a.at { answer = nil; ask.answered(a.own, at: t) }
        if t >= nextWall {
            nextWall += 1 / wallHz
            if fresh || plate {
                shown[s] += 1
                longest = max(longest, t - lastShown)
                lastShown = t
                fresh = false
            }
            if asks, ask.mayAsk(byPage: !plate, at: t) {
                asked[s] += 1
                if hook {
                    answer = (t + 0.001, ownFired ? 1 : 0)
                    ownFired = false
                    if hidden || t - lastDraw >= 0.6 / pageHz { toDraw += 1; lastDraw = t }
                } else { answer = (t + 0.001, -1) }
            }
            mostWaiting = max(mostWaiting, toDraw + (drawing == nil ? 0 : 1))
        }
        step += 1
        t = Double(step) * 0.0005
    }
    out(json(["shown": shown, "asked": asked, "waiting": mostWaiting,
              "longest": (max(longest, seconds - lastShown) * 1000).rounded()]))
}
