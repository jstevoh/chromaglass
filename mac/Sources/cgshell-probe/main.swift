import ChromaGlassShellCore
import Foundation

// The shell's core, driven from a terminal, for `npm run macshell` (scripts/macshell.mjs).
//
// It proves nothing by itself, and is written not to: every line it prints is a fact
// about what the core did (the port it was told, the helper's pid), and the script
// goes and looks, from outside, with its own socket and its own `kill`. A probe that
// printed "ok" for its own work would pass on a core that lied to it.
//
//   cgshell-probe serve --server <dir> --dist <dir> --data <dir> [--port N] [--node <path>] [--packed]
//       Start the show server through `ShowServer` and keep it. One line per event:
//       `ready {json}`, `down {json}`, `gaveup {json}`. Runs until stdin closes, then
//       stops the server and prints `stopped`. Also `state {json}` whenever the
//       helper's word on the licence, Link, OSC or this machine's addresses changes,
//       and for a line `osc <port> <bind>` or `assistant <mode>` on stdin, `answer {json}`.
//       With `--log <file>`, the host log is kept there the way the app keeps it: the
//       helper's down and give-up reasons and its stderr lines (row 32 of Gate A).
//   cgshell-probe hostlog --log <file> crash <signal>|term|fill <bytes>|lines|note <home>|write <kind> <text>
//       The host log alone. `crash` installs the crash handler and raises the signal
//       (the process dies of it); `term` installs the SIGTERM quit, prints `waiting` and
//       exits 0 once the signal's line is written; `fill` writes lines past the cap;
//       `lines` prints what a fresh log reads back from the file, as JSON.
//   cgshell-probe bridge [--license <json>] [--require-signin]
//       Print the bridge exactly as the app injects it.
//   cgshell-probe emit <channel> [<json>] [--door <name>]
//       Print the JavaScript the app evaluates to speak to the page (the bridge's
//       door, or with `--door __cgNativeMidi` the Web MIDI shim's).
//   cgshell-probe ours <port> <url>...
//       One `true` or `false` per address: is it the app's own page?
//   cgshell-probe door <packed|repo> <executable path> [NAME=value]...
//       The licence door's decision for that launch, as JSON: `requireSignIn`, the
//       environment the helper would be started with, what was dropped, and whether
//       the path is a packed app's.
//   cgshell-probe menu <json state>     (ambient, pro, tier, osc, link, assistant, ndi, ndiLine)
//       The Show menu for that state, as JSON.
//   cgshell-probe ndiframe <file>       one bridge-made NDI body through NdiFrame.parse
//   cgshell-probe ndi <stand-in libndi>
//       NDI Out driven against scripts/ndistub/libndi_stub.c (NdiProbe.swift): the
//       switch, sixty frames, refusals, receivers, off, and a licence dropped mid-send.
//   cgshell-probe details <json>        (key, port, httpsPort, hosts, pro, osc)
//       The words of Show Server Details.
//   cgshell-probe oscmode <data dir> [NAME=value]...
//       The OSC choice a launch would start with.
//   cgshell-probe midi in <hex word>... | out <byte>...
//       CoreMIDI's words to the page's bytes, and back. `null` for bytes refused.
//   cgshell-probe midijs
//       Print the Web MIDI shim exactly as the app injects it.
//   cgshell-probe pcm <rate> <channels> <interleaved|planar> <sample>...
//       The `system-audio-pcm` payloads for those samples, one JSON a line, as the
//       JavaScript the app would evaluate. With `--host <ns> --split <frames>` (54i-13a)
//       the samples go in as callbacks of that many frames, each stamped with the host
//       time of its own first frame (nanoseconds, so a tick is 1 ns here), and `--wall
//       <ms>` is the offset to the wall the app would have read.
//   cgshell-probe screensjs
//       Print the Window Management shim exactly as the app injects it.
//   cgshell-probe screens <json displays> [--current <id>] [--pick <id>]
//       What a page on that display is told (`Screens.details`), as JSON. Each display
//       is `{id, label, frame, visible, scale, builtIn}` in AppKit's coordinates, the
//       main screen first, as the app reads NSScreen. `--pick` is the screen chosen for
//       the show in the Projector menu.
//   cgshell-probe opens <json displays> <left> <top> <width> <height>
//       Where a window the page opens at that place goes: the display and the frame.
//   cgshell-probe place <json displays> <on id|none> <show id|none> [--pick <id>] [--frame <json rect>]
//       Where a projector window goes when the screens become these. `--frame` is where the
//       window is now, so a wall that changed its size or its place is told from one that did not.
//   cgshell-probe wall <json {attached, show, pick, before, said}>
//       The Projector menu, the wall and the notice for made-up displays (WallScreens.swift).
//       Each of `attached` is `{id, key, label, builtIn, mirrors, mode, modes}`, a mode
//       `{width, height, hz, scaled}`; `before` is `[{id, mode}]`, `said` the notices already given.
//   cgshell-probe wallpick <data dir> [=<key>|auto]...
//       The screen picked for the show, kept in that folder's show.json: the steps done in
//       order, then what is kept.
//   cgshell-probe underpage <rect line> [scale] [container height]
//       Where the Metal layer goes under the page's canvas, and its surfaces' pixels.
//   cgshell-probe platechoice name [version=…] [number=…] [stamp=…]
//   cgshell-probe platechoice <data dir> <build> [refuse|toggle|check|NAME=value]...
//       View → Plate Drawn by Metal's rule (PlateChoice.swift): the name a build's failure
//       is kept under; or the steps done in order as that build on that folder's show.json,
//       then what is kept and what a launch (a check's, with `check`) plays.
//   cgshell-probe projectorchoice <data dir> [on|off|adopt-on|adopt-off|NAME=value]...
//       View → Projector Drawn by Metal's rule (ProjectorChoice.swift, 13-native-6g-3): the
//       steps done in order on that folder's show.json (`on`/`off` the performer's word,
//       `adopt-…` the old defaults key carried over), then what is kept and what a run plays.
//   cgshell-probe save <folder> <suggested name>
//       The file a download suggested under that name is saved as.
//   cgshell-probe live --root <desktop dir> [--node <path>] [--packed] [--service <name>] [--key <name>=<key>]...
//       The stream's helper through `LiveHelper`, kept until stdin closes (then
//       `stopped`). A line `ask <tag> <json>` is the bridge's `live` message as the app
//       gets it (`{op, …}`), answered `answer {tag, value, error}`; `media <base64>` is a body the
//       page POSTed, answered `media {ok}`; `wire <base64>` only asks LiveWire whether
//       a body is the page's (`records {n}`, null when refused); `counts` prints the
//       helper's counts. What the helper tells the page is `event {json}`. The keys are
//       kept in the login Keychain under `--service` (a check's own by default; none on
//       Linux), and a `--key` stands in for one there; each time the helper asks for a
//       key, `key {name}` says so.
//   cgshell-probe updates
//       The updater's rules (`UpdateRules`) with stand-ins for Sparkle, the clock and the
//       show, one JSON command a line on stdin: `{"start":{"current","auto","off"}}`
//       first, then `{"busy":<why or null>}`, `{"quiet":<bool>}`, `{"fire":true}` (the
//       earliest timer runs), `{"check":true}` (the performer's Check for Updates),
//       `{"act":true}`, `{"auto":<bool>}`, `{"install":true}`, `{"offReason":{packed,
//       hasFeed,env}}` (why a launch would not look, in `said`), `{"answer":<bool>}` (to
//       the last question), or what Sparkle said: `{"sparkle":"found"|"notFound"|
//       "ready"|"window"|"failed","version","message"}`. After each, one line `step
//       {json}`: the state, the menu item, and everything the rules did so far (notes,
//       dialogs, questions, what they asked Sparkle for, the timers waiting, the switch
//       saved, what the assistant was told).

func out(_ text: String) {
    FileHandle.standardOutput.write((text + "\n").data(using: .utf8)!)
}

func json(_ object: [String: Any]) -> String {
    guard let data = try? JSONSerialization.data(withJSONObject: object, options: [.sortedKeys]),
          let text = String(data: data, encoding: .utf8) else { return "{}" }
    return text
}

var args = Array(CommandLine.arguments.dropFirst())
func option(_ name: String) -> String? {
    guard let at = args.firstIndex(of: name), at + 1 < args.count else { return nil }
    let value = args[at + 1]
    args.removeSubrange(at...(at + 1))
    return value
}
func flag(_ name: String) -> Bool {
    guard let at = args.firstIndex(of: name) else { return false }
    args.remove(at: at)
    return true
}

guard let mode = args.first else {
    out("usage: cgshell-probe serve|hostlog|bridge|emit|ours|door|fingers|menu|details|ndi|ndiframe|oscmode|midi|midijs|pcm|screensjs|screens|opens|place|platechoice|platefallback|platesurfaces|platewatch|platewalls|platestage|save|live|updates …")
    exit(64)
}
args.removeFirst()

switch mode {
case "serve":
    guard let server = option("--server"), let dist = option("--dist"), let data = option("--data") else {
        out("serve needs --server, --dist and --data")
        exit(64)
    }
    let node = option("--node").map { [$0] } ?? ["/usr/bin/env", "node"]
    let config = ShowServer.Config(
        node: node,
        serverRoot: URL(fileURLWithPath: server),
        dist: URL(fileURLWithPath: dist),
        dataDir: URL(fileURLWithPath: data),
        firstPort: option("--port").flatMap { Int($0) } ?? 3000,
        // `--packed`: the environment as a packed app would hand it on (LicenceDoor),
        // so the check can try a shipped app's door against the real server.
        environment: LicenceDoor.decide(packed: flag("--packed"), environment: ProcessInfo.processInfo.environment).environment
    )
    let show = ShowServer(config: config)
    let log = option("--log").map { HostLog(file: URL(fileURLWithPath: $0)) }
    show.onStderr = { line in log?.write("stderr", line) }
    show.onReady = { ready in
        out("ready " + json([
            "port": ready.port, "pid": Int(ready.pid), "key": show.key, "restarts": ready.restarts,
            "licenseTier": (ready.license["tier"] as? String) ?? "",
        ]))
    }
    show.onDown = { why in log?.write("helper", why); out("down " + json(["why": why])) }
    show.onGaveUp = { why in log?.write("helper", "gave up: " + why); out("gaveup " + json(["why": why])) }
    // What the Show menu is drawn from, and the one thing it asks of the helper.
    show.onState = { said in
        var plain = said
        plain.removeValue(forKey: "event")
        out("state " + json(plain))
    }
    show.start()
    // Held open by the script; EOF is its word to stop. A line `osc <port> <bind>` or
    // `assistant <mode>` is one of the menu's questions, asked through the same class
    // the app asks through.
    while let line = readLine(strippingNewline: true) {
        let words = line.split(separator: " ").map(String.init)
        let question: [String: Any]
        if words.count == 3, words[0] == "osc", let port = Int(words[1]) {
            question = ["do": "osc", "port": port, "bind": words[2]]
        } else if words.count == 2, words[0] == "assistant" {
            question = ["do": "assistant", "mode": words[1]]
        } else { continue }
        show.ask(question) { answer in
            var plain = answer
            plain.removeValue(forKey: "event")
            out("answer " + json(plain))
        }
    }
    show.stop()
    out("stopped")
case "hostlog":
    guard let path = option("--log"), let what = args.first else { out("hostlog needs --log and a step"); exit(64) }
    let log = HostLog(file: URL(fileURLWithPath: path))
    switch what {
    case "crash":
        guard args.count == 2, let sig = Int32(args[1]) else { exit(64) }
        log.catchCrashes()
        log.write("start", "probe \(getpid())")
        raise(sig)
        // Only reached if the signal did not end the process, which is the failure the
        // check looks for.
        out("survived")
    case "term":
        log.catchCrashes()
        log.quitOnTerm { exit(0) }
        out("waiting")
        dispatchMain()
    case "fill":
        guard args.count == 2, let bytes = Int(args[1]) else { exit(64) }
        let line = String(repeating: "x", count: 400)
        var written = 0
        var n = 0
        while written < bytes {
            log.write("fill", "\(n) \(line)")
            written += 440
            n += 1
        }
        out(json(["lines": n]))
    case "lines":
        out(json(["lines": log.lines()]))
    case "note":
        // `note <home>`: the lines as the app's bridge hands them to a feedback note.
        guard args.count == 2 else { exit(64) }
        out(json(["lines": log.forNote(home: args[1])]))
    case "write":
        guard args.count == 3 else { exit(64) }
        log.write(args[1], args[2])
    default:
        exit(64)
    }
case "bridge":
    var license: [String: Any] = [:]
    if let text = option("--license"), let data = text.data(using: .utf8),
       let parsed = try? JSONSerialization.jsonObject(with: data), let object = parsed as? [String: Any] {
        license = object
    }
    do {
        out(try Bridge.script(license: license, requireSignIn: flag("--require-signin"), startsBefore: option("--starts-before").flatMap { Int($0) } ?? 0))
    } catch {
        out("bridge failed: \(error)")
        exit(1)
    }
case "emit":
    let door = option("--door") ?? "__cgNativeEmit"
    guard let channel = args.first else { exit(64) }
    var payload: Any?
    if args.count > 1, let data = "[\(args[1])]".data(using: .utf8),
       let parsed = try? JSONSerialization.jsonObject(with: data), let list = parsed as? [Any], let first = list.first {
        payload = first
    }
    out(Bridge.emit(channel: channel, payload: payload, door: door))
case "ours":
    guard let port = args.first.flatMap({ Int($0) }) else { exit(64) }
    for address in args.dropFirst() { out(Bridge.isOurs(URL(string: address), port: port) ? "true" : "false") }
case "door":
    guard args.count >= 2 else { exit(64) }
    var env: [String: String] = [:]
    for pair in args.dropFirst(2) {
        let cut = pair.split(separator: "=", maxSplits: 1, omittingEmptySubsequences: false)
        env[String(cut[0])] = cut.count > 1 ? String(cut[1]) : ""
    }
    let check = env.removeValue(forKey: "--build-check-key")
    let decision = LicenceDoor.decide(packed: args[0] == "packed", environment: env, buildCheckKey: check)
    out(json([
        "requireSignIn": decision.requireSignIn, "environment": decision.environment, "dropped": decision.dropped,
        "pathIsPacked": LicenceDoor.isPacked(executable: URL(fileURLWithPath: args[1])),
    ]))
case "menu", "details":
    guard let text = args.first, let data = text.data(using: .utf8),
          let said = (try? JSONSerialization.jsonObject(with: data)) as? [String: Any] else { exit(64) }
    let osc = (said["osc"] as? String).flatMap(ShowMenu.OscMode.init(rawValue:)) ?? .off
    let pro = (said["pro"] as? Bool) ?? false
    if mode == "menu" {
        let state = ShowMenu.State(ambient: (said["ambient"] as? Bool) ?? false, pro: pro, tier: (said["tier"] as? String) ?? "free", oscMode: osc, link: (said["link"] as? Bool) ?? false,
                                   assistant: (said["assistant"] as? String).flatMap(ShowMenu.AssistantMode.init(rawValue:)) ?? .off,
                                   ndiOn: (said["ndi"] as? Bool) ?? false, ndiLine: (said["ndiLine"] as? String) ?? NdiText.idle)
        out(json(["items": ShowMenu.items(state).map(\.json), "learnMoreOpensAccount": ShowMenu.learnMoreOpensAccount(tier: state.tier)]))
    } else {
        out(ShowMenu.details(key: (said["key"] as? String) ?? "", port: ShowServer.int(said["port"]) ?? 3000, httpsPort: ShowServer.int(said["httpsPort"]),
                             hosts: (said["hosts"] as? [String]) ?? [], pro: pro, oscMode: osc))
    }
case "oscmode":
    guard let dir = args.first else { exit(64) }
    var env: [String: String] = [:]
    for pair in args.dropFirst() {
        let cut = pair.split(separator: "=", maxSplits: 1, omittingEmptySubsequences: false)
        env[String(cut[0])] = cut.count > 1 ? String(cut[1]) : ""
    }
    let chosen = ShowStore(dataDir: URL(fileURLWithPath: dir)).oscMode(environment: env)
    out(json(["mode": chosen.rawValue, "bind": chosen.bind]))
case "handover":
    // The hand-over on a throwaway pair of folders (PLAN.md 54n-2c, Handover.swift):
    // `handover carry <from> <to>`, `handover take <dir>`, `handover from KEY=VALUE…`.
    guard let step = args.first else { exit(64) }
    switch step {
    case "carry" where args.count == 3:
        let done = Handover.carry(from: URL(fileURLWithPath: args[1]), to: URL(fileURLWithPath: args[2]))
        out(json(["ran": done.ran, "carried": done.carried, "kept": done.kept]))
    case "take" where args.count == 2:
        out(json(["kit": Handover.takeKit(dataDir: URL(fileURLWithPath: args[1])) ?? NSNull()]))
    case "from":
        var env: [String: String] = [:]
        for pair in args.dropFirst() {
            let cut = pair.split(separator: "=", maxSplits: 1, omittingEmptySubsequences: false)
            env[String(cut[0])] = cut.count > 1 ? String(cut[1]) : ""
        }
        out(json(["from": Handover.electronFolder(environment: env)?.path ?? NSNull()]))
    default:
        exit(64)
    }
case "midi":
    guard let way = args.first else { exit(64) }
    if way == "in" {
        let words = args.dropFirst().compactMap { UInt32($0, radix: 16) }
        out(json(["messages": Midi.messages(fromUMP: words).map { $0.map { Int($0) } }]))
    } else {
        let bytes = args.dropFirst().compactMap { Int($0) }
        let whole = bytes.count == args.count - 1 && bytes.allSatisfy { (0...255).contains($0) }
        var value: Any = NSNull()
        if whole, let words = Midi.ump(fromBytes: bytes.map({ UInt8($0) })) { value = words.map { String($0, radix: 16) } }
        out(json(["words": value]))
    }
case "midijs":
    do { out(try Bridge.midiScript()) } catch { out("midi.js failed: \(error)"); exit(1) }
case "pcm":
    let host = option("--host").flatMap { Double($0) }
    let split = option("--split").flatMap { Int($0) } ?? 0
    let wall = option("--wall").flatMap { Double($0) }
    guard args.count >= 3, let rate = Double(args[0]), let channels = Int(args[1]) else { exit(64) }
    var packer = PcmPacker(sampleRate: rate)
    packer.hostToWallMs = wall
    let samples = args.dropFirst(3).map { Float($0) ?? .nan }
    if let host, split > 0, channels > 0, args[2] == "interleaved" {
        var frame = 0
        while frame * channels < samples.count {
            let end = min(samples.count, (frame + split) * channels)
            let stamp = UInt64((host + Double(frame) * 1e9 / rate).rounded())
            packer.add(Array(samples[(frame * channels)..<end]), channels: channels, host: stamp)
            frame += split
        }
    } else {
        packer.add(samples, channels: channels, interleaved: args[2] == "interleaved")
    }
    for payload in packer.drain() { out(Bridge.emit(channel: "system-audio-pcm", payload: payload)) }
case "screensjs":
    do { out(try Bridge.screensScript()) } catch { out("screens.js failed: \(error)"); exit(1) }
case "screens", "opens", "place":
    let current = option("--current").flatMap { UInt32($0) }
    let pick = option("--pick").flatMap { UInt32($0) }
    let at = option("--frame").flatMap { try? JSONSerialization.jsonObject(with: Data($0.utf8)) }
    guard let text = args.first, let data = text.data(using: .utf8),
          let list = (try? JSONSerialization.jsonObject(with: data)) as? [Any] else { exit(64) }
    let displays = list.compactMap { Screens.Display(json: $0) }
    guard displays.count == list.count else { out("a display could not be read"); exit(64) }
    if mode == "screens" {
        out(json(Screens.details(displays, current: current, pick: pick)))
    } else if mode == "opens" {
        let n = args.dropFirst().compactMap { Double($0) }
        guard n.count == 4 else { exit(64) }
        let on = Screens.screen(forPage: n[0], n[1], n[2], n[3], in: displays)
        out(json(["display": on.map { Int($0.id) } ?? NSNull(), "frame": Screens.appKit(fromPage: n[0], n[1], n[2], n[3], in: displays).json]))
    } else {
        guard args.count >= 3 else { exit(64) }
        let id = { (s: String) in UInt32(s) }
        switch Screens.placement(on: id(args[1]), displays: displays, show: id(args[2]), pick: pick, frame: Screens.Rect(json: at)) {
        case .fill(let to): out(json(["fill": Int(to)]))
        case .park: out(json(["park": Screens.parked(on: displays.first { $0.id == id(args[2]) }?.visible ?? displays[0].visible).json]))
        case .stay: out(json(["stay": true]))
        }
    }
case "wallpermit":
    // May a launch draw on an outside screen (WallPermit.swift): the displays, CHROMAGLASS_WALL's
    // value or "unset", then the app's arguments. Prints the answer and the displays as marked.
    guard args.count >= 2, let list = (try? JSONSerialization.jsonObject(with: Data(args[0].utf8))) as? [Any] else { exit(64) }
    let displays = list.compactMap { Screens.Display(json: $0) }
    guard displays.count == list.count else { out("a display could not be read"); exit(64) }
    let allowed = WallPermit.allowed(environment: args[1] == "unset" ? [:] : ["CHROMAGLASS_WALL": args[1]], arguments: Array(args.dropFirst(2)))
    out(json(["allowed": allowed, "off": WallPermit.mark(displays, allowed: allowed).filter(\.off).map { Int($0.id) }]))
case "wallcopy":
    // What a launch says when macOS copies its screen onto the projector (WallPermit.copied): the
    // displays as `wall` takes them, then CHROMAGLASS_WALL's value or "unset" and the arguments.
    guard args.count >= 2, let list = (try? JSONSerialization.jsonObject(with: Data(args[0].utf8))) as? [Any] else { exit(64) }
    let attached = list.compactMap { WallScreens.Attached(json: $0) }
    guard attached.count == list.count else { out("a display could not be read"); exit(64) }
    let allowed = WallPermit.allowed(environment: args[1] == "unset" ? [:] : ["CHROMAGLASS_WALL": args[1]], arguments: Array(args.dropFirst(2)))
    out(json(["warning": WallPermit.copied(attached, allowed: allowed) ?? NSNull()]))
case "wall":
    // The Projector menu and its notices on made-up displays (WallScreens.swift): args[0] is
    // {attached, show, pick, before: [{id, mode}], said}.
    guard let d = args.first.flatMap({ try? JSONSerialization.jsonObject(with: Data($0.utf8)) }) as? [String: Any],
          let list = d["attached"] as? [Any] else { exit(64) }
    let attached = list.compactMap { WallScreens.Attached(json: $0) }
    guard attached.count == list.count else { out("a display could not be read"); exit(64) }
    var before: [UInt32: WallScreens.Mode] = [:]
    for was in (d["before"] as? [[String: Any]]) ?? [] {
        if let id = (was["id"] as? NSNumber)?.uint32Value, let mode = WallScreens.Mode(json: was["mode"]) { before[id] = mode }
    }
    let state = WallScreens.State(attached: attached, show: (d["show"] as? NSNumber)?.uint32Value, pick: d["pick"] as? String, before: before)
    let told = Set((d["said"] as? [String]) ?? [])
    let notice = WallScreens.notice(state, said: told)
    out(json(["menu": WallScreens.menu(state).map(\.json), "wall": state.wall.map { Int($0.id) } ?? NSNull(), "swapped": state.swapped,
              "mirrored": WallScreens.mirrored(attached).map { Int($0) }, "spent": WallScreens.spent(told, state).sorted(),
              "notice": notice.map { ["id": $0.id, "title": $0.title, "text": $0.text, "button": $0.button] } ?? NSNull()]))
case "wallpick":
    // The kept pick on a throwaway data folder: "=<key>" picks, "auto" clears; prints what is kept.
    guard let dir = args.first else { exit(64) }
    let kept = WallScreens.Pick(store: ShowStore(dataDir: URL(fileURLWithPath: dir)))
    for word in args.dropFirst() {
        if word == "auto" { kept.set(nil) } else if word.hasPrefix("=") { kept.set(String(word.dropFirst())) } else { exit(64) }
    }
    out(json(["key": kept.key() ?? NSNull()]))
case ShowMode.watchWord:
    // The process that puts the Mac back after a crash, as the app starts it (main.swift).
    guard args.count >= 3, let parent = Int32(args[0]), args[2] == "pretend" else { exit(64) }
    let folder = URL(fileURLWithPath: args[1])
    ShowMode.watch(parent: parent, keeper: ShowMode.Keeper(dataDir: folder, settings: PretendSettings(dataDir: folder)), every: 0.1)
case "showmode":
    // Show mode (ShowMode.swift) on made-up settings in a throwaway folder (args[0]). The
    // words after it are done in turn: "on" (with the watcher) and "on-alone" (without) print
    // the report, "quiet-again" is the one-time step done during the show, "off" whether all is back, "recover" whether to turn it on again, "leave"
    // is a quit, and "wait" sits there until this process is killed.
    guard let dir = args.first else { exit(64) }
    let folder = URL(fileURLWithPath: dir)
    let keeper = ShowMode.Keeper(dataDir: folder, settings: PretendSettings(dataDir: folder))
    for word in args.dropFirst() {
        switch word {
        case "on": out(json(keeper.begin { _ = ShowMode.startWatcher(Bundle.main.executableURL!, dataDir: folder, pretend: true) }.json))
        case "on-alone": out(json(keeper.begin {}.json))
        case "quiet-again": out(json(["quiet": keeper.quietAgain().rawValue]))
        case "off": out(json(["back": keeper.end()]))
        case "recover": out(json(["again": keeper.recover()]))
        case "leave": keeper.leaving()
        case "wait": while true { sleep(60) }
        default: exit(64)
        }
    }
case "showmodelines":
    // What the menu says under the switch: {report: {quiet, night, corners}, attached, show, sound, battery}.
    guard let d = args.first.flatMap({ try? JSONSerialization.jsonObject(with: Data($0.utf8)) }) as? [String: Any],
          let r = d["report"] as? [String: Any], let quiet = (r["quiet"] as? String).flatMap(ShowMode.Quiet.init(rawValue:)), let corners = r["corners"] as? Bool,
          let list = d["attached"] as? [Any] else { exit(64) }
    let there = list.compactMap { WallScreens.Attached(json: $0) }
    guard there.count == list.count else { exit(64) }
    out(json(["lines": ShowMode.lines(ShowMode.Report(quiet: quiet, night: r["night"] as? Bool, corners: corners), wall: there, show: (d["show"] as? NSNumber)?.uint32Value, pick: nil,
                                      around: ShowMode.Around(soundOnScreen: d["sound"] as? String, onBattery: d["battery"] as? Bool)).map(\.json)]))
case "fingers":
    // The touch screen's region as the app reads it (FingerRegion.swift): args[0] is the
    // body the page posts, each later "x,y" a finger asked about; prints the rectangles kept,
    // which fingers land on them, and one batch as the page would hear it; "nil" for a body
    // that is not a region.
    let body = args.first.flatMap { $0.data(using: .utf8) }.flatMap { try? JSONSerialization.jsonObject(with: $0, options: [.fragmentsAllowed]) }
    guard let region = FingerRegion.parse(body) else { out("nil"); break }
    let hits = args.dropFirst().map { point -> Bool in
        let xy = point.split(separator: ",").compactMap { Double($0) }
        return xy.count == 2 && region.contains(x: xy[0], y: xy[1])
    }
    out(json([
        "rects": region.rects.map { ["x": $0.x, "y": $0.y, "w": $0.w, "h": $0.h] },
        "hits": hits,
        "batch": FingerRegion.batch(phase: "move", fingers: [(id: 3, x: 10.123, y: 20.456)]),
        "flip": [FingerRegion.topDown(y: 10, height: 100, flipped: true), FingerRegion.topDown(y: 10, height: 100, flipped: false)],
    ]))
case "mousepress":
    // The pointer's press as the app reads it (MousePress.swift): each argument is an event,
    // "down", "drag" or "up", with "+plate", "+option" and "+fingers" for what holds as it
    // comes; prints the phase sent for each ("-" for nothing) and the id it goes under.
    var press = MousePress()
    let phases = args.map { said -> String in
        let parts = said.split(separator: "+").map(String.init)
        guard let event = parts.first.flatMap(MousePress.Event.init(rawValue:)) else { exit(64) }
        return press.phase(event, onPlate: parts.contains("plate"), option: parts.contains("option"), fingers: parts.contains("fingers")) ?? "-"
    }
    out(json(["id": MousePress.id, "phases": phases, "down": press.down]))
case "starts":
    // The count the page's how-to-press hints go by (StartCount.swift), on a throwaway data
    // folder: one start taken, `check` as a measuring launch takes it.
    guard let dir = args.first else { exit(64) }
    out(json(["startsBefore": StartCount(store: ShowStore(dataDir: URL(fileURLWithPath: dir))).take(check: args.dropFirst().first == "check")]))
case "lines":
    // The plate's pipe cut into lines (PLAN 13-native-11, LineReader.swift). `lines cut <text>`:
    // the text, given in pieces of every size from one byte to all of it, must come out as the
    // same lines each time. `lines time <MB>`: one line of that length in the pipe's own 64 KB
    // pieces, through the reader and through the loop it replaced, in seconds each.
    guard args.count == 2 else { exit(64) }
    func fed(_ whole: Data, by size: Int, _ take: (Data) -> [Data]) -> [Data] {
        stride(from: 0, to: whole.count, by: size).flatMap { take(whole.subdata(in: $0..<min($0 + size, whole.count))) }
    }
    if args[0] == "cut" {
        let whole = Data(args[1].utf8)
        let sets = (1...max(1, whole.count)).map { size -> [String] in
            var reader = LineReader()
            return fed(whole, by: size) { reader.take($0) }.map { String(decoding: $0, as: UTF8.self) }
        }
        out(json(["lines": sets[0], "sizes": sets.count, "same": sets.allSatisfy { $0 == sets[0] }]))
    } else {
        guard let mb = Int(args[1]), mb > 0 else { exit(64) }
        let whole = Data(repeating: 0x31, count: mb << 20) + Data([0x0a])
        func timed(_ take: (Data) -> [Data]) -> [String: Any] {
            let from = DispatchTime.now().uptimeNanoseconds
            let lines = fed(whole, by: 65_536, take)
            return ["seconds": Double(DispatchTime.now().uptimeNanoseconds - from) / 1e9, "lines": lines.count, "bytes": lines.first?.count ?? 0]
        }
        var reader = LineReader()
        // The loop as it stood in DawnPlate's `heard`, kept here as the control.
        var pending = Data()
        out(json(["reader": timed { reader.take($0) }, "before": timed { piece in
            pending.append(piece)
            var lines: [Data] = []
            while let nl = pending.firstIndex(of: 0x0a) {
                lines.append(Data(pending[pending.startIndex..<nl]))
                pending.removeSubrange(pending.startIndex...nl)
            }
            return lines
        }]))
    }
case "platechoice":
    // View → Plate Drawn by Metal's rule on a throwaway data folder (PLAN 13-native-6g,
    // PlateChoice.swift). A word with `=` in it is a pair (the environment's, or the parts of
    // a build's name); any other is a step, done in the order given.
    guard let dir = args.first else { exit(64) }
    var pairs: [String: String] = [:]
    var steps: [String] = []
    for word in args.dropFirst(dir == "name" ? 1 : 2) {
        let cut = word.split(separator: "=", maxSplits: 1, omittingEmptySubsequences: false)
        if cut.count > 1 { pairs[String(cut[0])] = String(cut[1]) } else { steps.append(word) }
    }
    if dir == "name" {
        let stamp = pairs["stamp"].flatMap { Double($0) }.map { Date(timeIntervalSince1970: $0) }
        out(json(["build": PlateChoice.build(version: pairs["version"], number: pairs["number"], stamp: stamp)]))
        break
    }
    guard args.count > 1 else { exit(64) }
    let choice = PlateChoice(store: ShowStore(dataDir: URL(fileURLWithPath: dir)), build: args[1])
    var check = false
    for step in steps {
        switch step {
        case "refuse": choice.refuse()
        case "toggle": choice.toggle()
        case "check": check = true
        default: exit(64)
        }
    }
    let kept = choice.kept()
    let forced = PlateChoice.forced(environment: pairs)
    var said: [String: Any] = ["default": PlateChoice.onByDefault, "next": choice.next, "plays": choice.plays(forced: forced, check: check)]
    if let word = kept.word { said["word"] = word }
    if let refusedBy = kept.refusedBy { said["refusedBy"] = refusedBy }
    if let forced { said["forced"] = forced }
    out(json(said))
case "projectorchoice":
    // View → Projector Drawn by Metal's rule on a throwaway data folder (PLAN 13-native-6g-3,
    // ProjectorChoice.swift). A word with `=` is the environment's; any other is a step.
    guard let dir = args.first else { exit(64) }
    let choice = ProjectorChoice(store: ShowStore(dataDir: URL(fileURLWithPath: dir)))
    var pairs: [String: String] = [:]
    var adopted: [Bool] = []
    for word in args.dropFirst() {
        let cut = word.split(separator: "=", maxSplits: 1, omittingEmptySubsequences: false)
        if cut.count > 1 { pairs[String(cut[0])] = String(cut[1]); continue }
        switch word {
        case "on": choice.set(true)
        case "off": choice.set(false)
        case "adopt-on": adopted.append(choice.adopt(old: true))
        case "adopt-off": adopted.append(choice.adopt(old: false))
        default: exit(64)
        }
    }
    let forced = ProjectorChoice.forced(environment: pairs)
    var said: [String: Any] = ["default": ProjectorChoice.onByDefault, "chosen": choice.chosen(forced: forced), "adopted": adopted]
    if let word = choice.word() { said["word"] = word }
    if let forced { said["forced"] = forced }
    out(json(said))
case "platewalls":
    // Which surface the helper may draw into next when its frames go to more than one
    // wall (PLAN 13-native-1h; PlateWalls.swift). The harness gives every input:
    //   free <carried JSON: one array of frame numbers per wall> <busy JSON: one array per wall> <taken JSON>
    //   half <bits>...   each sixteen-bit float's value, as the projector's look reads a half-float wall
    //   pool <in flight> <walls>   how many surfaces the helper is given
    if args.first == "half" {
        let bits = args.dropFirst().map { UInt16($0) }
        guard !bits.isEmpty, !bits.contains(nil) else { exit(64) }
        out(json(["values": bits.map { Double(PlateWalls.half($0!)) }.map { $0.isFinite ? $0 as Any : String(describing: $0) }]))
        break
    }
    if args.first == "pool" {
        guard args.count == 3, let inFlight = Int(args[1]), let walls = Int(args[2]) else { exit(64) }
        out(json(["pool": PlateWalls.pool(inFlight: inFlight, walls: walls)]))
        break
    }
    guard args.count == 4, args[0] == "free" else { exit(64) }
    func lists(_ word: String) -> [[UInt32]] {
        guard let a = (try? JSONSerialization.jsonObject(with: Data(word.utf8))) as? [[Int]] else { exit(64) }
        return a.map { $0.map { UInt32($0) } }
    }
    guard let taken = (try? JSONSerialization.jsonObject(with: Data(args[3].utf8))) as? [Int] else { exit(64) }
    let free = PlateWalls.free(carried: lists(args[1]), busy: lists(args[2]).map { Set($0) }, taken: Set(taken))
    out(json(["free": free.map { $0 as Any } ?? NSNull()]))

case "platestage":
    // The size the helper's plate is drawn at while a projector wall is up (PLAN
    // 13-native-1h-2; PlateStage.swift). The harness gives every input:
    //   word <line JSON>                           what a line from the page says about the stage
    //   pixels <stage JSON [w,h] or null> <box width> <box height> <0|1 inside>
    //   wall <width points> <height points> <scale>   the stage a plate-fed wall tells the page
    guard let what = args.first else { exit(64) }
    let rest = Array(args.dropFirst())
    switch (what, rest.count) {
    case ("word", 1):
        guard let line = try? JSONSerialization.jsonObject(with: Data(rest[0].utf8), options: [.fragmentsAllowed]) else { exit(64) }
        switch PlateStage.word(line) {
        case .other: out(json(["word": "other"]))
        case .lifted: out(json(["word": "lifted"]))
        case .at(let width, let height): out(json(["word": "at", "width": width, "height": height]))
        }
    case ("pixels", 4):
        guard let said = try? JSONSerialization.jsonObject(with: Data(rest[0].utf8), options: [.fragmentsAllowed]),
              let bw = Int(rest[1]), let bh = Int(rest[2]) else { exit(64) }
        var stage: (width: Int, height: Int)?
        if let pair = said as? [Int], pair.count == 2 { stage = (pair[0], pair[1]) } else if !(said is NSNull) { exit(64) }
        let px = PlateStage.pixels(stage: stage, box: (bw, bh), inside: rest[3] == "1")
        out(json(["width": px.width, "height": px.height]))
    case ("wall", 3):
        guard let w = Double(rest[0]), let h = Double(rest[1]), let s = Double(rest[2]) else { exit(64) }
        let px = PlateStage.wall(width: w, height: h, scale: s)
        out(json(["width": px.width, "height": px.height]))
    default:
        exit(64)
    }

case "platerung":
    // The surfaces' size while the governor holds the plate below its wall (PLAN
    // 13-native-1h-2d; PlateRung.swift). The harness gives everything that happens, in
    // order: ["stage", w, h] or ["stage"] (no wall), ["open"], ["drew", w, h, frames] and
    // ["outgrew", w, h]. One answer for each: how many times new surfaces were asked for,
    // at which of its frames the first was, and the size held after it (null: the stage's).
    guard args.count == 1, let events = (try? JSONSerialization.jsonObject(with: Data(args[0].utf8))) as? [[Any]] else { exit(64) }
    var rung = PlateRung()
    var said: [[String: Any]] = []
    for event in events {
        guard let what = event.first as? String else { exit(64) }
        let n = event.dropFirst().compactMap { $0 as? Int }
        guard n.count == event.count - 1 else { exit(64) }
        var refits = 0, at = 0
        switch (what, n.count) {
        case ("stage", 0): rung.stage(nil)
        case ("stage", 2): rung.stage((n[0], n[1]))
        case ("open", 0): rung.opened()
        case ("drew", 3):
            for i in 0..<max(0, n[2]) where rung.drew(n[0], n[1]) { refits += 1; if at == 0 { at = i + 1 } }
        case ("outgrew", 2): if rung.outgrew(n[0], n[1]) { refits = 1; at = 1 }
        default: exit(64)
        }
        said.append(["refits": refits, "at": at, "size": rung.size.map { [$0.width, $0.height] as Any } ?? NSNull()])
    }
    out(json(["said": said]))

case "plateclock":
    // Which display's refresh asks the helper for a frame while a wall is fed (PLAN
    // 13-native-1h-2h; PlateClock.swift). The harness gives every refresh and every change
    // in order, as [what, microseconds]: "own" and "fed" are refreshes of the two links,
    // "on" and "off" a wall fed and no longer. The answer is one 0 or 1 for each refresh.
    // With the rates of the two walls' screens after the events, a "rate" event reads how
    // many frames a second are asked for at that moment (13-native-1h-2j).
    guard args.count == 1 || args.count == 3, let events = (try? JSONSerialization.jsonObject(with: Data(args[0].utf8))) as? [[Any]] else { exit(64) }
    let screens = args.dropFirst().map { Double($0) }
    guard !screens.contains(nil) else { exit(64) }
    var clock = PlateClock()
    var asks: [Int] = []
    var rates: [Double] = []
    for event in events {
        guard event.count == 2, let what = event[0] as? String, let micros = event[1] as? Int else { exit(64) }
        let now = Double(micros) / 1_000_000
        switch what {
        case "on": clock.feed(true, at: now)
        case "off": clock.feed(false, at: now)
        case "rate":
            guard screens.count == 2, let own = screens[0] else { exit(64) }
            rates.append(clock.rate(own: own, fed: screens[1], at: now))
        default:
            guard let link = PlateClock.Link(rawValue: what) else { exit(64) }
            asks.append(clock.asks(link, at: now) ? 1 : 0)
        }
    }
    out(json(["asks": asks, "rates": rates]))

case "plateminute":
    // What the helper's plate did since it was last asked (PLAN 54r-1n-s2; PlateMinute.swift).
    // The harness gives what happened in order, as [what, microseconds]: "began", a "frame",
    // a frame "fed" to a wall as well, a "read", and a "reset" (a read that starts the counts
    // again). The answer is one [frames, fed, microseconds counted, longest gap in
    // microseconds] for each read and reset.
    guard args.count == 1, let events = (try? JSONSerialization.jsonObject(with: Data(args[0].utf8))) as? [[Any]] else { exit(64) }
    var minute = PlateMinute()
    var reads: [[Int]] = []
    for event in events {
        guard event.count == 2, let what = event[0] as? String, let micros = event[1] as? Int else { exit(64) }
        let now = Double(micros) / 1_000_000
        switch what {
        case "began": minute.began(at: now)
        case "frame": minute.took(at: now, fed: false)
        case "fed": minute.took(at: now, fed: true)
        case "read", "reset":
            let r = minute.read(at: now, reset: what == "reset")
            reads.append([r.frames, r.fed, Int((r.seconds * 1_000_000).rounded()), Int((r.gap * 1_000_000).rounded())])
        default: exit(64)
        }
    }
    out(json(["reads": reads]))

case "platefallback":
    // What an ended helper asks of the app, and what a change of screen asks of an open
    // engine (PLAN 13-native-6b-14e, 6c-8, 6b-14b; PlateFallback.swift). The harness gives
    // every input, so the probe holds no answer of its own:
    //   step <wall|draft> <status> <0|1 chosen>   open <line>   keep <plates JSON> <sources JSON>
    //   dpr <page> <from> <to>   resize <rect line> <dpr> <width> <height>   note <wall|draft> <status>
    //   takeback <text> (the in-place take-back's event, the clear style's id and the script, 6b-14i)
    //   openfailed <line> (the helper's word for an open it could not finish, 6b-29)
    //   known <text> (the page's mark for a loss it has said itself, and the note's script that asks it, 6b-14n)
    guard let what = args.first else { exit(64) }
    let rest = Array(args.dropFirst())
    func plate(_ word: String) -> PlateFallback.Plate { guard let p = PlateFallback.Plate(rawValue: word) else { exit(64) }; return p }
    func number(_ word: String) -> Double { guard let v = Double(word) else { exit(64) }; return v }
    func strings(_ word: String) -> [String] {
        guard let a = (try? JSONSerialization.jsonObject(with: Data(word.utf8))) as? [String] else { exit(64) }
        return a
    }
    switch (what, rest.count) {
    case ("step", 3):
        guard let status = Int32(rest[1]) else { exit(64) }
        out(json(["step": PlateFallback.step(plate: plate(rest[0]), status: status, chosen: rest[2] == "1").rawValue]))
    case ("open", 1):
        out(json(["open": PlateFallback.isOpen(rest[0])]))
    case ("keep", 2):
        out(json(["kept": PlateFallback.keptScripts(strings(rest[1]), plates: Set(strings(rest[0])))]))
    case ("dpr", 3):
        out(json(["dpr": PlateFallback.dpr(page: number(rest[0]), from: number(rest[1]), to: number(rest[2]))]))
    case ("resize", 4):
        let body = try? JSONSerialization.jsonObject(with: Data(rest[0].utf8))
        guard let place = PlatePlace.parse(body), let w = Int(rest[2]), let h = Int(rest[3]) else { exit(64) }
        let px = PlateFallback.resize(place: place, dpr: number(rest[1]), surface: (w, h))
        out(json(["resize": px.map { [$0.width, $0.height] as Any } ?? NSNull()]))
    case ("note", 2):
        guard let status = Int32(rest[1]) else { exit(64) }
        let text = PlateFallback.note(plate(rest[0]), status: status)
        out(json(["text": text, "script": PlateFallback.noteScript(text)]))
    case ("statuses", 0):
        out(json(["open": Int(PlateFallback.openFailedStatus), "resize": Int(PlateFallback.resizeFailedStatus), "silent": Int(PlateFallback.silentStatus)]))
    case ("script", 1):
        // Any text, for the harness's hard cases (quotes, backslashes, a closing script tag).
        out(json(["script": PlateFallback.noteScript(rest[0])]))
    case ("takeback", 1):
        out(json(["event": PlateFallback.takenBackEvent, "styleId": PlateFallback.clearStyleId, "script": PlateFallback.takeBackScript(rest[0])]))
    case ("known", 1):
        out(json(["mark": PlateFallback.pageKnowsMark, "script": PlateFallback.noteUnlessKnownScript(rest[0])]))
    case ("openfailed", 1):
        // One line of the helper's, as it wrote it. A line that is not a JSON object is no
        // word of the helper's at all, so it reads as "not a failed open", never as an error.
        let m = (try? JSONSerialization.jsonObject(with: Data(rest[0].utf8))) as? [String: Any] ?? [:]
        out(json(["failed": PlateFallback.openFailed(m).map { $0 as Any } ?? NSNull(), "status": Int(PlateFallback.openFailedStatus)]))
    default:
        exit(64)
    }
case "platewatch":
    // What the helper owes an answer to, and what a failed resize asks for next (PLAN
    // 13-native-6b-29b, 27h; PlateWatch.swift). Two rules, each played as a list of steps with
    // the harness's own times, one answer printed per step that gives one:
    //   lines <JSON array of lines>      what each line asks and answers
    //   watch ask:<open|resize>@<t> answer:<open|resize>@<t> look@<t> …
    //   resizes ask ok fail owed …
    guard let what = args.first else { exit(64) }
    let rest = Array(args.dropFirst())
    switch what {
    case "lines":
        guard rest.count == 1, let a = (try? JSONSerialization.jsonObject(with: Data(rest[0].utf8))) as? [[String: Any]] else { exit(64) }
        out(json(["asked": a.map { PlateWatch.asked(in: $0)?.rawValue ?? "none" }, "answered": a.map { PlateWatch.answered(by: $0)?.rawValue ?? "none" }]))
    case "watch":
        var watch = PlateWatch()
        var looks: [[String: Any]] = []
        for word in rest {
            let halves = word.split(separator: "@")
            guard halves.count == 2, let at = Double(halves[1]) else { exit(64) }
            let step = halves[0].split(separator: ":").map(String.init)
            switch step.first {
            case "ask": guard step.count == 2, let k = PlateWatch.Ask(rawValue: step[1]) else { exit(64) }; watch.asked(k, at: at)
            case "answer": guard step.count == 2, let k = PlateWatch.Ask(rawValue: step[1]) else { exit(64) }; watch.answered(k, at: at)
            case "look":
                switch watch.look(at: at) {
                case .done: looks.append(["look": "done"])
                case .again(let after): looks.append(["look": "again", "after": after])
                case .overdue(let ask, let seconds): looks.append(["look": "overdue", "ask": ask.rawValue, "seconds": seconds])
                }
            default: exit(64)
            }
        }
        out(json(["limit": PlateWatch.limit, "looks": looks]))
    case "resizes":
        var resizes = PlateResizes()
        var says: [String] = []
        for step in rest {
            let word = step.split(separator: "@")[0], at = step.split(separator: "@").dropFirst().first.flatMap { Double($0) } ?? 0
            switch word {
            case "ask": resizes.asked()
            case "owed": says.append(resizes.stillOwed ? "owed" : "not owed")
            case "ok", "fail":
                switch resizes.answered(ok: word == "ok", at: at) {
                case .fine: says.append("fine")
                case .wait: says.append("wait")
                case .again(let after): says.append("again \(after)")
                case .giveUp: says.append("give up")
                }
            default: exit(64)
            }
        }
        out(json(["says": says]))
    default:
        exit(64)
    }
case "camerarate":
    // The rate a camera on the plate is asked for (PLAN 13-native-6b-3k; CameraRate.swift),
    // for ranges the harness gives, each `[slowest, fastest]` frames a second:
    //   <plate> <now, or -> <ranges JSON>
    guard args.count == 3, let plate = Double(args[0]), args[1] == "-" || Double(args[1]) != nil,
          let given = (try? JSONSerialization.jsonObject(with: Data(args[2].utf8))) as? [[Double]], given.allSatisfy({ $0.count == 2 }) else { exit(64) }
    let ask = CameraRate.ask(plate: plate, ranges: given.map { .init(slowest: $0[0], fastest: $0[1]) }, now: Double(args[1]))
    out(json(["ask": ask.map { ["range": $0.range, "duration": $0.duration.rawValue, "rate": $0.rate] as [String: Any] as Any } ?? NSNull()]))
case "platesurfaces":
    // Which sets of surfaces are still there while an open is named and answered (PLAN
    // 13-native-6b-27; PlateSurfaces.swift). The plate keeps one set, its newest, and a new
    // set takes the old one's place; the helper finds a set by the numbers it was told, so a
    // set named by an open the helper has not yet taken is there for it only while something
    // still holds it. Each `name` here makes a set (a counted object standing in for the
    // surfaces), keeps it as the newest as the plate does, and under `held` hands it to the
    // core's hold as the plate now does at an open; `loose` is the plate as it was, holding
    // nothing else. `box` is the other way the plate makes a set: a new size for the
    // canvas's box, which takes the newest set's place and is named to the helper by a
    // resize, never by an open, so nothing holds it but the plate. That is the order the
    // fault was reported in (an open named, a second box before the helper answered), and
    // without `box` this probe would only ever replace an open's set by another open's.
    // After every step the probe says which sets are alive, asked of weak references, so
    // the answer is the runtime's and not a list this probe keeps. `keep` is an open the
    // plate keeps back for its canvas's box (13-native-6b-27d): not written, so no set is
    // named for it until the next `name` sends it, and a newer `keep` takes its place. After
    // every step `owed` is the core's word on whether the helper still owes an open an
    // answer, which is what the plate asks at a `ready` before it ends its wait:
    //   <held|loose> <name|keep|box|answered|close|ended>…
    // `close` is the page closing its engine (13-native-6b-27f): a kept open goes, and the
    // sets named before it are still to be answered. `wanted` has one word per `answered`:
    // the core's, on whether that `ready` is for an open the page has not closed.
    guard let how = args.first, how == "held" || how == "loose" else { exit(64) }
    final class SurfaceSet {}
    struct Seen { weak var it: SurfaceSet? }
    var newest: SurfaceSet?
    var named = NamedSets<SurfaceSet>()
    var seen: [Seen] = []
    var alive: [[Int]] = []
    var holds: [Int] = []
    var kept = false
    var owed: [Bool] = []
    var wanted: [Bool] = []
    for step in args.dropFirst() {
        switch step {
        case "name":
            let made = SurfaceSet()
            seen.append(Seen(it: made))
            newest = made
            kept = false
            if how == "held" { named.name(made) }
        case "keep":
            kept = true
        case "box":
            let made = SurfaceSet()
            seen.append(Seen(it: made))
            newest = made
        case "answered":
            wanted.append(named.answered())
        case "close":
            kept = false
            named.closed()
        case "ended":
            named.ended()
        default:
            exit(64)
        }
        alive.append(seen.indices.filter { seen[$0].it != nil })
        holds.append(named.count)
        owed.append(!named.noneOwed(kept: kept))
    }
    // The newest set is read here, after the last step, so it is kept to the end as the
    // plate's own is: a set kept only in a name nothing reads again may be let go early.
    let current = seen.firstIndex { $0.it != nil && $0.it === newest }
    out(json(["alive": alive, "held": holds, "owed": owed, "wanted": wanted, "current": current.map { $0 as Any } ?? NSNull()]))
case "pageask":
    pageAskProbe(args)
case "plateresizes":
    // Whose turn it is to size the plate (PLAN 13-native-6b-27c; ResizeTurn.swift), played
    // with sets that are nothing but objects and a helper that is nothing but a queue, so a
    // drag can be run here box by box. The first word is who decides: `turn`, the core's
    // rule, or `loose`, the plate as it was, which made a set and sent a resize for every
    // box; or `plain`, the rule with a rest whose end forgets that the last resize failed,
    // which is the control for `due`. Then the steps, in order:
    //   box        the page reports a new canvas box
    //   back       the page reports the box of the newest set again
    //   answer     the helper reaches its oldest unread resize and answers it
    //   fail       the same, and the answer says the resize failed
    //   at:<s>     the clock says this many seconds
    //   due        a try put off after a failure (`PlateResizes`) comes round
    //   rested     the rest after an answer is over
    //   reopen     the page closed its engine and opened another on a new box: a set made for
    //              the open, in the newest one's place, with nothing asked of the rule
    //   ready      an engine's `ready`, which starts the rule afresh
    // As in the app, one set is kept, the newest, so a resize whose set went before the
    // helper reached it is a lookup that fails, asked of the runtime by a weak reference.
    // Out: which box each resize was for, in the order sent; whether each answer found its
    // set; whether the frames were running after each step (the app holds them while the
    // mark is up, and any answer takes it down) and how many resizes were unread then; and
    // the last box, with the box the helper was last sized to; the boxes whose sets are
    // still alive after each step; and what each failure was told to do next.
    guard let who = args.first, ["turn", "loose", "plain"].contains(who) else { exit(64) }
    final class SizedSet { let box: Int; init(_ box: Int) { self.box = box } }
    struct Line { let box: Int; weak var set: SizedSet? }
    struct Seen { weak var it: SizedSet? }
    var mine: SizedSet? { didSet { if let mine { seen.append(Seen(it: mine)) } } }
    var seen: [Seen] = []
    var alive: [[Int]] = []
    var turn = ResizeTurn()
    var rescues = PlateResizes()
    var clock = 0.0
    var next: [String] = []
    var pipe: [Line] = []
    var box = 0
    var sent: [Int] = []
    var found: [Bool] = []
    var running: [Bool] = []
    var unread: [Int] = []
    var held = false
    var sized = 0
    func fit(again: Bool = false) {
        if !again, mine?.box == box { return }
        if who != "loose", !turn.mayAsk() { return }
        let made = SizedSet(box)
        mine = made
        if who != "loose" { turn.sent(made) }
        rescues.asked()
        held = true
        pipe.append(Line(box: box, set: mine))
        sent.append(box)
    }
    for step in args.dropFirst() {
        switch step {
        case "box":
            box += 1
            fit()
        case "back":
            box = mine?.box ?? 0
            fit()
        case "reopen":
            box += 1
            mine = SizedSet(box)
        case "answer", "fail":
            guard !pipe.isEmpty else { exit(64) }
            let line = pipe.removeFirst()
            found.append(line.set != nil)
            let ok = step == "answer" && line.set != nil
            if ok { sized = line.box }
            held = false
            _ = turn.answered()
            let said = rescues.answered(ok: ok, at: clock)
            if !ok { next.append("\(said)") }
        case "due":
            if rescues.stillOwed { fit(again: true) }
        case "rested":
            if turn.rested() { fit(again: who == "turn" && rescues.stillOwed) }
        case "ready":
            turn = ResizeTurn()
            fit()
        default:
            guard step.hasPrefix("at:"), let s = Double(step.dropFirst(3)) else { exit(64) }
            clock = s
        }
        running.append(!held)
        unread.append(pipe.count)
        alive.append(seen.compactMap { $0.it?.box })
    }
    let newest = mine?.box ?? 0
    out(json(["sent": sent, "found": found, "running": running, "unread": unread, "alive": alive, "box": box, "sized": sized, "newest": newest, "next": next, "rest": ResizeTurn.rest]))
case "plateseen":
    // What the plate's own surface holds, and the text asked of the page over it (PLAN
    // 13-native-1h-13; PlateSeen.swift). A capture of the laptop's window read black on a
    // plate the owner saw lit, so the checks read the surface's bytes instead, and this is
    // that reading held to buffers made here, whose answers are known before it runs:
    //   script                                       the page's cover script, as the core has it
    //   <bgra|half> <width> <height> <row> <pattern> [level]
    // A buffer of `height` rows of `row` bytes is made, every byte 0xff (so the bytes past a
    // row's pixels are the brightest there is in 8 bits and not a number in half-floats: a
    // reading that takes a row to be its width of pixels and no more reads them and is
    // caught), and the pixels are then set by the pattern: `black`; `all` (every pixel at the
    // level in red, green and blue); `left` (the left half at the level, the right black);
    // `red`, `green`, `blue` (one channel at the level, which tells the two byte orders apart
    // by the luma that comes back); `exact` (as `all`, the buffer ending with the last row's
    // last pixel, which is all a surface must hold) and `short` (one byte less than that,
    // which must be no reading and not a dark one). The level is a byte in tens (255 when
    // left out) for bgra, and a half-float's sixteen bits in hex (3c00, which is 1, when left
    // out) for half.
    if args.first == "script" {
        guard args.count == 1 else { exit(64) }
        out(json(["script": PlateSeen.coverScript, "bar": PlateSeen.bar, "grid": PlateSeen.grid]))
    } else {
        guard args.count == 5 || args.count == 6, args[0] == "bgra" || args[0] == "half",
              let width = Int(args[1]), let height = Int(args[2]), let row = Int(args[3]),
              width > 0, height > 0, row > 0, row * height <= 1 << 26,
              ["black", "all", "left", "red", "green", "blue", "exact", "short"].contains(args[4]) else { exit(64) }
        let isHalf = args[0] == "half", pixel = isHalf ? 8 : 4, pattern = args[4]
        var level = isHalf ? 0x3c00 : 255
        if args.count == 6 {
            guard let given = Int(args[5], radix: isHalf ? 16 : 10), given >= 0, given <= (isHalf ? 0xffff : 255) else { exit(64) }
            level = given
        }
        var buffer = [UInt8](repeating: 0xff, count: row * height)
        if row >= width * pixel {
            for y in 0..<height {
                for x in 0..<width {
                    let on = pattern != "black" && (pattern != "left" || x < width / 2)
                    let r = on && pattern != "green" && pattern != "blue" ? level : 0
                    let g = on && pattern != "red" && pattern != "blue" ? level : 0
                    let b = on && pattern != "red" && pattern != "green" ? level : 0
                    let at = y * row + x * pixel
                    if isHalf {
                        for (k, v) in [r, g, b, 0x3c00].enumerated() {
                            buffer[at + k * 2] = UInt8(v & 0xff)
                            buffer[at + k * 2 + 1] = UInt8(v >> 8)
                        }
                    } else {
                        buffer[at] = UInt8(b); buffer[at + 1] = UInt8(g); buffer[at + 2] = UInt8(r); buffer[at + 3] = 255
                    }
                }
            }
            let needed = row * (height - 1) + width * pixel
            if pattern == "exact" { buffer = Array(buffer.prefix(needed)) }
            if pattern == "short" { buffer = Array(buffer.prefix(needed - 1)) }
        }
        let read = buffer.withUnsafeBytes { PlateSeen.lit($0, width: width, height: height, row: row, half: isHalf) }
        out(json(["mean": read.mean, "share": read.share, "peak": read.peak, "samples": read.samples, "bytes": buffer.count]))
    }
case "underpage":
    // (Not "place": that word is the projector's, in the screens case above, and the first
    // case of a switch wins, so a second "place" here was never reached.)
    // Where the Metal layer goes under the page's canvas (PlatePlace.swift, 13-native-6b-14):
    // args[0] is the `rect` line the page posts, args[1] the screen's scale, args[2] the
    // container's height in points; prints the layer's frame in a flipped container
    // (`frame`) and in an unflipped one (`unflipped`), and the surfaces' pixels, or "nil"
    // for a line that is not a box.
    let body = args.first.flatMap { $0.data(using: .utf8) }.flatMap { try? JSONSerialization.jsonObject(with: $0, options: [.fragmentsAllowed]) }
    guard let place = PlatePlace.parse(body) else { out("nil"); break }
    let scale = args.count > 1 ? Double(args[1]) ?? 1 : 1
    let tall = args.count > 2 ? Double(args[2]) ?? 0 : 0
    let f = place.frame(inHeight: tall, flipped: true), u = place.frame(inHeight: tall, flipped: false)
    let px = place.pixels(scale: scale)
    out(json(["frame": [f.x, f.y, f.width, f.height], "unflipped": [u.x, u.y, u.width, u.height], "pixels": [px.width, px.height]]))
case "save":
    guard args.count >= 2 else { exit(64) }
    out(SavedFiles.destination(suggested: args[1], in: URL(fileURLWithPath: args[0])).path)
case "live":
    guard let root = option("--root") else { out("live needs --root"); exit(64) }
    let node = option("--node").map { [$0] } ?? ["/usr/bin/env", "node"]
    var keys: [String: String] = [:]
    while let pair = option("--key"), let eq = pair.firstIndex(of: "=") {
        keys[String(pair[..<eq])] = String(pair[pair.index(after: eq)...])
    }
    // A check's own service, so its keys and a performer's never meet in the Keychain.
    let store = LiveKeys(service: option("--service") ?? "art.chromaglass.check.stream-key")
    let live = LiveHelper(config: LiveHelper.Config(node: node, liveRoot: URL(fileURLWithPath: root), packed: flag("--packed"), keys: store))
    live.keyFor = { name in
        out("key " + json(["name": name]))
        return keys[name] ?? store.read(name)
    }
    live.onEvent = { payload in out("event " + json(payload)) }
    let wrap = { (value: Any?) -> Any in
        guard let value, JSONSerialization.isValidJSONObject(["v": value]) else { return NSNull() }
        return value
    }
    while let line = readLine(strippingNewline: true) {
        let words = line.split(separator: " ", maxSplits: 2).map(String.init)
        guard let verb = words.first else { continue }
        switch verb {
        case "ask" where words.count >= 2:
            // The bridge's message as the app receives it: `ask <tag> <the message's body>`.
            let body = words.count > 2 ? words[2].data(using: .utf8).flatMap { try? JSONSerialization.jsonObject(with: $0, options: [.fragmentsAllowed]) } : nil
            let tag = words[1]
            live.answer(body) { value, error in out("answer " + json(["tag": tag, "value": wrap(value), "error": error ?? NSNull()])) }
        case "media" where words.count == 2:
            out("media " + json(["ok": Data(base64Encoded: words[1]).map { live.media($0) } ?? false]))
        case "wire" where words.count == 2:
            out("records " + json(["n": Data(base64Encoded: words[1]).flatMap { LiveWire.pageRecords($0) } ?? NSNull()]))
        case "counts":
            out("counts " + json(live.counts()))
        // The app's own encoding (13-native-9c): records the app writes, built by LiveWire's
        // builders as SurfaceStreamer builds them, and a body handed to appMedia whole.
        case "appconfig" where words.count == 3:
            let rec = Data(base64Encoded: words[2]).flatMap { LiveWire.configRecord(output: words[1], avcC: $0) }
            out("app " + json(["ok": rec.map { live.appMedia($0) } ?? false]))
        case "appvideo" where words.count == 3:
            // `appvideo <id> <key 0|1> <ms> <base64>`: the third word holds the rest.
            let rest = words[2].split(separator: " ").map(String.init)
            guard rest.count == 3, let ms = Double(rest[1]), let data = Data(base64Encoded: rest[2]) else { out("app " + json(["ok": false])); break }
            let rec = LiveWire.videoRecord(output: words[1], key: rest[0] == "1", ms: ms, data: data)
            out("app " + json(["ok": rec.map { live.appMedia($0) } ?? false]))
        case "appmedia" where words.count == 2:
            out("app " + json(["ok": Data(base64Encoded: words[1]).map { live.appMedia($0) } ?? false]))
        case "appwire" where words.count == 2:
            out("apprecords " + json(["n": Data(base64Encoded: words[1]).flatMap { LiveWire.appRecords($0) } ?? NSNull()]))
        case "plan" where words.count >= 2:
            let body = words.dropFirst().joined(separator: " ").data(using: .utf8).flatMap { try? JSONSerialization.jsonObject(with: $0, options: [.fragmentsAllowed]) }
            let (plan, error) = LiveVideoPlan.parse(body)
            out("plan " + json(["error": error ?? NSNull(), "plan": plan.map { p in
                ["fps": p.fps, "keySeconds": p.keySeconds, "t0Ago": p.t0Ago,
                 "outputs": p.outputs.map { ["id": $0.id, "width": $0.width, "height": $0.height, "fit": $0.fit.rawValue, "bitrate": $0.bitrate] },
                 "due": [p.due(atMs: 0), p.due(atMs: p.dueMs(7) + 0.01), p.due(atMs: p.dueMs(8) - 0.01)],
                 "bucket": [p.keyBucket(atMs: p.keySeconds * 1000 - 0.01), p.keyBucket(atMs: p.keySeconds * 1000)]] as [String: Any]
            } ?? NSNull()]))
        case "crop" where words.count == 3:
            let n = (words[1] + " " + words[2]).split(separator: " ").map(String.init)
            guard n.count == 5, let cw = Double(n[0]), let ch = Double(n[1]), let w = Double(n[2]), let h = Double(n[3]), let fit = LiveVideoPlan.Fit(rawValue: n[4]) else { out("crop null"); break }
            let c = LiveCrop.of(cw: cw, ch: ch, w: w, h: h, fit: fit)
            out("crop " + json(["sx": c.sx, "sy": c.sy, "sw": c.sw, "sh": c.sh, "dx": c.dx, "dy": c.dy, "dw": c.dw, "dh": c.dh, "scale": c.scale, "tx": c.tx, "ty": c.ty]))
        case "countfields":
            // The count names the streamer writes, and one row built from them as it builds its
            // rows, with each count set to its place plus one (13-native-9c-5): macshell-live
            // holds the names equal to the page's and reads the row back through the page.
            let fields = LiveVideoCounts.fields
            out("countfields " + json(["fields": fields, "row": LiveVideoCounts.row(id: "o1", fields.indices.map { $0 + 1 }, config: true)]))
        case "over" where words.count == 2:
            let o = Data(base64Encoded: words[1]).flatMap { LiveOverlay.parse($0) }
            out("over " + json(o.map { ["layer": Int($0.layer.rawValue), "output": $0.output, "alpha": Double($0.alpha), "bytes": $0.image.count] as [String: Any] } ?? ["refused": true]))
        default:
            out("unknown " + json(["line": line]))
        }
    }
    live.stop()
    out("stopped")
case "updates":
    var notes: [[String]] = [], dialogs: [[String]] = [], questions: [String] = [], asks: [String] = [], saved: [Bool] = []
    var timers: [(id: Int, at: TimeInterval, run: () -> Void)] = []
    var nextTimer = 1, clock: TimeInterval = 0
    var busy: String? = nil, quiet = false, said: Any = NSNull()
    var pending: ((Bool) -> Void)?
    var rules: UpdateRules?
    var hooks = UpdateRules.Hooks()
    hooks.notify = { notes.append([$0, $1]) }
    hooks.dialog = { dialogs.append([$0, $1]) }
    hooks.confirm = { message, _, _, _, answer in questions.append(message); pending = answer }
    hooks.busy = { busy }
    hooks.quiet = { quiet }
    hooks.save = { saved.append($0) }
    hooks.ask = { ask in
        switch ask {
        case .look(let download): asks.append(download ? "look+fetch" : "look")
        case .installNow: asks.append("installNow")
        case .window: asks.append("window")
        }
    }
    hooks.after = { seconds, run in
        let id = nextTimer
        nextTimer += 1
        timers.append((id, clock + seconds, run))
        return id
    }
    hooks.cancel = { id in timers.removeAll { $0.id == id } }
    while let line = readLine(strippingNewline: true) {
        guard let data = line.data(using: .utf8), let cmd = (try? JSONSerialization.jsonObject(with: data)) as? [String: Any] else {
            out("unknown " + json(["line": line])); continue
        }
        if let start = cmd["start"] as? [String: Any] {
            rules = UpdateRules(current: start["current"] as? String ?? "1.0.0", auto: start["auto"] as? Bool ?? true, off: start["off"] as? String, hooks: hooks)
            rules?.start()
        }
        guard let u = rules else { out("unknown " + json(["line": "start first"])); continue }
        if cmd.keys.contains("busy") { busy = cmd["busy"] as? String }
        if let q = cmd["quiet"] as? Bool { quiet = q }
        if cmd["fire"] != nil, let first = timers.min(by: { $0.at < $1.at }) {
            timers.removeAll { $0.id == first.id }
            clock = first.at
            first.run()
        }
        if cmd["check"] != nil { u.check(manual: true) }
        if cmd["act"] != nil { u.act() }
        if let on = cmd["auto"] as? Bool { u.setAuto(on) }
        if cmd["install"] != nil { said = u.install() ?? NSNull() }
        if let o = cmd["offReason"] as? [String: Any] {
            said = UpdateRules.offReason(packed: o["packed"] as? Bool ?? false, hasFeed: o["hasFeed"] as? Bool ?? false, environment: o["env"] as? [String: String] ?? [:]) ?? NSNull()
        }
        if let yes = cmd["answer"] as? Bool, let answer = pending { pending = nil; answer(yes) }
        if let event = cmd["sparkle"] as? String {
            let v = cmd["version"] as? String ?? ""
            switch event {
            case "found": u.found(v)
            case "notFound": u.notFound()
            case "ready": u.ready(v)
            case "window": u.needsItsWindow(v)
            case "failed": u.failed(cmd["message"] as? String ?? "failed")
            default: out("unknown " + json(["sparkle": event]))
            }
        }
        out("step " + json([
            "state": u.state, "history": u.history, "menu": u.menuItem.map { ["label": $0.label, "enabled": $0.enabled] as [String: Any] } ?? NSNull(),
            "notes": notes, "dialogs": dialogs, "questions": questions, "asks": asks, "saved": saved,
            "timers": timers.sorted { $0.at < $1.at }.map { $0.at - clock }, "said": said,
        ]))
    }
case "ndi":
    // NDI Out against the stand-in libndi (NdiProbe.swift, PLAN.md 13.3-7).
    guard let stub = args.first else { exit(64) }
    out(json(ndiProbe(stub: stub)))
case "ndiframe":
    // One body as the bridge posts it to cgframe://frame/ndi, read by the core's own
    // parser: the checks hand it the bytes bridge.js wrote, so the two sides of the
    // header are asked of each other and not each of a copy of the layout.
    guard let file = args.first, let body = FileManager.default.contents(atPath: file) else { exit(64) }
    let (f, refusal) = NdiFrame.parse(body)
    out(json([
        "refusal": refusal ?? NSNull(), "bytes": body.count,
        "frame": f.map { ["width": $0.width, "height": $0.height, "stride": $0.stride, "format": $0.format, "fps": $0.fps,
                          "droppedBefore": $0.droppedBefore, "rateN": Int($0.rate.n), "rateD": Int($0.rate.d)] as [String: Any] } ?? NSNull(),
    ]))
default:
    out("unknown mode \(mode)")
    exit(64)
}
