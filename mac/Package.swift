// swift-tools-version: 5.9
//
// The native Mac app (PLAN.md 13-native): the show in a Swift app, in place of Electron.
//
// Three targets, split the way tvos/ is and for the same reason, that what can be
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
//  - `CGMetalWall`: the projector's Metal presenter (native/metal, the same library
//    the Electron app's binding wraps), Objective-C++ against Metal, MetalFX,
//    QuartzCore and IOSurface. The app's alone, and on a Mac only: the core stays
//    Foundation and never sees it. MetalFX is linked weak so a Mac without it still
//    opens, and the wall falls back to bilinear.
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
    ],
    targets: [
        .target(
            name: "ChromaGlassShellCore",
            resources: [.copy("Resources/bridge.js"), .copy("Resources/serve.mjs")]
        ),
        .executableTarget(name: "cgshell-probe", dependencies: ["ChromaGlassShellCore"]),
        .target(
            name: "CGMetalWall",
            cxxSettings: [.unsafeFlags(["-fobjc-arc"])],
            linkerSettings: [
                .linkedFramework("Cocoa"),
                .linkedFramework("Metal"),
                .linkedFramework("QuartzCore"),
                .linkedFramework("IOSurface"),
                .unsafeFlags(["-Xlinker", "-weak_framework", "-Xlinker", "MetalFX"]),
            ]
        ),
        .executableTarget(
            name: "ChromaGlassNative",
            dependencies: [
                "ChromaGlassShellCore",
                .target(name: "CGMetalWall", condition: .when(platforms: [.macOS])),
            ],
            resources: [.copy("Resources/metal-mirror.js")]
        ),
    ]
)
