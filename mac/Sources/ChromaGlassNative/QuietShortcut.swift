#if os(macOS)
import AppKit
import ChromaGlassShellCore

/// Do Not Disturb, by the only door macOS leaves open (PLAN.md 13-native-1v). No app may
/// turn a Focus on or off, read which one is on, or ask for permission to: the one thing on
/// a Mac that may is a shortcut its owner has added. So the app writes that shortcut itself,
/// has macOS sign it, and opens it; the owner presses Add Shortcut, once for this Mac, and
/// from then on it is run from here with one word, on or off.
///
/// Files that were read instead and why not: the Focus database in the owner's Library says
/// which Focus is on, and macOS gives it only to an app with Full Disk Access, which is a
/// great deal to ask of somebody for one line in a menu.
enum QuietShortcut {
    static let name = "ChromaGlass Show Mode"
    private static let tool = "/usr/bin/shortcuts"

    /// Whether the one step has been done. Asked of macOS each time: a shortcut can be
    /// renamed or thrown away between two shows.
    static func added() -> Bool {
        let list = run(["list"], within: 10)
        return list.code == 0 && list.said.split(separator: "\n").contains { $0 == name }
    }

    /// Throw it. The shortcut answers with what it did, since it can see whether a Focus was
    /// on already and the app cannot: one the owner had on before the show is not ours to
    /// turn off after it.
    static func run(on: Bool) -> ShowMode.Quiet {
        guard added() else { return .missing }
        // Nothing said is a shortcut its owner has edited. It ran, and what it changed is
        // taken for ours: a Focus left on for days is worse than one turned off too soon.
        guard let said = ask(on ? "on" : "off") else { return .failed }
        return said.contains("already") ? .already : said.contains("over") ? .over : .changed
    }

    /// The Focus that is on, by name, "" for none and nil when the shortcut cannot say. It
    /// changes nothing.
    static func look() -> String? {
        guard added(), let said = ask("look"), let at = said.range(of: "focus:") else { return nil }
        return said[at.upperBound...].trimmingCharacters(in: .whitespacesAndNewlines)
    }

    /// The shortcut run with one word, and what it said. Nil when it did not run.
    private static func ask(_ said: String) -> String? {
        guard let folder = try? scratch() else { return nil }
        defer { try? FileManager.default.removeItem(at: folder) }
        let word = folder.appendingPathComponent("word.txt"), answer = folder.appendingPathComponent("answer.txt")
        guard (try? Data(said.utf8).write(to: word)) != nil else { return nil }
        let ran = run(["run", name, "--input-path", word.path, "--output-path", answer.path], within: 20)
        guard ran.code == 0 else {
            AppLog.say("show-mode", "the shortcut did not run (\(ran.code)): \(ran.said.prefix(200))")
            return nil
        }
        return (try? String(contentsOf: answer, encoding: .utf8)) ?? ""
    }

    /// Write the shortcut, sign it and open it for its owner to add. Nil when Shortcuts has
    /// it on screen, else why not, in words for a person. Given a folder, the signed file is
    /// left there and nothing is opened: a check's own step on a Mac whose screen is in use.
    static func offer(leftIn place: URL? = nil) -> String? {
        guard let folder = try? scratch() else { return "There is no room to write the shortcut." }
        let plain = folder.appendingPathComponent("plain.shortcut")
        // Shortcuts names what it adds after the file.
        let signed = folder.appendingPathComponent("\(name).shortcut")
        guard let data = try? PropertyListSerialization.data(fromPropertyList: workflow, format: .binary, options: 0),
              (try? data.write(to: plain)) != nil else { return "There is no room to write the shortcut." }
        // macOS opens no unsigned shortcut, and signs one over the network with the owner's
        // Apple account. `anyone` needs no contact card on the Mac that opens it.
        for mode in ["anyone", "people-who-know-me"] {
            let did = run(["sign", "--mode", mode, "--input", plain.path, "--output", signed.path], within: 40)
            if did.code == 0, FileManager.default.fileExists(atPath: signed.path) {
                try? FileManager.default.removeItem(at: plain)
                if let place {
                    let there = place.appendingPathComponent(signed.lastPathComponent)
                    do { try FileManager.default.copyItem(at: signed, to: there) } catch { return error.localizedDescription }
                    try? FileManager.default.removeItem(at: folder)
                    return nil
                }
                // The folder stays: Shortcuts reads the file after this returns, and macOS
                // empties the temporary folder by itself.
                return NSWorkspace.shared.open(signed) ? nil : "Shortcuts did not open."
            }
            AppLog.say("show-mode", "signing for \(mode) failed (\(did.code)): \(did.said.prefix(200))")
        }
        return "macOS did not sign the shortcut. It needs the internet, and this Mac signed in to iCloud."
    }

    // MARK: The shortcut

    /// Given "on": with Do Not Disturb on already, say so and touch nothing, else turn it on
    /// until it is turned off, and say whether another Focus gave way. Given "look", say which
    /// Focus is on. Given anything else, turn Do Not Disturb off.
    ///
    /// It first took any Focus for a silent Mac. The first Mac it was tried on had had
    /// Personal on for a day, turned on by where the Mac was, and Show mode said that
    /// notifications were silenced when it had not touched them (2026-12-24). A Focus is told
    /// from another only by its name, which is in the Mac's own language: on a Mac that is
    /// not in English a Do Not Disturb already on reads as another Focus, and goes off after
    /// the show with ours.
    private static var workflow: [String: Any] {
        let word = UUID().uuidString, focus = UUID().uuidString, called = UUID().uuidString
        let asked = UUID().uuidString, looked = UUID().uuidString, was = UUID().uuidString, same = UUID().uuidString
        func action(_ id: String, _ with: [String: Any] = [:]) -> [String: Any] {
            ["WFWorkflowActionIdentifier": "is.workflow.actions.\(id)", "WFWorkflowActionParameters": with]
        }
        func token(_ value: [String: Any]) -> [String: Any] { ["Value": value, "WFSerializationType": "WFTextTokenAttachment"] }
        func output(of id: String, called: String) -> [String: Any] { token(["Type": "ActionOutput", "OutputUUID": id, "OutputName": called]) }
        func when(_ group: String, _ input: [String: Any], _ test: [String: Any]) -> [String: Any] {
            action("conditional", ["GroupingIdentifier": group, "WFControlFlowMode": 0, "WFInput": ["Type": "Variable", "Variable": input] as [String: Any]].merging(test) { a, _ in a })
        }
        func otherwise(_ group: String) -> [String: Any] { action("conditional", ["GroupingIdentifier": group, "WFControlFlowMode": 1]) }
        func end(_ group: String) -> [String: Any] { action("conditional", ["GroupingIdentifier": group, "WFControlFlowMode": 2]) }
        func say(_ text: String) -> [String: Any] {
            action("output", ["WFOutput": ["Value": ["string": text], "WFSerializationType": "WFTextTokenString"] as [String: Any]])
        }
        /// Text with the output of an earlier step at its end.
        func text(_ before: String, _ id: String, called: String) -> [String: Any] {
            ["Value": ["string": before + "\u{FFFC}", "attachmentsByRange": ["{\(before.utf16.count), 1}": ["Type": "ActionOutput", "OutputUUID": id, "OutputName": called]]] as [String: Any],
             "WFSerializationType": "WFTextTokenString"]
        }
        func disturb(_ enabled: Bool) -> [String: Any] {
            var with: [String: Any] = ["Operation": "Turn", "Enabled": enabled ? 1 : 0, "FocusModes": ["Identifier": "com.apple.donotdisturb.mode.default", "DisplayString": "Do Not Disturb"]]
            if enabled { with["AssertionType"] = "Turned Off" }
            return action("dnd.set", with)
        }
        return [
            "WFWorkflowMinimumClientVersion": 900,
            "WFWorkflowMinimumClientVersionString": "900",
            "WFWorkflowClientVersion": "2605.0.5",
            "WFWorkflowIcon": ["WFWorkflowIconStartColor": 463_140_863, "WFWorkflowIconGlyphNumber": 59_511],
            "WFWorkflowImportQuestions": [Any](),
            "WFWorkflowTypes": [Any](),
            "WFWorkflowInputContentItemClasses": ["WFStringContentItem", "WFGenericFileContentItem"],
            "WFWorkflowOutputContentItemClasses": ["WFStringContentItem"],
            "WFWorkflowHasShortcutInputVariables": true,
            "WFWorkflowActions": [
                action("detect.text", ["UUID": word, "WFInput": token(["Type": "ExtensionInput"])]),
                action("dnd.getfocus", ["UUID": focus]),
                action("gettext", ["UUID": called, "WFTextActionText": text("focus:", focus, called: "Current Focus")]),
                when(looked, output(of: word, called: "Text"), ["WFCondition": 4, "WFConditionalActionString": "look"]),
                action("output", ["WFOutput": text("", called, called: "Text")]),
                end(looked),
                when(asked, output(of: word, called: "Text"), ["WFCondition": 4, "WFConditionalActionString": "on"]),
                when(was, output(of: focus, called: "Current Focus"), ["WFCondition": 100]),
                when(same, output(of: called, called: "Text"), ["WFCondition": 4, "WFConditionalActionString": "focus:Do Not Disturb"]),
                say("already"),
                otherwise(same),
                disturb(true),
                say("over"),
                end(same),
                otherwise(was),
                disturb(true),
                say("changed"),
                end(was),
                otherwise(asked),
                disturb(false),
                say("changed"),
                end(asked),
            ],
        ]
    }

    // MARK: Running a tool

    private static func scratch() throws -> URL {
        let folder = FileManager.default.temporaryDirectory.appendingPathComponent("chromaglass-show-mode-\(UUID().uuidString)")
        try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        return folder
    }

    /// With an end to it: a shortcut that stops to ask something would otherwise hold Show
    /// mode, and a quit behind it, for good.
    private static func run(_ words: [String], within seconds: Double) -> (code: Int32, said: String) {
        let child = Process(), pipe = Pipe(), done = DispatchSemaphore(value: 0)
        child.executableURL = URL(fileURLWithPath: tool)
        child.arguments = words
        child.standardInput = FileHandle.nullDevice
        child.standardOutput = pipe
        child.standardError = pipe
        child.terminationHandler = { _ in done.signal() }
        do { try child.run() } catch { return (-1, error.localizedDescription) }
        DispatchQueue.global().asyncAfter(deadline: .now() + seconds) { if child.isRunning { child.terminate() } }
        let said = String(decoding: pipe.fileHandleForReading.readDataToEndOfFile(), as: UTF8.self)
        done.wait()
        return (child.terminationStatus, said)
    }
}
#endif
