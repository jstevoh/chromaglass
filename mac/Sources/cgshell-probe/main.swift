import ChromaGlassShellCore
import Foundation

// The shell's core, driven from a terminal, for `npm run macshell` (scripts/macshell.mjs).
//
// It proves nothing by itself, and is written not to: every line it prints is a fact
// about what the core did (the port it was told, the helper's pid), and the script
// goes and looks, from outside, with its own socket and its own `kill`. A probe that
// printed "ok" for its own work would pass on a core that lied to it.
//
//   cgshell-probe serve --server <dir> --dist <dir> --data <dir> [--port N] [--node <path>]
//       Start the show server through `ShowServer` and keep it. One line per event:
//       `ready {json}`, `down {json}`, `gaveup {json}`. Runs until stdin closes, then
//       stops the server and prints `stopped`.
//   cgshell-probe bridge [--license <json>] [--require-signin]
//       Print the bridge exactly as the app injects it.
//   cgshell-probe emit <channel> [<json>]
//       Print the JavaScript the app evaluates to speak to the page.
//   cgshell-probe ours <port> <url>...
//       One `true` or `false` per address: is it the app's own page?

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
    out("usage: cgshell-probe serve|bridge|emit|ours …")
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
        firstPort: option("--port").flatMap { Int($0) } ?? 3000
    )
    let show = ShowServer(config: config)
    show.onReady = { ready in
        out("ready " + json([
            "port": ready.port, "pid": Int(ready.pid), "key": show.key, "restarts": ready.restarts,
            "licenseTier": (ready.license["tier"] as? String) ?? "",
        ]))
    }
    show.onDown = { why in out("down " + json(["why": why])) }
    show.onGaveUp = { why in out("gaveup " + json(["why": why])) }
    show.start()
    while readLine(strippingNewline: true) != nil { /* held open by the script; EOF is its word to stop */ }
    show.stop()
    out("stopped")
case "bridge":
    var license: [String: Any] = [:]
    if let text = option("--license"), let data = text.data(using: .utf8),
       let parsed = try? JSONSerialization.jsonObject(with: data), let object = parsed as? [String: Any] {
        license = object
    }
    do {
        out(try Bridge.script(license: license, requireSignIn: flag("--require-signin")))
    } catch {
        out("bridge failed: \(error)")
        exit(1)
    }
case "emit":
    guard let channel = args.first else { exit(64) }
    var payload: Any?
    if args.count > 1, let data = "[\(args[1])]".data(using: .utf8),
       let parsed = try? JSONSerialization.jsonObject(with: data), let list = parsed as? [Any], let first = list.first {
        payload = first
    }
    out(Bridge.emit(channel: channel, payload: payload))
case "ours":
    guard let port = args.first.flatMap({ Int($0) }) else { exit(64) }
    for address in args.dropFirst() { out(Bridge.isOurs(URL(string: address), port: port) ? "true" : "false") }
default:
    out("unknown mode \(mode)")
    exit(64)
}
