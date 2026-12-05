#if canImport(AppKit)
import ChromaGlassShellCore
import CoreMIDI
import Foundation

/// CoreMIDI, for the page's Web MIDI (PLAN.md 13-native-3; Resources/midi.js is the
/// page's side and says why the app provides the browser's own door).
///
/// One client, one input port joined to every source the Mac has, one output port.
/// Every source, not the one the performer chose: the choice is the page's
/// (`useMidi.ts` sets a handler on the input it wants and none on the rest), as it is
/// in a browser, and a port that is listened to from the start loses no first note.
///
/// Messages arrive on CoreMIDI's own thread, as many times a second as a hand can
/// turn a knob plus twenty-four clock ticks a beat. They are gathered there and handed
/// to the main thread once a turn of its loop, each with the driver's own time, so a
/// burst is one piece of JavaScript and not two hundred, and no note's time is the
/// time a queue got round to it.
///
/// Nothing starts until a page asks (`start`): an app that never hears
/// `requestMIDIAccess` never opens a MIDI client, and a Mac with no controller is
/// asked nothing.
final class MidiHost {
    /// Called on the main thread.
    var onHeard: (([Midi.Heard]) -> Void)?
    var onPorts: (([String: Any]) -> Void)?

    private var client = MIDIClientRef()
    private var inPort = MIDIPortRef()
    private var outPort = MIDIPortRef()
    private var started = false
    private var inputs: [Midi.Port] = []
    private var outputs: [Midi.Port] = []
    private var destinations: [String: MIDIEndpointRef] = [:]
    private var rescan = false

    /// Shared with CoreMIDI's thread: which source is which id, and what has been heard.
    private let lock = NSLock()
    private var sources: [MIDIEndpointRef: String] = [:]
    private var pending: [Midi.Heard] = []
    private var flushing = false

    var ports: [String: Any] { Midi.ports(inputs: inputs, outputs: outputs) }

    // MARK: The Mac's clock, in milliseconds

    private static let timebase: (numer: Double, denom: Double) = {
        var info = mach_timebase_info_data_t()
        mach_timebase_info(&info)
        return (Double(info.numer), Double(max(1, info.denom)))
    }()
    static func hostMs(_ ticks: UInt64 = mach_absolute_time()) -> Double {
        Double(ticks) * timebase.numer / timebase.denom / 1_000_000
    }
    private static func ticks(hostMs: Double) -> UInt64 {
        UInt64(max(0, hostMs * 1_000_000 * timebase.denom / timebase.numer))
    }

    // MARK: Starting, and what is plugged in

    func start() -> Bool {
        if started { return true }
        var status = MIDIClientCreateWithBlock("ChromaGlass" as CFString, &client) { [weak self] _ in
            // Something was plugged in, pulled out or renamed. CoreMIDI says so several
            // times for one cable; look once, after it has finished saying.
            DispatchQueue.main.async {
                guard let self, !self.rescan else { return }
                self.rescan = true
                DispatchQueue.main.asyncAfter(deadline: .now() + 0.15) {
                    self.rescan = false
                    self.scan(tell: true)
                }
            }
        }
        guard status == noErr else { NSLog("ChromaGlass: MIDI did not start (%d).", status); return false }
        status = MIDIInputPortCreateWithProtocol(client, "ChromaGlass in" as CFString, ._1_0, &inPort) { [weak self] list, source in
            self?.received(list, from: MIDIEndpointRef(truncatingIfNeeded: UInt(bitPattern: source)))
        }
        guard status == noErr else { NSLog("ChromaGlass: no MIDI input port (%d).", status); return false }
        status = MIDIOutputPortCreate(client, "ChromaGlass out" as CFString, &outPort)
        guard status == noErr else { NSLog("ChromaGlass: no MIDI output port (%d).", status); return false }
        started = true
        scan(tell: false)
        return true
    }

    private func describe(_ endpoint: MIDIEndpointRef) -> Midi.Port? {
        var unique: Int32 = 0
        guard MIDIObjectGetIntegerProperty(endpoint, kMIDIPropertyUniqueID, &unique) == noErr else { return nil }
        func text(_ property: CFString) -> String {
            var value: Unmanaged<CFString>?
            guard MIDIObjectGetStringProperty(endpoint, property, &value) == noErr, let got = value else { return "" }
            return got.takeRetainedValue() as String
        }
        // The display name is the one a person knows it by ("APC40 mkII"); the plain
        // name of an endpoint is often only "Port 1".
        let shown = text(kMIDIPropertyDisplayName)
        return Midi.Port(id: String(unique), name: shown.isEmpty ? text(kMIDIPropertyName) : shown, manufacturer: text(kMIDIPropertyManufacturer))
    }

    private func scan(tell: Bool) {
        var found: [MIDIEndpointRef: String] = [:]
        var ins: [Midi.Port] = []
        for index in 0..<MIDIGetNumberOfSources() {
            let source = MIDIGetSource(index)
            guard source != 0, let port = describe(source) else { continue }
            found[source] = port.id
            ins.append(port)
        }
        lock.lock()
        let before = sources
        sources = found
        lock.unlock()
        for source in before.keys where found[source] == nil { MIDIPortDisconnectSource(inPort, source) }
        // The source's own reference rides along as the connection's tag, so a message
        // says which port it came in on without a search.
        for source in found.keys where before[source] == nil { MIDIPortConnectSource(inPort, source, UnsafeMutableRawPointer(bitPattern: UInt(source))) }

        var outs: [Midi.Port] = []
        var reach: [String: MIDIEndpointRef] = [:]
        for index in 0..<MIDIGetNumberOfDestinations() {
            let destination = MIDIGetDestination(index)
            guard destination != 0, let port = describe(destination) else { continue }
            reach[port.id] = destination
            outs.append(port)
        }
        let changed = ins != inputs || outs != outputs
        inputs = ins
        outputs = outs
        destinations = reach
        if tell && changed { onPorts?(ports) }
    }

    // MARK: In

    private func received(_ list: UnsafePointer<MIDIEventList>, from source: MIDIEndpointRef) {
        var heard: [(words: [UInt32], stamp: UInt64)] = []
        for packet in list.unsafeSequence() {
            // A packet is as long as its words, and the struct Swift sees is the
            // longest one there can be: read the three fields where they lie rather
            // than copy a whole struct from a buffer that may end sooner.
            let raw = UnsafeRawPointer(packet)
            let stamp = raw.loadUnaligned(as: UInt64.self)
            let count = min(64, Int(raw.loadUnaligned(fromByteOffset: 8, as: UInt32.self)))
            var words: [UInt32] = []
            words.reserveCapacity(count)
            for index in 0..<count { words.append(raw.loadUnaligned(fromByteOffset: 12 + index * 4, as: UInt32.self)) }
            heard.append((words, stamp))
        }
        lock.lock()
        if let id = sources[source] {
            for (words, stamp) in heard {
                // No time from the driver means "now".
                let at = MidiHost.hostMs(stamp == 0 ? mach_absolute_time() : stamp)
                for bytes in Midi.messages(fromUMP: words) { pending.append(Midi.Heard(port: id, bytes: bytes, hostMs: at)) }
            }
        }
        let ask = !pending.isEmpty && !flushing
        if ask { flushing = true }
        lock.unlock()
        if ask { DispatchQueue.main.async { [weak self] in self?.flush() } }
    }

    private func flush() {
        lock.lock()
        let batch = pending
        pending.removeAll(keepingCapacity: true)
        flushing = false
        lock.unlock()
        if !batch.isEmpty { onHeard?(batch) }
    }

    // MARK: Out

    /// Send whole messages to one destination, now or at a time on the Mac's clock.
    /// False for a port that is gone or bytes that are not whole messages; the page's
    /// shim has already thrown for the second, so this is the last line, not the first.
    func send(to id: String, bytes: [UInt8], atHostMs: Double) -> Bool {
        guard started, let destination = destinations[id], let words = Midi.ump(fromBytes: bytes) else { return false }
        // The time is the page's to name and so the page's to get wrong: not a number,
        // or a wall-clock time where the page's own clock was meant, is a tick count
        // no integer holds. Anything but a moment within the next minute is "now".
        let ahead = atHostMs - MidiHost.hostMs()
        let stamp = atHostMs.isFinite && ahead > 0 && ahead < 60_000 ? MidiHost.ticks(hostMs: atHostMs) : 0
        return MidiHost.deliver(words, at: stamp) { MIDISendEventList(outPort, destination, $0) }
    }

    /// One list a message. A list has room for a handful of packets and says "full" by
    /// handing back nothing, which is one more thing to get wrong for no gain: lamps on
    /// a controller are a message at a time.
    private static func deliver(_ words: [UInt32], at stamp: MIDITimeStamp, _ send: (UnsafePointer<MIDIEventList>) -> OSStatus) -> Bool {
        var ok = true
        for word in words {
            var list = MIDIEventList()
            var one = word
            let packet = MIDIEventListInit(&list, ._1_0)
            _ = MIDIEventListAdd(&list, MemoryLayout<MIDIEventList>.size, packet, stamp, 1, &one)
            if send(&list) != noErr { ok = false }
        }
        return ok
    }

    // MARK: The check's own two ports (debug builds)

    #if DEBUG
    private var checkSource = MIDIEndpointRef()
    private var checkSink = MIDIEndpointRef()
    private var sunk: [[UInt8]] = []

    /// A source and a destination of the check's own, so a note can be played into
    /// CoreMIDI and one sent by the page caught on the far side of it, with no
    /// controller on the desk. They are real ports to the Mac for as long as the
    /// check's app runs, and to the page they are an input and an output like any.
    func checkLoop() -> Bool {
        guard start() else { return false }
        if checkSource != 0 { return true }
        guard MIDISourceCreateWithProtocol(client, "ChromaGlass Check Keys" as CFString, ._1_0, &checkSource) == noErr else { return false }
        let made = MIDIDestinationCreateWithProtocol(client, "ChromaGlass Check Lamps" as CFString, ._1_0, &checkSink) { [weak self] list, _ in
            guard let self else { return }
            var got: [[UInt8]] = []
            for packet in list.unsafeSequence() {
                let raw = UnsafeRawPointer(packet)
                let count = min(64, Int(raw.loadUnaligned(fromByteOffset: 8, as: UInt32.self)))
                let words = (0..<count).map { raw.loadUnaligned(fromByteOffset: 12 + $0 * 4, as: UInt32.self) }
                got.append(contentsOf: Midi.messages(fromUMP: words))
            }
            self.lock.lock()
            self.sunk.append(contentsOf: got)
            self.lock.unlock()
        }
        guard made == noErr else { return false }
        // Known ids, so a check can name these two in what the page keeps before it
        // mounts (useMidi.ts reads its chosen input and output by id, once): the rig's
        // lines (scripts/macshell-rig.mjs) choose them as a performer would, and the
        // controller's lamps are then the output the page lights, not whichever port
        // the Mac happens to list first. CoreMIDI gives a new endpoint a random id and
        // refuses one already taken; refused, the random id stays and the check says so.
        _ = MIDIObjectSetIntegerProperty(checkSource, kMIDIPropertyUniqueID, MidiHost.checkKeysId)
        _ = MIDIObjectSetIntegerProperty(checkSink, kMIDIPropertyUniqueID, MidiHost.checkLampsId)
        scan(tell: true)
        return true
    }

    /// The check ports' ids (scripts/macshell-rig.mjs names the same two numbers).
    static let checkKeysId: Int32 = 1_667_000_001
    static let checkLampsId: Int32 = 1_667_000_002

    func checkPlay(_ bytes: [UInt8]) -> Bool {
        guard checkSource != 0, let words = Midi.ump(fromBytes: bytes) else { return false }
        return MidiHost.deliver(words, at: mach_absolute_time()) { MIDIReceivedEventList(checkSource, $0) }
    }

    func checkSunk() -> [[UInt8]] {
        lock.lock()
        defer { lock.unlock() }
        return sunk
    }
    #endif
}
#endif
