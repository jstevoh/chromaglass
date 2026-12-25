import Foundation

/// What the app does when a Dawn helper under the page ends in the middle of a launch, and
/// what it does when the show's window moves to a screen of another backing scale (PLAN
/// 13-native-6b-14e, 13-native-6c-8, 13-native-6b-14b). The app's half (the window, the web
/// view, the helper's process) builds only on a Mac; the rule is here, in the core, so
/// `npm run macshell -- --core` holds it to known answers with no window and no GPU, as
/// PlateChoice's is.
///
/// What was wrong. Since 13-native-6g the plate a copy plays by default is the page's own,
/// drawn by the Dawn helper and shown on a Metal layer under the page. #1806 made a helper
/// that failed refuse its build, so the next launch of that build plays the page's own WebGPU
/// plate; but the launch in which it failed kept nothing. The page had handed its engine to
/// the helper at its plate's first open (the door `window.__cgMacEngine`, put in before the
/// page's first line, frozen, never taken back), the layer under the page held the helper's
/// last frame, and the performer had a still plate, or a black one, for the rest of the set.
/// A Preview whose helper ended was worse in one way: nothing told the page, and the app never
/// made another one, so every Preview after it in that launch was the wall's plate showing
/// through a cleared box (13-native-6c-8).
///
/// What this decides.
///
/// - `step`: what an ended helper asks of the app. A status of 0 is a helper that was let go
///   (its input closed as the app quits): nothing. The wall's helper ending otherwise, while
///   the Metal plate was the performer's choice or the default, is `takeBack`: the page takes
///   its plate back in the same launch. A measuring run's (`--dawn-plate … --from-page`, not
///   `chosen`) is left as it was, ended and reported, because its results are what it is for
///   and a page that quietly drew its own plate instead would measure the wrong plate. The
///   Preview's helper ending otherwise is `previewDown`: said once on the page, and the
///   Preview is made again at its next open.
/// - `keptScripts`: which of the page's document-start scripts stay when the page takes its
///   plate back. Taking it back means loading the page again without the three that hand
///   the plate to the helper (the Preview's word, engine.js's doors, and the clear page);
///   every other script (the bridge, MIDI, the screens) stays in its order.
/// - `isOpen`: whether a Preview line is the page's `open`, the one line at which an ended
///   Preview's helper is made again (every other line of an engine that is gone is dropped,
///   as it was).
/// - `dpr` and `resize`: what a change of backing scale asks of an open engine (6b-14b).
/// - `note` and `noteScript`: the short note the page shows, and the JavaScript that shows it.
/// - `takeBackScript` (13-native-6b-14i): asks the page to take its plate back where it is,
///   without a reload, and says whether it did. Until this item the take-back reloaded the
///   page, which lost what the page held only in memory: the set's place, an open desk. The
///   page now hears `takenBackEvent` (`src/components/plateMac.ts`, `onPlateTakenBack`),
///   reads its doors as shut from then on and mounts its plate again on its own engine; its
///   `preventDefault` is the answer "taken", and only then is the clearing style (its id
///   `clearStyleId`, set by the app's clear script) taken off. A page from before this item
///   has no listener, answers `false`, and the app reloads it as before.
/// - `openFailed` and `openFailedStatus` (13-native-6b-29): a helper that is alive and cannot
///   open the plate. Reported 2026-12-24: the stage stood on "Starting the graphics" for
///   good, because the open had thrown in the helper (a surface the app named was not there
///   to import), the helper said a fault and lived on, and everything above waits for a
///   helper to end. The fault alone cannot be the rule. Its kind is `crash`, which a message
///   of a type the helper does not know says too, and a look sent before any open, and one
///   frame that threw; a lost device says a fault and the helper mounts again by itself; and
///   "before the first `ready`" is wrong both ways, since those harmless faults come before
///   it and a page that rebuilt its engine can fail its second open an hour in. What makes
///   it final is that an `open` came in and will not be answered with `ready`, which only
///   the helper knows; so it says so, in a line of its own after the fault
///   (`{ "opened": null, "error": … }`, scripts/dawnplate-host.mjs), and `openFailed` is the
///   app's reading of that line: the reason when the line is that word, nil for every other
///   line the helper writes. The app then does what it does for a helper that ended, with
///   `openFailedStatus` as the status: `step` gives a chosen wall's plate back to the page,
///   tells a Preview's, and leaves a measuring run reported.
public enum PlateFallback {
    public enum Plate: String { case wall, draft }
    public enum Step: String { case nothing, takeBack, previewDown }

    public static func step(plate: Plate, status: Int32, chosen: Bool) -> Step {
        guard status != 0 else { return .nothing }
        switch plate {
        case .wall: return chosen ? .takeBack : .nothing
        case .draft: return .previewDown
        }
    }

    /// The status the app gives `step` for a helper that said it could not open the plate.
    /// Not 0, which is a helper let go; and negative, which no process ends with (an exit is
    /// 0 to 255, a signal its number), so the results tell a failed open from a helper's end.
    public static let openFailedStatus: Int32 = -29

    /// The same for a helper that could not give the plate the window's new size, asked as
    /// often as `PlateResizes` allows (13-native-6b-27h), and for one that stopped answering
    /// and was ended for it (`PlateWatch`, 13-native-6b-29b). That one does end, but by the
    /// app's own signal, and the signal's number would say "crashed" of a helper that hung.
    public static let resizeFailedStatus: Int32 = -30
    public static let silentStatus: Int32 = -31

    /// The reason, when `line` (one line of the helper's, parsed) is its word for an open it
    /// could not finish; nil for any other line. The word carries `opened` and no `type`: a
    /// line with a `type` is the engine's wire, the page's to read, whatever else it holds.
    /// `opened` holding anything but an object is the failure, as `resized` is read: null is
    /// what the helper writes, and an object is left for an answer that carries something.
    /// The reason is the first line of its `error` (the rest is a stack, for the results, not
    /// for a refusal's one sentence), at most 200 characters, and never empty.
    public static func openFailed(_ line: [String: Any]) -> String? {
        guard line["type"] == nil, let opened = line["opened"], !(opened is [String: Any]) else { return nil }
        let first = (line["error"] as? String)?
            .split(whereSeparator: \.isNewline).first
            .map { $0.trimmingCharacters(in: .whitespaces) } ?? ""
        return first.isEmpty ? "no reason given" : String(first.prefix(200))
    }

    /// Indices of `sources` that stay: every one not in `plates`, in their order. By source,
    /// not by position, so a script added before or between them later is still kept.
    public static func keptScripts(_ sources: [String], plates: Set<String>) -> [Int] {
        sources.indices.filter { !plates.contains(sources[$0]) }
    }

    /// Whether `line` is the page's `{ "type": "open", ... }`.
    public static func isOpen(_ line: String) -> Bool {
        guard let data = line.data(using: .utf8),
              let m = (try? JSONSerialization.jsonObject(with: data)) as? [String: Any] else { return false }
        return m["type"] as? String == "open"
    }

    /// The page's devicePixelRatio after the window's backing scale went from `from` to `to`.
    /// Scaled, not replaced by `to`: the page's ratio is the backing scale times its zoom
    /// (13-native-6b-14c), and the zoom does not change with the screen. An old or new scale
    /// that is not a positive finite number leaves the ratio as it was.
    public static func dpr(page: Double, from: Double, to: Double) -> Double {
        guard from.isFinite, from > 0, to.isFinite, to > 0, page.isFinite, page > 0 else { return page }
        return page * to / from
    }

    /// The surfaces' new pixels when the canvas at `place`, at the page's ratio `dpr`, no
    /// longer fits surfaces of `surface` pixels; nil when it still does (nothing to ask the
    /// helper). The pixels are the helper's own rounding (PlatePlace.surfacePixels).
    public static func resize(place: PlatePlace, dpr: Double, surface: (width: Int, height: Int)) -> (width: Int, height: Int)? {
        let px = place.pixels(scale: dpr)
        return px == surface ? nil : px
    }

    /// The note, by plate and by what ended it. Plain words for a performer in the middle of a
    /// set: what happened, what plays now, and that nothing needs doing. The reason with the
    /// helper's own words goes in the results; here it is only which of the four things went
    /// wrong, because that is what someone at the show can tell the owner afterwards.
    public static func note(_ plate: Plate, status: Int32) -> String {
        let what: String
        switch status {
        case openFailedStatus: what = "could not open"
        case resizeFailedStatus: what = "could not follow the window's new size"
        case silentStatus: what = "stopped answering"
        default: what = "stopped"
        }
        switch plate {
        case .wall: return "The Metal plate \(what), so the page is drawing the plate itself for the rest of this launch."
        case .draft: return "The Preview's plate \(what). It starts again the next time the Preview opens."
        }
    }

    /// The name of the page's event for a take-back in place. The page spells it in
    /// `src/components/plateMac.ts` (`PLATE_TAKEN_BACK`); `scripts/metalpage.mjs` fires it at
    /// the built page and `scripts/macshell-plate.mjs` reads it from this script, so a change
    /// to either spelling is red in one of them.
    public static let takenBackEvent = "chromaglass:plate-taken-back"

    /// The id of the style the app's clear script puts on the page (the transparent page over
    /// the Metal layer), so that a take-back in place can take it off again.
    public static let clearStyleId = "cg-plate-clear"

    /// The JavaScript that asks the page to take its plate back in place. Its value is `true`
    /// when the page took it (some listener called `preventDefault` on the cancelable event)
    /// and `false` when nothing did, in which case the clear style is left on and the app
    /// falls back to the reload. The style comes off only on `true`: a page that keeps drawing
    /// nothing of its own must not turn opaque black over a layer the reload will clear anyway.
    ///
    /// `words` is the note's sentence, and it goes with the event as its `detail.words`
    /// (13-native-6b-29b). The page that takes the plate back says the loss itself, and then
    /// the note is left off (`noteUnlessKnownScript`), so the sentence has to reach the page's
    /// own account or nobody at the show learns which of the four things went wrong. A page
    /// from before this reads the event's name only and says "stopped", as it did.
    public static func takeBackScript(_ words: String) -> String {
        """
        (() => {
          const detail = { words: \(quoted(words))[0] };
          const taken = !window.dispatchEvent(new CustomEvent('\(takenBackEvent)', { cancelable: true, detail }));
          if (taken) document.getElementById('\(clearStyleId)')?.remove();
          return taken;
        })();
        """
    }

    /// `text` as the source of a JavaScript array of one string. JSON's own escaping leaves
    /// `<` and the two line separators as they are; written out here so the source holds no
    /// `</script>` and no character JavaScript reads as a break.
    static func quoted(_ text: String) -> String {
        let json = (try? JSONSerialization.data(withJSONObject: [text], options: [.withoutEscapingSlashes]))
            .flatMap { String(data: $0, encoding: .utf8) } ?? "[\"\"]"
        return json
            .replacingOccurrences(of: "<", with: "\\u003c")
            .replacingOccurrences(of: "\u{2028}", with: "\\u2028")
            .replacingOccurrences(of: "\u{2029}", with: "\\u2029")
    }

    /// The JavaScript that shows `text` on the page for about eight seconds: a box of its own,
    /// fixed at the top of the window, that takes no pointer (a hand on the plate goes through
    /// it), read out once by a screen reader (`role="status"`). The text goes in as JSON and
    /// is set as `textContent`, never as markup, so no character in it can end the script or
    /// make an element. It says nothing back (the expression is `undefined`), so the web view
    /// has no value to carry home.
    public static func noteScript(_ text: String) -> String {
        return """
        (() => {
          const text = \(quoted(text))[0];
          const n = document.createElement('div');
          n.setAttribute('role', 'status');
          n.textContent = text;
          n.style.cssText = 'position:fixed;top:16px;left:50%;transform:translateX(-50%);z-index:2147483647;max-width:80vw;padding:10px 16px;border-radius:10px;background:rgba(20,20,24,0.92);color:#fff;font:14px/1.4 -apple-system,system-ui,sans-serif;pointer-events:none;transition:opacity 0.6s;';
          (document.body || document.documentElement).appendChild(n);
          setTimeout(() => { n.style.opacity = '0'; }, 8000);
          setTimeout(() => { n.remove(); }, 8800);
        })();
        """
    }

    /// The page's mark that it has said the loss itself (PLAN 13-native-6b-14n): `true` on the
    /// window from the moment the page takes the plate back in place and puts the word on the
    /// desk's status strip, the phone's and the remote's (6b-14j, `publishHelperLost` in
    /// `src/components/plateMac.ts`). `scripts/macshell-lost.mjs` drives that module and
    /// this script on one window, so the two spellings cannot part.
    public static let pageKnowsMark = "__cgPageKnowsHelperLost"

    /// The note, for a page that took the plate back in place: laid only when the page has not
    /// said it itself. Its value is `true` when the note went up and `false` when the page's
    /// own word stands.
    ///
    /// The note sits over the picture for eight seconds, in the window the room sees, and it
    /// is about the machine, not the show; the desk and the phone are where the performer
    /// looks and where the word stays. It was kept until now because the app could not tell a
    /// page with a word of its own from an older one (the app updates by itself, and a show
    /// may be played from an older page). Exactly `true` counts and nothing else, so an older
    /// page, which has no such mark, gets the note as before.
    public static func noteUnlessKnownScript(_ text: String) -> String {
        """
        (() => {
          if (window.\(pageKnowsMark) === true) return false;
          \(noteScript(text))
          return true;
        })();
        """
    }
}
