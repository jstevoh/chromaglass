import Foundation

/// Where a file the page hands over is saved (PLAN.md 13-native-2b).
///
/// The page saves things the way a web page does: a link with `download` on it,
/// pointing at a blob it made (a take from the Record button, a preset exported, a
/// crash report, the settings as a file). Chromium saves those by itself, so the
/// Electron app never had to; WKWebView hands each one to its host as a download and
/// saves nothing unless the host says where. Without this, every such button in the
/// native app did nothing at all.
///
/// The answer is the Downloads folder, under the name the page gave, as Safari does,
/// with no question asked. A save panel was the other way, and it is a sheet over the
/// desks in the middle of a set, for a take the performer already chose to keep by
/// pressing the button. The name is the page's own, but it is the page's to suggest,
/// not to decide: no folders, nothing hidden, nothing that leaves the folder, and an
/// existing file is never written over ("take.webm", then "take 2.webm", as the
/// Finder numbers copies).
public enum SavedFiles {
    /// A name the page suggested, made safe to save under: only its last part, no
    /// leading dots (a hidden file, or `..`), no characters the Finder or the shell
    /// trips on, and never empty.
    public static func safeName(_ suggested: String) -> String {
        let last = suggested.split(whereSeparator: { $0 == "/" || $0 == "\\" }).last.map(String.init) ?? ""
        let banned = CharacterSet(charactersIn: ":\u{0}").union(.controlCharacters).union(.newlines)
        var name = String(String.UnicodeScalarView(last.unicodeScalars.filter { !banned.contains($0) }))
        while name.hasPrefix(".") { name.removeFirst() }
        name = name.trimmingCharacters(in: .whitespaces)
        if name.count > 200 {
            let ext = (name as NSString).pathExtension
            let stem = String((name as NSString).deletingPathExtension.prefix(200 - ext.count - 1))
            name = ext.isEmpty ? stem : "\(stem).\(ext)"
        }
        return name.isEmpty ? "ChromaGlass download" : name
    }

    /// The file to save `suggested` as in `folder`: its safe name, numbered past any
    /// file already there.
    public static func destination(suggested: String, in folder: URL, exists: (URL) -> Bool = { FileManager.default.fileExists(atPath: $0.path) }) -> URL {
        let name = safeName(suggested)
        let first = folder.appendingPathComponent(name)
        if !exists(first) { return first }
        let ext = (name as NSString).pathExtension
        let stem = (name as NSString).deletingPathExtension
        for n in 2...9999 {
            let next = folder.appendingPathComponent(ext.isEmpty ? "\(stem) \(n)" : "\(stem) \(n).\(ext)")
            if !exists(next) { return next }
        }
        return folder.appendingPathComponent("\(stem) \(UUID().uuidString)\(ext.isEmpty ? "" : ".\(ext)")")
    }

    /// The folder: the person's Downloads, or for a check's launch the app's own folder
    /// (`CHROMAGLASS_USER_DATA`), so a check never leaves files in a real Downloads.
    public static func folder(checking: Bool, dataDir: URL) -> URL {
        if checking { return dataDir.appendingPathComponent("Downloads", isDirectory: true) }
        return FileManager.default.urls(for: .downloadsDirectory, in: .userDomainMask).first
            ?? URL(fileURLWithPath: NSHomeDirectory()).appendingPathComponent("Downloads", isDirectory: true)
    }
}
