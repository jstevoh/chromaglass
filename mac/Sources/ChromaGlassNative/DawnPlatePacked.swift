#if canImport(AppKit)
import Foundation

/// The Dawn helper the signed app carries (PLAN 13-native-6b-14d), so View → Plate Drawn by
/// Metal reaches the packed build the soak and the owner's set play, not only a debug build
/// run from the repository.
///
/// scripts/macpack.mjs packs it into Contents/Resources/dawnplate/: the host
/// (dawnplate-host.mjs) and the modules it imports, the engine as one bundle (plate.mjs), and
/// dawn.node, Dawn with the IOSurface import (mac/dawn/build.sh), signed by the app's own team
/// because the packed Node runs under the hardened runtime and loads only libraries its team
/// signed. The app's own Node (Contents/Resources/node) runs it. A release whose Mac could not
/// build dawn.node ships without the folder, and then `folder` is nil and the item is not in
/// the menu: a switch that could only fail is not offered.
///
/// Why the helper's environment is the app's with some names taken out. A debug build points
/// the helper at the repository's bundle and an npm Dawn by CG_ names, and a performer's shell
/// could carry NODE_OPTIONS or a DYLD_ path into the app; any of those reaching the packed
/// Node would load something the app did not ship (or, for DYLD_, be refused by the hardened
/// runtime and end the helper before its first frame). The packed helper reads only its own
/// folder.
enum PackedPlateHelper {
    /// Contents/Resources/dawnplate when the app carries the helper and its dawn.node; nil
    /// otherwise (a debug build, or a release packed where dawn.node could not be built).
    static let folder: URL? = {
        guard let dir = Bundle.main.resourceURL?.appendingPathComponent("dawnplate") else { return nil }
        let needed = ["dawnplate-host.mjs", "plate.mjs", "dawn.node"]
        return needed.allSatisfy({ FileManager.default.fileExists(atPath: dir.appendingPathComponent($0).path) }) ? dir : nil
    }()

    /// The helper's environment: the app's, less what would point Node or Dawn outside the
    /// folder, with CG_DAWN_NODE at the packed dawn.node.
    static func environment(_ env: [String: String], folder: URL) -> [String: String] {
        var out = env.filter { name, _ in !name.hasPrefix("NODE_") && !name.hasPrefix("DYLD_") && !name.hasPrefix("CG_DAWN") }
        out["CG_DAWN_NODE"] = folder.appendingPathComponent("dawn.node").path
        return out
    }
}
#endif
