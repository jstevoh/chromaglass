// swift-tools-version: 5.9
//
// The native Mac app (PLAN.md 13-native): the show in a Swift app, in place of Electron.
//
// Five targets, the first three split the way tvos/ is and for the same reason, that what can be
// proven without a screen should be:
//
//  - `ChromaGlassShellCore`: everything the app does that is not a window. Starting
//    the show server as a helper and bringing it back when it dies, the kept show
//    key, and the bridge the page talks through. Foundation only, so it builds with
//    the Command Line Tools on a Mac and on Linux, where the Measure shards run its
//    check.
//  - `cgshell-probe`: that core, driven from a terminal. `npm run macshell`
//    (scripts/macshell.mjs) starts it against the real `server/remote-server.js` and
//    judges what it did from outside: asks the server itself, kills the helper,
//    kills the probe.
//  - `ChromaGlassNative`: the app. AppKit and WebKit, so a Mac only; on Linux its
//    sources compile to one line that says so.
//  - `CGMetalWall`: the projector drawn by Metal (PLAN 13-native-1b), the very
//    library in native/metal that the Electron app's binding wraps: Objective-C++
//    against Metal, MetalFX, QuartzCore and IOSurface. The app's alone, and a Mac's
//    alone; the core stays Foundation and never sees it. SwiftPM takes no source
//    from outside the package's folder, so its two files here are symbolic links
//    to native/metal, not copies: one library, never two that drift. `npm run
//    macshell -- --core` (which CI runs) fails if either stops being that link.
//    MetalFX is linked weakly so a Mac without it still opens, and the wall falls
//    back to bilinear (CGMetalWall.mm says how).
//
//  - `ChromaGlassRay`: the plate drawn by rays (PLAN 52-13c), Metal's hardware ray
//    tracing and the MetalFX denoiser. A library with no window in it: the app links
//    it to draw the Metal projector from the page's fields (RayShow.swift, 52-13d),
//    and a terminal drives it for the checks; its shaders are
//    text compiled when it starts, one of them written by scripts/opticsmsl.mjs
//    from the shared optics. Empty off a Mac.
//  - `cgray-probe`: that library from a terminal, for `npm run raytrace`.
//  - `cgcover`: another app's window, for the check that covers the show
//    (PLAN 13-native-1u): one dark titled window at the frame it is given, which
//    takes the front as a clicked app does and ends with the app that started it.
//    No code of the show in it. A line of text off a Mac.
//
// No dependencies. The package's floor is macOS 14 so the core and the probe build
// on any current Mac; the app itself asks for macOS 26 when it starts, which is
// where the system's web engine draws WebGPU (mac/README.md says what was measured).

import PackageDescription

let package = Package(
    name: "ChromaGlassMac",
    platforms: [.macOS(.v14)],
    products: [
        .library(name: "ChromaGlassShellCore", targets: ["ChromaGlassShellCore"]),
        .executable(name: "cgshell-probe", targets: ["cgshell-probe"]),
        .executable(name: "ChromaGlassNative", targets: ["ChromaGlassNative"]),
        .library(name: "ChromaGlassRay", targets: ["ChromaGlassRay"]),
        .executable(name: "cgray-probe", targets: ["cgray-probe"]),
        .executable(name: "cgcover", targets: ["cgcover"]),
    ],
    targets: [
        .target(
            name: "ChromaGlassShellCore",
            resources: [.copy("Resources/bridge.js"), .copy("Resources/midi.js"), .copy("Resources/screens.js"), .copy("Resources/engine.js"), .copy("Resources/serve.mjs"), .copy("Resources/live.mjs")]
        ),
        .executableTarget(name: "cgshell-probe", dependencies: ["ChromaGlassShellCore"]),
        .target(
            name: "CGMetalWall",
            // The same flags desktop/native/metal/build.mjs gives clang for this file:
            // it is written for ARC.
            cxxSettings: [.unsafeFlags(["-fobjc-arc"])],
            linkerSettings: [
                .linkedFramework("Cocoa", .when(platforms: [.macOS])),
                .linkedFramework("Metal", .when(platforms: [.macOS])),
                .linkedFramework("QuartzCore", .when(platforms: [.macOS])),
                .linkedFramework("IOSurface", .when(platforms: [.macOS])),
                .unsafeFlags(["-Xlinker", "-weak_framework", "-Xlinker", "MetalFX"], .when(platforms: [.macOS])),
            ]
        ),
        // A plate surface handed to the helper as a mach port (PLAN 13-native-6a-1): the
        // service the app answers on, and the two-process check macpack runs. Plain C;
        // its header's client half is also compiled into dawn.node (mac/dawn/apply.mjs).
        // libbsm reads the asker's pid out of the kernel's audit trailer.
        .target(
            name: "CGSurfacePorts",
            linkerSettings: [
                .linkedFramework("IOSurface", .when(platforms: [.macOS])),
                .linkedFramework("CoreFoundation", .when(platforms: [.macOS])),
                .linkedLibrary("bsm", .when(platforms: [.macOS])),
            ]
        ),
        .executableTarget(
            name: "ChromaGlassNative",
            dependencies: [
                "ChromaGlassShellCore",
                .target(name: "CGMetalWall", condition: .when(platforms: [.macOS])),
                .target(name: "CGSurfacePorts", condition: .when(platforms: [.macOS])),
                // The plate drawn by rays on the Metal projector (RayShow.swift, PLAN 52-13d).
                .target(name: "ChromaGlassRay", condition: .when(platforms: [.macOS])),
            ],
            exclude: ["Info.plist"],
            // The app's Info.plist, written into the binary itself. Until step 4 packs
            // a real ChromaGlass.app the app is one file run from the repository, and
            // macOS reads from an app's Info.plist the sentence it shows when the app
            // first asks for the microphone, the camera or the system's sound; an
            // app with no such sentence is not asked about, it is refused (the
            // system's sound, 13-native-3) or ended (the microphone). A Mac only: the
            // linker elsewhere has no such section, and no such app.
            linkerSettings: [.unsafeFlags(
                ["-Xlinker", "-sectcreate", "-Xlinker", "__TEXT", "-Xlinker", "__info_plist", "-Xlinker", "\(Context.packageDirectory)/Sources/ChromaGlassNative/Info.plist"],
                .when(platforms: [.macOS])
            )]
        ),
        .target(
            name: "ChromaGlassRay",
            resources: [.copy("Resources/optics.msl"), .copy("Resources/trace.msl")]
        ),
        .executableTarget(name: "cgray-probe", dependencies: ["ChromaGlassRay"]),
        .executableTarget(name: "cgcover"),
    ]
)
