import Foundation

/// The hand-over from the Electron copy (PLAN.md 54n-1, 54n-2c; Gate A rows 29 and 30).
///
/// The last Electron release updates every install into this app, and a performer who
/// opens it the first time must find their show as they left it: the phone linked at
/// soundcheck still linked (show.json's key), the licence still active (license.json),
/// the TVs still paired (tvs.json), the assistant's invite and the local certificate
/// still the ones the room's devices know. Those live in the Electron app's folder,
/// `~/Library/Application Support/ChromaGlass`; this app keeps its own, so at its first
/// launch it copies them across.
///
/// Copied, never moved, and never over a file this app already has. The Electron
/// folder is left as it was, so the way back (the Electron .dmg, kept on the releases
/// page) opens on the same show; and a file this app wrote itself (a key a phone was
/// linked with since) is not taken back by an older copy. It happens once: a marker,
/// handover.json, says when and what, and a launch that finds the marker carries
/// nothing, so a show deleted on purpose does not come back from the old folder.
///
/// What is not carried: live-keys.json, the stream keys, which Electron encrypts with
/// its own Keychain entry (safeStorage) that this app cannot read (13-native-5a); the
/// performer types them again, and the hand-over's notes say so. The page's own storage
/// (the presets, the setlist, the settings) is WebKit's here and Chromium's there, so it
/// comes another way: the Electron copy's page writes its show kit to handover-kit.json
/// on its way out (desktop/updates.js `saveHandoverKit`), it is carried with the rest,
/// and `takeKit` hands it to this app's page once (src/lib/handoverKit.ts).
public enum Handover {
    /// What is carried, files and folders, by the Electron app's own names.
    public static let carried = ["show.json", "license.json", "tvs.json", "assistant", "tls", kitFile]
    /// The Electron copy's page's show kit, written on its way out.
    public static let kitFile = "handover-kit.json"
    /// The kit once handed to the page: kept, for a look by hand, never offered again.
    public static let kitTaken = "handover-kit-taken.json"
    /// When the hand-over ran and what it carried.
    public static let marker = "handover.json"

    /// The Electron app's folder, or nil when there is none to carry from.
    ///
    /// `CHROMAGLASS_HANDOVER_FROM` names another (the checks' throwaway copy). With
    /// `CHROMAGLASS_USER_DATA` set (a check, or a run from the repository with its own
    /// folder) nothing is carried unless the source is named too, so a check never
    /// copies the real licence into its scratch folder.
    public static func electronFolder(environment env: [String: String]) -> URL? {
        if let named = env["CHROMAGLASS_HANDOVER_FROM"], !named.isEmpty { return URL(fileURLWithPath: named) }
        if env["CHROMAGLASS_USER_DATA"] != nil { return nil }
        #if os(macOS)
        return FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0].appendingPathComponent("ChromaGlass")
        #else
        return nil
        #endif
    }

    /// What one launch did: `ran` is false when the marker was there already.
    public struct Result: Equatable {
        public var ran: Bool
        public var carried: [String]
        public var kept: [String]
    }

    /// Copy what `from` has and `to` lacks, once. `now` is for the marker.
    @discardableResult
    public static func carry(from: URL?, to: URL, now: Date = Date()) -> Result {
        let fm = FileManager.default
        let mark = to.appendingPathComponent(marker)
        if fm.fileExists(atPath: mark.path) { return Result(ran: false, carried: [], kept: []) }
        try? fm.createDirectory(at: to, withIntermediateDirectories: true)
        var carried: [String] = []
        var kept: [String] = []
        if let from, from.standardizedFileURL.path != to.standardizedFileURL.path {
            for name in Handover.carried {
                let source = from.appendingPathComponent(name)
                let target = to.appendingPathComponent(name)
                guard fm.fileExists(atPath: source.path) else { continue }
                if fm.fileExists(atPath: target.path) { kept.append(name); continue }
                do {
                    try fm.copyItem(at: source, to: target)
                    // Readable by this account only, as the Electron app writes them
                    // (show.json's key, the licence): a copy takes the umask's mode.
                    var folder: ObjCBool = false
                    if fm.fileExists(atPath: target.path, isDirectory: &folder), !folder.boolValue {
                        try? fm.setAttributes([.posixPermissions: NSNumber(value: 0o600)], ofItemAtPath: target.path)
                    }
                    carried.append(name)
                } catch {
                    // One that will not copy is left; the rest still come.
                }
            }
        }
        let note: [String: Any] = [
            "at": ISO8601DateFormatter().string(from: now),
            "from": from?.path ?? "",
            "carried": carried,
            "kept": kept,
            "left": ["live-keys.json"],
        ]
        if let data = try? JSONSerialization.data(withJSONObject: note, options: [.prettyPrinted, .sortedKeys]) {
            fm.createFile(atPath: mark.path, contents: data, attributes: [.posixPermissions: NSNumber(value: 0o600)])
        }
        return Result(ran: true, carried: carried, kept: kept)
    }

    /// The carried show kit's text, once: it is set aside (renamed) before it is
    /// returned, so a kit the page cannot import is not offered at every launch.
    public static func takeKit(dataDir: URL) -> String? {
        let fm = FileManager.default
        let kit = dataDir.appendingPathComponent(kitFile)
        guard let data = try? Data(contentsOf: kit), let text = String(data: data, encoding: .utf8) else { return nil }
        let taken = dataDir.appendingPathComponent(kitTaken)
        try? fm.removeItem(at: taken)
        do { try fm.moveItem(at: kit, to: taken) } catch { return nil }
        return text
    }
}
