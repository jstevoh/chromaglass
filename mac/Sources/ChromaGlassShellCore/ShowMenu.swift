import Foundation

/// The Show menu, as data: what it holds for a given state of the show, before any
/// AppKit (PLAN.md 13-native-2).
///
/// The menu is the Electron app's (desktop/main.js `buildMenu`), item for item, title
/// for title and with the same ids, because the two apps ship side by side and an
/// operator who learnt one must not have to learn the other. It is kept out of the
/// app target so that the rules that matter can be asked from a terminal on any
/// machine (`cgshell-probe menu`, `npm run macshell`): below Pro, OSC and Link are
/// grey and unticked whatever the server was last told, and the one item that is
/// there instead says where Pro is. The app only draws what this returns.
public enum ShowMenu {
    /// Who may send this Mac OSC (desktop/main.js `oscSettings`; the security audit of
    /// 2026-10-28, finding 4: OSC has no key, so it opens off).
    public enum OscMode: String, CaseIterable {
        case off, local, network
        /// The address the server's socket binds for this choice.
        public var bind: String { self == .network ? "0.0.0.0" : "127.0.0.1" }
        public var title: String {
            switch self {
            case .off: return "Off"
            case .local: return "This Mac only"
            case .network: return "From the network"
            }
        }
    }

    public static let oscDefaultPort = 9000

    /// How far the show's assistant may reach (server/assistant.js `ASSISTANT_MODES`),
    /// titled as the Electron menu titles them (desktop/main.js `assistant-menu`), so an
    /// operator who learnt one app reads the other (PLAN.md 44l-1c).
    public enum AssistantMode: String, CaseIterable {
        case off, suggest, play, full
        public var title: String {
            switch self {
            case .off: return "Off"
            case .suggest: return "Suggest (arms looks, you press Go)"
            case .play: return "Play (looks and settings, gently)"
            case .full: return "Full (everything, going live included)"
            }
        }
    }

    /// What the menu is drawn from. `pro` is the server's own word (its `linkTier`),
    /// not the licence the app read at launch: a key put in while the app is open
    /// turns the items on without a restart, and one taken out turns them off.
    public struct State: Equatable {
        public var ambient = false
        public var pro = false
        public var tier = "free"
        public var oscMode = OscMode.off
        public var link = false
        /// The assistant switch as the show server reads it (`assistantSwitchState().mode`):
        /// the file in the data folder, or `CHROMAGLASS_ASSISTANT`, which wins over it.
        public var assistant = AssistantMode.off
        /// NDI Out as the app's own sender holds it (NdiOut.swift, PLAN.md 13.3-7): whether
        /// it is sending, and the one grey line under the switch that says what it is doing
        /// (`NdiState.statusLine`, desktop/main.js `ndiStatusLine`).
        public var ndiOn = false
        public var ndiLine = NdiText.idle
        public init() {}
        public init(ambient: Bool, pro: Bool, tier: String, oscMode: OscMode, link: Bool, assistant: AssistantMode = .off,
                    ndiOn: Bool = false, ndiLine: String = NdiText.idle) {
            self.ambient = ambient; self.pro = pro; self.tier = tier; self.oscMode = oscMode; self.link = link; self.assistant = assistant
            self.ndiOn = ndiOn; self.ndiLine = ndiLine
        }
        /// Home or Pro: the tiers the assistant is licensed for (server/assistantLicence.js
        /// `ASSISTANT_TIERS`). Pro implies it even before the server has named the tier,
        /// the way Electron's `isHomeTier` reads a Pro link tier as Home and up.
        public var home: Bool { pro || tier == "home" || tier == "pro" }
    }

    public enum Kind: String { case check, radio, action, separator, submenu }

    public struct Item {
        public let id: String
        public let title: String
        public let kind: Kind
        public var enabled = true
        public var checked = false
        /// The key, with Command and Shift (the two items that have one have both).
        public var key = ""
        public var children: [Item] = []

        public var json: [String: Any] {
            var out: [String: Any] = ["id": id, "title": title, "kind": kind.rawValue, "enabled": enabled, "checked": checked, "key": key]
            if !children.isEmpty { out["children"] = children.map(\.json) }
            return out
        }
    }

    public static func items(_ state: State) -> [Item] {
        let pro = state.pro
        var list: [Item] = [
            Item(id: "ambient", title: "Ambient TV Mode (Cool & Quiet)", kind: .check, checked: state.ambient, key: "a"),
            Item(id: "sep-1", title: "", kind: .separator),
            Item(id: "details", title: "Show Server Details…", kind: .action, key: "k"),
            Item(id: "osc-menu", title: "OSC input (Pro)", kind: .submenu, enabled: pro, children: OscMode.allCases.map {
                // Below Pro none is ticked, off included: a grey menu that still shows
                // a choice reads as "OSC is in that state", and the server ignores it.
                Item(id: "osc-\($0.rawValue)", title: $0.title, kind: .radio, enabled: pro, checked: pro && state.oscMode == $0)
            }),
            // The page owns the Link switch (it remembers it and asks the server again
            // on every connect), so a click here asks the page, and the tick is the
            // server's own state (desktop/main.js, 13.5-link-menu).
            Item(id: "link", title: "Ableton Link (Pro)", kind: .check, enabled: pro, checked: pro && state.link),
            // The assistant needs Home or better (44l-1b), and the server refuses any mode
            // but off below that. Below Home the submenu is grey and nothing in it is
            // ticked, Off included, for the reason the OSC choices are: a grey tick reads
            // as a state the operator could rely on.
            Item(id: "assistant-menu", title: "Assistant Control (Home & Pro)", kind: .submenu, enabled: state.home, children: AssistantMode.allCases.map {
                Item(id: "assistant-\($0.rawValue)", title: $0.title, kind: .radio, enabled: state.home, checked: state.home && state.assistant == $0)
            }),
            // NDI Out (Pro, PLAN.md 13.3-7), as the Electron menu has it: the switch, the grey
            // line that says what the sender is doing, and the two lines NDI's SDK licence asks
            // for beside every place NDI is chosen (a link to ndi.video, and its trademark
            // line near the mark). Below Pro the switch is grey and unticked even when the
            // sender's state says on, for the reason the OSC choices are: a grey tick reads as
            // a state the operator could rely on, and a tier dropped while sending stops it.
            Item(id: "sep-ndi", title: "", kind: .separator),
            Item(id: "ndi-out", title: NdiText.outTitle, kind: .check, enabled: pro, checked: pro && state.ndiOn),
            Item(id: "ndi-status", title: state.ndiLine, kind: .action, enabled: false),
            Item(id: "ndi-about", title: NdiText.aboutTitle, kind: .action),
            Item(id: "ndi-trademark", title: NdiText.trademark, kind: .action, enabled: false),
        ]
        if !pro {
            list.append(Item(id: "pro-learn-more", title: "Learn More About Pro (OSC & Link)…", kind: .action))
        }
        return list
    }

    /// Where "Learn More About Pro" goes: the Account sheet inside the app for someone
    /// who already has a key (Home), the website for someone with none.
    public static func learnMoreOpensAccount(tier: String) -> Bool { tier != "free" }
    public static let proAddress = "https://chromaglass.art/pro"

    /// What the terminal server prints, for a show with no terminal (desktop/main.js
    /// `showDetails`, line for line).
    public static func details(key: String, port: Int, httpsPort: Int?, hosts: [String], pro: Bool, oscMode: OscMode, oscPort: Int = oscDefaultPort) -> String {
        var lines = ["Show key: \(key)", ""]
        if hosts.isEmpty {
            lines.append("No network: the phone remote and network displays need the laptop on Wi-Fi or Ethernet.")
        } else {
            for host in hosts {
                lines.append("Phone remote: http://\(host):\(port)/?remote=1&key=\(key)")
                if let https = httpsPort {
                    lines.append("Network display: https://\(host):\(https)/?cast=true&key=\(key)")
                } else {
                    lines.append("Network display: https is off on this Mac (WebGPU needs https; use TV at home below, or run \"npm run tunnel\")")
                }
                lines.append("TV at home: http://\(host):\(port)/tv?key=\(key)")
            }
            if httpsPort != nil {
                lines.append("(A network display’s browser warns once that the certificate is self-signed: choose Advanced, then Proceed.)")
            }
        }
        lines.append("")
        if !pro {
            lines.append("OSC in: requires ChromaGlass Pro (UDP port \(oscPort))")
        } else if oscMode == .off {
            lines.append("OSC in: off (Show menu > OSC input turns it on)")
        } else {
            lines.append("OSC in: UDP port \(oscPort), \(oscMode == .local ? "from this Mac only" : "from anyone on the network") (/chromaglass/setting/<key>, /action/<name>, /preset/<id>)")
        }
        lines.append("Every OSC address, with Resolume and TouchDesigner maps: github.com/jstevoh/chromaglass/blob/main/docs/osc.md")
        // The server refuses OSC and Art-Net below Pro (PLAN.md 34a-7a); the details
        // say so, rather than an open port that answers nothing.
        if !pro { lines.append("OSC in and Art-Net need a Pro licence: packets are ignored until one is in.") }
        if port != 3000 {
            lines.append("")
            lines.append("Port 3000 was taken, so this show is on \(port). Looks saved on 3000 are not in this one.")
        }
        return lines.joined(separator: "\n")
    }
}

extension ShowStore {
    /// The OSC choice kept in show.json (`osc`), under the Electron app's own rule:
    /// `OSC_PORT` in the environment wins and is not written down, anything unknown is off.
    public func oscMode(environment: [String: String]) -> ShowMenu.OscMode {
        if let forced = environment["OSC_PORT"] {
            guard let port = Int(forced), port > 0 else { return .off }
            return environment["OSC_BIND"] == ShowMenu.OscMode.local.bind ? .local : .network
        }
        return (read()["osc"] as? String).flatMap(ShowMenu.OscMode.init(rawValue:)) ?? .off
    }
}
