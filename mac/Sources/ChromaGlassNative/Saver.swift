#if canImport(AppKit)
import AppKit
import ChromaGlassShellCore
import WebKit

/// Files the page hands over, saved (PLAN.md 13-native-2b). Where and under what
/// name is the core's (`SavedFiles`, which says why the Downloads folder and no
/// question); this is WebKit's side of it. The show window hands every download here
/// (ShowWindow's navigation answers), and only from its own page or a blob or data
/// address that page made.
final class Saver: NSObject, WKDownloadDelegate {
    private let folder: URL
    /// What this launch saved, newest last, for the check (and the log).
    private(set) var saved: [[String: Any]] = []
    private var names: [ObjectIdentifier: URL] = [:]

    init(folder: URL) {
        self.folder = folder
    }

    func take(_ download: WKDownload) { download.delegate = self }

    func download(_ download: WKDownload, decideDestinationUsing response: URLResponse, suggestedFilename: String, completionHandler: @escaping (URL?) -> Void) {
        do {
            try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        } catch {
            NSLog("ChromaGlass: the folder for saved files cannot be made (%@): %@", folder.path, String(describing: error))
            completionHandler(nil)
            return
        }
        let to = SavedFiles.destination(suggested: suggestedFilename, in: folder)
        names[ObjectIdentifier(download)] = to
        completionHandler(to)
    }

    func downloadDidFinish(_ download: WKDownload) {
        guard let to = names.removeValue(forKey: ObjectIdentifier(download)) else { return }
        let size = (try? FileManager.default.attributesOfItem(atPath: to.path)[.size] as? NSNumber)?.intValue ?? 0
        saved.append(["path": to.path, "bytes": size])
        NSLog("ChromaGlass: saved %@ (%d bytes)", to.path, size)
        // The Dock's Downloads stack bounces for it, as it does for Safari's.
        DistributedNotificationCenter.default().post(name: Notification.Name("com.apple.DownloadFileFinished"), object: to.path)
    }

    func download(_ download: WKDownload, didFailWithError error: Error, resumeData: Data?) {
        let to = names.removeValue(forKey: ObjectIdentifier(download))
        saved.append(["path": to?.path ?? NSNull(), "error": String(describing: error)])
        NSLog("ChromaGlass: a file the show handed over was not saved: %@", String(describing: error))
    }
}
#endif
