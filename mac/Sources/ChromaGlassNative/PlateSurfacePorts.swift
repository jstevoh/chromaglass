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

    let name: String
    private let service: OpaquePointer

    /// `find` is asked on the main queue, where the plate's surfaces are written, for the
    /// surface numbered `id` on behalf of process `pid`; nil is "no". Nil from here means
    /// the surfaces go by number: the word was not given, or the name could not be
    /// checked in (said in the log, since the helper would then find no service).
    init?(environment: [String: String] = ProcessInfo.processInfo.environment, _ find: @escaping (IOSurfaceID, pid_t) -> IOSurfaceRef?) {
        guard environment[Self.word] == "1" else { return nil }
        Self.made += 1
        let name = "art.chromaglass.plate.\(getpid()).\(String(arc4random(), radix: 16)).\(Self.made)"
        var kernel: Int32 = 0
        // A send right made here is moved into the reply by the C side, which also frees
        // it if the reply cannot be sent; MACH_PORT_NULL is the refusal.
        guard let service = CGSurfacePortsServe(name, DispatchQueue.main, { id, pid in
            find(id, pid).map(IOSurfaceCreateMachPort) ?? mach_port_t(MACH_PORT_NULL)
        }, &kernel) else {
            AppLog.say("plate", "surface ports: the name \(name) could not be checked in (kernel \(kernel)); surfaces go by number")
            return nil
        }
        self.name = name
        self.service = service
    }

    deinit { CGSurfacePortsStop(service) }
}
#endif
