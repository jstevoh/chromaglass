// The plate's surfaces, handed to the helper as mach ports (PLAN 13-native-6a-1).
//
// What was there. The app makes the IOSurfaces the helper draws the plate into, and until
// this file the only way the helper could reach one was by number: the surface was made
// with `kIOSurfaceIsGlobal`, its `IOSurfaceGetID` went down the pipe in the `open` line,
// and the helper's dawn.node called `IOSurfaceLookup`. That works (measured on the show
// Mac, 13-native-6a), but a global surface can be looked up by any process of the same
// user that guesses a small number, and Apple's header has called the flag deprecated
// since macOS 10.11. The supported way to give one process another's surface is a mach
// port made by `IOSurfaceCreateMachPort`.
//
// What this is. A mach port cannot travel down a pipe of JSON lines, so the app checks a
// name in with the bootstrap server, tells the helper that name in its environment
// (`CG_SURFACE_SERVICE`), and answers one kind of question on it: "the surface numbered
// N, please". The lines the app and the helper already exchange do not change: a surface
// is still named by its number in `open`, `resize` and `target`; only how the helper turns
// a number into a surface does (mac/dawn/DawnIOSurface.cpp, `importIOSurfaceByPort`). The
// messages themselves, and why the asking half is a header, are
// Sources/CGSurfacePorts/include/CGSurfacePorts.h.
//
// Who may ask. The kernel stamps every message with its sender's audit token; the answer
// below is given the sender's pid from it and the plate (DawnPlate) answers only its own
// helper. Anyone else gets "no", the same answer as for a number that finds nothing, so
// a stranger learns nothing about which numbers exist. The helper is answered with
// whatever its number finds in the app's own process (`IOSurfaceLookup` there finds the
// app's surfaces whatever their flag, and any other program's global one, which the
// helper could have found by that number itself).
//
// Why it is asked for and not yet the default. dawn.node is built on the release Mac by
// mac/dawn/build.sh and a pull request's checks never build it, so the add-on's half of
// this cannot be proven before a merge. A plate that failed to open would take the Metal
// plate away from a show (PlateByMetalChoice.refuse). So the surfaces stay global, and
// the helper is told no service, unless the app itself was started with
// `CG_SURFACE_PORTS=1`; the reading on the show Mac that lets the default turn over is
// docs/plan/needs/13-native-6a-1-ports-mbp.md. What a pull request does prove, on the
// packed app, is the channel under this file: `--surface-ports-check` (main.swift) runs
// two processes of the app's own binary against each other, with the check's own answer
// and not this class's. This class and the plate's closure run only in that reading.
//
// The film's frames (13-native-6a-1b). The plate's own surfaces are not the only ones the
// helper opens: a playing film's frames (FilmFrames), a stepped film's (FilmStep) and a
// window's or a camera's (FilmCapture) are surfaces too, a fresh handful per film, and
// until this item each was made global whatever the word said. They now follow the same
// rule from the same place, `filmSurface` below, and the helper asks for them on the same
// name. Nothing here had to learn about them: the answer is a lookup by number in this
// process, and a buffer the app holds is found by it whoever made it (the decoder is
// another process, which is why that was read on a Mac and not assumed).
#if canImport(AppKit)
import CGSurfacePorts
import Foundation
import IOSurface

final class PlateSurfacePorts {
    /// The helper's environment variable: the name to ask on. Absent, the helper looks
    /// its surfaces up by number as before (scripts/dawnplate-surfaces.mjs).
    static let key = "CG_SURFACE_SERVICE"
    /// The app's own word for one run: "1" hands the surfaces by port.
    static let word = "CG_SURFACE_PORTS"
    /// One name per plate: the wall's plate and the Preview's each run a helper.
    private static var made = 0

    /// Whether this run was started with the word, read once: `filmSurface` is asked on
    /// every captured frame, and `environment` builds a dictionary each time.
    private static let asked = ProcessInfo.processInfo.environment[word] == "1"
    /// A name that could not be checked in, on any plate of this run: that plate's helper
    /// looks its surfaces up by number, so every film surface made from then on is global
    /// again. One flag for all the plates, and it never clears, because a film's buffers do
    /// not know which plate will show them and a global surface is found on either road; only
    /// the reverse, a private one named to a helper with no service, shows nothing.
    private static var failed = false
    private static let lock = NSLock()

    /// Whether a film's surfaces must be made global for a helper to find them. Asked from
    /// the capture's queue as well as the main thread, so it takes the lock.
    static var filmByNumber: Bool {
        lock.lock(); defer { lock.unlock() }
        return !asked || failed
    }

    /// The `kCVPixelBufferIOSurfacePropertiesKey` of every film buffer a helper is to open:
    /// global when it finds them by number, private when it asks for them by port. An empty
    /// dictionary still asks for an IOSurface behind the buffer.
    static var filmSurface: [String: Any] { filmByNumber ? [kIOSurfaceIsGlobal as String: true] : [:] }

    let name: String
    private let service: OpaquePointer

    /// `find` is asked on a queue of its own for the surface numbered `id` on behalf of
    /// process `pid`; nil is "no". Not the main queue, where it first ran: the helper waits
    /// for the answer inside the frame it is drawing, and while the plate's own surfaces are
    /// asked for once an open, a film's come a few at a time while the show plays, so a main
    /// thread busy with a menu or the page would hold the plate's frame for as long. The
    /// answer needs nothing of the main thread's: it reads the helper's pid and asks the
    /// system for a surface. Nil from here means
    /// the surfaces go by number: the word was not given, or the name could not be
    /// checked in (said in the log, since the helper would then find no service).
    init?(environment: [String: String] = ProcessInfo.processInfo.environment, _ find: @escaping (IOSurfaceID, pid_t) -> IOSurfaceRef?) {
        guard environment[Self.word] == "1" else { return nil }
        Self.made += 1
        let name = "art.chromaglass.plate.\(getpid()).\(String(arc4random(), radix: 16)).\(Self.made)"
        var kernel: Int32 = 0
        // A send right made here is moved into the reply by the C side, which also frees
        // it if the reply cannot be sent; MACH_PORT_NULL is the refusal.
        guard let service = CGSurfacePortsServe(name, DispatchQueue(label: "art.chromaglass.plate.ports", qos: .userInteractive), { id, pid in
            find(id, pid).map(IOSurfaceCreateMachPort) ?? mach_port_t(MACH_PORT_NULL)
        }, &kernel) else {
            Self.lock.lock()
            Self.failed = true
            Self.lock.unlock()
            AppLog.say("plate", "surface ports: the name \(name) could not be checked in (kernel \(kernel)); surfaces go by number")
            return nil
        }
        self.name = name
        self.service = service
    }

    deinit { CGSurfacePortsStop(service) }
}
#endif
