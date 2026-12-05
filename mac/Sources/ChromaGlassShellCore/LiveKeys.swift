import Foundation
#if canImport(Security)
import Security
#endif

/// Where the native app keeps the stream keys: the login Keychain itself (PLAN.md
/// 13-native-5; the Electron app's `desktop/keys.js` is the other host's answer).
///
/// A stream key is the password to the owner's channel: anyone holding it can go live
/// as them. So, as in the Electron app, it is never in show.json, a log, a crash report
/// or the page. The page names a key ("youtube"); the app reads it only to hand it down
/// the pipe to the stream's helper (LiveHelper), which hands it to the RTMP client.
///
/// Why the Keychain here and an encrypted file there. Electron's `safeStorage` encrypts
/// with a key Chromium keeps in the Keychain and writes the ciphertext to a file beside
/// show.json; `keys.js` chose it over the `security` command, which takes the password
/// on its command line, where every process can read it. A Swift app has neither
/// problem: `SecItemAdd` puts the key itself in the Keychain, as a generic password
/// under this app's own service name, one item a name, in the process, crossing no
/// command line. The Keychain then does what the file could not: Keychain Access shows
/// the items, a person can delete one there, and macOS's own rule decides which app may
/// read it (the one that made it, and a later build signed by the same team).
///
/// What is lost: a key the Electron app kept is in its file, under Chromium's key,
/// which this app cannot read without asking the person; the hand-over (PLAN
/// 13-native-5a) asks for the keys once instead.
///
/// The names and when each was set are listed, never the keys, as `keys.js` lists
/// them. On a machine with no Keychain (Linux, where the core's check runs) the store
/// says it has none and refuses to keep a key, as `keys.js` does on a box with no
/// keyring; the repository's app then takes a key from the page, and a packed one
/// never does (LiveHelper's `packed`).
public struct LiveKeys {
    /// The service every item is kept under. The app's own; a check gives its own, so
    /// its keys and the performer's never meet.
    public let service: String
    public static let appService = "art.chromaglass.native.stream-key"

    public init(service: String = LiveKeys.appService) {
        self.service = service
    }

    public enum Failure: Error, CustomStringConvertible {
        case noName, noKeychain, keychain(Int32)
        public var description: String {
            switch self {
            case .noName: return "a key needs a name"
            case .noKeychain: return "this machine has no keychain to keep a stream key in"
            case .keychain(let status): return "the Keychain said no (\(status))"
            }
        }
    }

    public var available: Bool {
        #if canImport(Security)
        return true
        #else
        return false
        #endif
    }

    #if canImport(Security)
    private func query(_ name: String? = nil) -> [String: Any] {
        var q: [String: Any] = [kSecClass as String: kSecClassGenericPassword, kSecAttrService as String: service]
        if let name { q[kSecAttrAccount as String] = name }
        return q
    }
    #endif

    /// Keep `key` under `name`; the previous key of that name is gone.
    public func set(_ name: String, _ key: String) throws {
        guard !name.isEmpty else { throw Failure.noName }
        #if canImport(Security)
        // Deleted, then added: an update would keep the old item's creation date, and
        // `list` says when a key was set, which is what the panel shows.
        SecItemDelete(query(name) as CFDictionary)
        var add = query(name)
        add[kSecValueData as String] = Data(key.utf8)
        add[kSecAttrLabel as String] = "ChromaGlass stream key (\(name))"
        add[kSecAttrDescription as String] = "stream key"
        let status = SecItemAdd(add as CFDictionary, nil)
        guard status == errSecSuccess else { throw Failure.keychain(status) }
        #else
        throw Failure.noKeychain
        #endif
    }

    /// The key itself, for the stream's helper only; nil when there is none or it cannot be read.
    public func read(_ name: String) -> String? {
        #if canImport(Security)
        var q = query(name)
        q[kSecReturnData as String] = true
        q[kSecMatchLimit as String] = kSecMatchLimitOne
        var out: CFTypeRef?
        guard SecItemCopyMatching(q as CFDictionary, &out) == errSecSuccess, let data = out as? Data else { return nil }
        return String(data: data, encoding: .utf8)
        #else
        return nil
        #endif
    }

    /// The names and when each was set, sorted by name, as `keys.js`'s `list`: never the keys.
    public func list() -> [[String: Any]] {
        #if canImport(Security)
        var q = query()
        q[kSecReturnAttributes as String] = true
        q[kSecMatchLimit as String] = kSecMatchLimitAll
        var out: CFTypeRef?
        guard SecItemCopyMatching(q as CFDictionary, &out) == errSecSuccess, let items = out as? [[String: Any]] else { return [] }
        let iso = ISO8601DateFormatter()
        iso.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
        return items.compactMap { item -> [String: Any]? in
            guard let name = item[kSecAttrAccount as String] as? String else { return nil }
            let set = (item[kSecAttrCreationDate as String] as? Date).map { iso.string(from: $0) }
            return ["name": name, "set": set ?? NSNull()]
        }.sorted { ($0["name"] as! String) < ($1["name"] as! String) }
        #else
        return []
        #endif
    }

    /// True when there was a key of that name to remove.
    public func remove(_ name: String) -> Bool {
        #if canImport(Security)
        return SecItemDelete(query(name) as CFDictionary) == errSecSuccess
        #else
        return false
        #endif
    }
}
