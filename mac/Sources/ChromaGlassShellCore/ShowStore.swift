import Foundation

/// `show.json` in the app's own folder: the show key, and later who may send this Mac
/// OSC and whether updates install by themselves.
///
/// The file is the Electron app's, name and shape (desktop/main.js `readShowFile`,
/// `writeShowFile`), on purpose. The day the native app takes over the Electron app's
/// identity it copies the Electron app's file across at first launch (Handover.swift),
/// and a phone linked at soundcheck must still be linked: the same key, in the same
/// shape, with nothing to translate. So a write here merges into what is there and
/// never drops a field it does not know.
public struct ShowStore {
    public let file: URL

    public init(dataDir: URL) {
        file = dataDir.appendingPathComponent("show.json")
    }

    public func read() -> [String: Any] {
        guard let data = try? Data(contentsOf: file),
              let parsed = try? JSONSerialization.jsonObject(with: data),
              let object = parsed as? [String: Any] else { return [:] }
        return object
    }

    /// Merge `patch` into the file. Mode 600: the show key is the one thing between
    /// the venue's Wi-Fi and the plate, and other accounts on the Mac have no use for it.
    public func write(_ patch: [String: Any]) {
        var now = read()
        for (key, value) in patch { now[key] = value }
        guard let data = try? JSONSerialization.data(withJSONObject: now, options: [.prettyPrinted, .sortedKeys]) else { return }
        let fm = FileManager.default
        try? fm.createDirectory(at: file.deletingLastPathComponent(), withIntermediateDirectories: true)
        let mode: [FileAttributeKey: Any] = [.posixPermissions: NSNumber(value: 0o600)]
        if fm.createFile(atPath: file.path, contents: data, attributes: mode) {
            // `createFile` over an existing file keeps that file's mode; say it again.
            try? fm.setAttributes(mode, ofItemAtPath: file.path)
        }
    }

    /// The show key, kept between launches.
    ///
    /// The terminal server picks a new one every run, which is fine when the phone is
    /// set up in the same minute; an app quit and reopened between soundcheck and doors
    /// would log every phone out. So the app picks one on its first launch and keeps
    /// it, and `SHOW_KEY` still wins when set. Eight digits (PLAN 14m): four are ten
    /// thousand guesses, and the server's lockout after three wrong keys only puts a
    /// guess years away when there are a hundred million to try. A shorter key kept
    /// from before is made again once.
    public func showKey(environment: [String: String]) -> String {
        if let forced = environment["SHOW_KEY"], !forced.isEmpty { return forced }
        if let saved = read()["key"] as? String, saved.count >= 8, saved.allSatisfy({ $0.isASCII && $0.isNumber }) {
            return saved
        }
        // The system's generator, which is the kernel's on both a Mac and Linux.
        let key = String(Int.random(in: 10_000_000..<100_000_000))
        write(["key": key])
        return key
    }
}
