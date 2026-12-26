// The ray tracer driven from a terminal (PLAN 52-13c), for `npm run raytrace`
// (scripts/raytrace.mjs), which writes the scenes, knows the answers and judges;
// this only draws and reports. It prints one line of JSON.
//
//   cgray-probe compile <tier>           the shaders and pipelines built, nothing drawn
//   cgray-probe shaders text             the shaders alone, which needs no ray tracing hardware: a hosted Mac can ask
//   cgray-probe optics <cases.json>     every shared law asked of Metal (24 floats a case in, 4 out)
//   cgray-probe render <scene.json> --tier <name> --frames <n> [--mean] [--size WxH] [--f32 file] [--png file] [--exposure x]
//          [--move dx,dy] [--motion k]    the spheres come in from the side at dx,dy metres a frame and stand where the
//                                         scene has them on the last; the denoiser is told k times that motion (1)
//   cgray-probe bench <scene.json> [--size WxH]    each tier's GPU milliseconds, medians of 60 frames after 30
//   cgray-probe livefilm <dir of .bin> --tier <name> [--size WxH] [--lamp bright|dark|gels] [--out dir]   numbered PNGs of the app's path
//   cgray-probe live <fields.bin> --tier <name> [--frames n] [--size WxH] [--png file] [--dimmer d] [--knee k]   the app's path for the page's fields (52-13d), the finish's dials overridden (52-13q)
//
// A scene file is RayScene as JSON: plate [w, h]; media [[a, b, dye], ...]; layers
// [{flat: z} or {file: raw float32, side: n}, above, below]; dye {file, side};
// spheres [[x, y, z, r, filmTop, filmWaterline, filmIor, inside], ...]; planes [[sphere, nx, ny, nz, off, film], ...];
// borders [[[i, j, k], [x, y, z], [dx, dy, dz], r], ...]; lights
// [[x, y, z, kind, ax, ay, az, rIn, r, g, b, rOut], ...]; eye, target, up, fovY,
// aperture, focus, lightBlur. Lengths in metres.
#if canImport(Metal) && canImport(MetalFX)
import ChromaGlassRay
import Foundation
import Metal
import MetalFX
import ImageIO
import UniformTypeIdentifiers
import simd

func fail(_ s: String) -> Never { FileHandle.standardError.write((s + "\n").data(using: .utf8)!); exit(1) }
func emit(_ o: Any) { print(String(data: try! JSONSerialization.data(withJSONObject: o, options: [.sortedKeys]), encoding: .utf8)!) }
let args = CommandLine.arguments
/// The rows the kernel is handed for the foam (`--cells`), as numbers JSON can carry; empty when not asked for.
func cellsOut(_ r: RayRenderer, _ spheres: Int) -> [[Double]] {
    guard args.contains("--cells") else { return [] }
    return r.cellRows(spheres: spheres).map { row in row.map { Double($0) } }
}
func opt(_ n: String) -> String? { args.firstIndex(of: n).flatMap { $0 + 1 < args.count ? args[$0 + 1] : nil } }
func floats(_ path: String) -> [Float] {
    guard let d = FileManager.default.contents(atPath: path) else { fail("cannot read \(path)") }
    return d.withUnsafeBytes { Array($0.bindMemory(to: Float.self)) }
}
func f(_ v: Any?) -> Float { Float((v as? NSNumber)?.doubleValue ?? 0) }
func v3(_ v: Any?) -> SIMD3<Float> { let a = v as? [Any] ?? []; return SIMD3(f(a[0]), f(a[1]), f(a[2])) }

func scene(_ path: String) -> RayScene {
    guard let d = FileManager.default.contents(atPath: path), let j = try? JSONSerialization.jsonObject(with: d) as? [String: Any] else { fail("cannot read scene \(path)") }
    let dir = (path as NSString).deletingLastPathComponent
    func at(_ p: String) -> String { p.hasPrefix("/") ? p : dir + "/" + p }
    var s = RayScene()
    if let p = j["plate"] as? [Any] { s.plate = SIMD2(f(p[0]), f(p[1])) }
    if let m = j["media"] as? [[Any]] { s.media = m.map { SIMD3(f($0[0]), f($0[1]), f($0[2])) } }
    for l in j["layers"] as? [[String: Any]] ?? [] {
        let above = Int(f(l["above"])), below = Int(f(l["below"]))
        if let file = l["file"] as? String { s.layers.append((floats(at(file)), Int(f(l["side"])), above, below)) }
        else { s.layers.append(([f(l["flat"])], 1, above, below)) }
    }
    if let dye = j["dye"] as? [String: Any], let file = dye["file"] as? String { s.dye = (floats(at(file)), Int(f(dye["side"]))) }
    s.spheres = (j["spheres"] as? [[Any]] ?? []).map { RaySphere(center: SIMD3(f($0[0]), f($0[1]), f($0[2])), radius: f($0[3]), filmTop: f($0[4]), filmWaterline: f($0[5]), filmIor: f($0[6]), inside: Int(f($0[7]))) }
    // A bubble's flat walls (52-13g-2): [sphere, nx, ny, nz, distance from the centre, film nm], the two sides of
    // a wall one after the other, as the page sends them, so that each knows the bubble it faces.
    let walls = j["planes"] as? [[Any]] ?? []
    s.planes = walls.enumerated().map { (i, w) in RayPlane(sphere: Int(f(w[0])), normal: SIMD3(f(w[1]), f(w[2]), f(w[3])), off: f(w[4]), film: f(w[5]), toward: (i ^ 1) < walls.count ? Int(f(walls[i ^ 1][0])) : -1) }
    // The liquid where three walls meet (52-13o): [[three spheres], a point of its axis, the axis, the faces' radius].
    s.borders = (j["borders"] as? [[Any]] ?? []).map { b in
        let of = b[0] as? [Any] ?? [], at = v3(b[1]), axis = v3(b[2])
        return RayBorder(cells: (Int(f(of[0])), Int(f(of[1])), Int(f(of[2]))), at: at, axis: axis, r: f(b[3]))
    }
    s.lights = (j["lights"] as? [[Any]] ?? []).map { RayLight(pos: SIMD3(f($0[0]), f($0[1]), f($0[2])), kind: f($0[3]), axis: SIMD3(f($0[4]), f($0[5]), f($0[6])), rIn: f($0[7]), radiance: SIMD3(f($0[8]), f($0[9]), f($0[10])), rOut: f($0[11])) }
    if j["eye"] != nil { s.eye = v3(j["eye"]) }; if j["target"] != nil { s.target = v3(j["target"]) }; if j["up"] != nil { s.up = v3(j["up"]) }
    if j["fovY"] != nil { s.fovY = f(j["fovY"]) }; s.aperture = f(j["aperture"]); s.focus = j["focus"] != nil ? f(j["focus"]) : simd_length(s.target - s.eye)
    if j["lightBlur"] != nil { s.lightBlur = f(j["lightBlur"]) }
    return s
}
func size() -> (Int, Int) { let p = (opt("--size") ?? "1280x800").split(separator: "x").compactMap { Int($0) }; return (p[0], p[1]) }
func median(_ a: [Double]) -> Double { let s = a.sorted(); return s.isEmpty ? 0 : s[s.count / 2] }

// The probe's own finish, for a picture a person looks at: exposure, straight up to 0.8 so a
// dye keeps its colour, a shoulder above it that never clips, then the sRGB curve. The show's finish is 52-2's pass; this is not it.
func png(_ px: [Float], _ w: Int, _ h: Int, _ path: String, exposure: Float) {
    var b = [UInt8](repeating: 255, count: w * h * 4)
    for i in 0..<(w * h) { for c in 0..<3 {
        var x = max(px[i * 4 + c], 0) * exposure
        if x > 0.8 { x = 0.8 + 0.2 * (1 - exp(-(x - 0.8) / 0.2)) }
        let e = x <= 0.0031308 ? 12.92 * x : 1.055 * pow(x, 1 / 2.4) - 0.055
        b[i * 4 + c] = UInt8(max(0, min(255, e * 255 + 0.5)))
    } }
    let ctx = CGContext(data: &b, width: w, height: h, bitsPerComponent: 8, bytesPerRow: w * 4, space: CGColorSpace(name: CGColorSpace.sRGB)!, bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue)!
    let dst = CGImageDestinationCreateWithURL(URL(fileURLWithPath: path) as CFURL, UTType.png.identifier as CFString, 1, nil)!
    CGImageDestinationAddImage(dst, ctx.makeImage()!, nil); CGImageDestinationFinalize(dst)
}

// Bytes already finished for a screen (the app's tone, `live`), written as they are.
func pngBytes(_ b: inout [UInt8], _ w: Int, _ h: Int, _ path: String) {
    let ctx = CGContext(data: &b, width: w, height: h, bitsPerComponent: 8, bytesPerRow: w * 4, space: CGColorSpace(name: CGColorSpace.sRGB)!, bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue)!
    let dst = CGImageDestinationCreateWithURL(URL(fileURLWithPath: path) as CFURL, UTType.png.identifier as CFString, 1, nil)!
    CGImageDestinationAddImage(dst, ctx.makeImage()!, nil); CGImageDestinationFinalize(dst)
}

guard args.count >= 3, let dev = MTLCreateSystemDefaultDevice() else { fail("usage: cgray-probe optics|render|bench <file> ...") }
do {
    switch args[1] {
    case "compile":
        // The shaders are text until the app starts, so a mistake in one is found only then. This builds
        // them and their pipelines and draws nothing: what a build is, for the half of this library that
        // a Swift build does not compile.
        _ = try RayRenderer(device: dev, tier: RayTier.named(args[2]) ?? RayTier.all[0], width: 64, height: 64)
        emit(["compiled": true, "device": dev.name])
    case "shaders":
        let names = try RayRenderer.library(dev).functionNames.sorted()
        var fx = false
        if #available(macOS 26.0, *) { fx = MTLFXTemporalDenoisedScalerDescriptor.supportsDevice(dev) }
        emit(["functions": names, "raytracing": dev.supportsRaytracing, "denoiser": fx, "device": dev.name])
    case "optics":
        let r = try RayRenderer(device: dev, tier: RayTier.named("still")!, width: 64, height: 64)
        emit(["out": r.optics(floats(args[2])).map { Double($0) }, "device": dev.name])
    case "render":
        let (w, h) = size(), tier = RayTier.named(opt("--tier") ?? "low") ?? RayTier.all[1]
        let r = try RayRenderer(device: dev, tier: tier, width: w, height: h), s = scene(args[2]), n = Int(opt("--frames") ?? "60") ?? 60
        r.load(s)
        // The moving plate (PLAN 52-13p). Only the spheres move, so that what the picture ought to be on the last
        // frame is the scene as its file has it, whichever way they came. The motion is worked out here from the
        // camera and not asked of RayFields, whose sum is the thing in question: a metre across the plate is this
        // many traced pixels, and a sphere going right was, a frame ago, to the left of where it is.
        let step = (opt("--move") ?? "").split(separator: ",").compactMap { Float($0) }, told = Float(opt("--motion") ?? "1") ?? 1
        if step.count == 2 {
            let pxPerM = Float(r.tracedHeight) / (2 * tan(s.fovY / 2) * simd_distance(s.eye, s.target))
            var m = [Float](repeating: -step[0] * pxPerM * told, count: r.tracedWidth * r.tracedHeight * 2)
            for i in stride(from: 1, to: m.count, by: 2) { m[i] = step[1] * pxPerM * told }
            r.setMotion(m)
        }
        func at(_ i: Int) -> RayScene {
            var q = s
            for k in q.spheres.indices { q.spheres[k].center += SIMD3(step[0], step[1], 0) * Float(i - (n - 1)) }
            return q
        }
        var t: MTLTexture! = nil, trace: [Double] = [], finish: [Double] = [], looked: [[Double]] = []
        for i in 0..<n {
            if step.count == 2 { r.load(at(i)) }
            t = r.draw(mean: args.contains("--mean"), reset: i == 0)
            trace.append(r.ms["trace"]!); finish.append(r.ms["finish"]!); looked.append([Double(r.jitterUsed.x), Double(r.jitterUsed.y)])
        }
        let px = r.pixels(args.contains("--traced") ? r.traced : t), pw = args.contains("--traced") ? r.tracedWidth : w, ph = args.contains("--traced") ? r.tracedHeight : h
        if let p = opt("--f32") { try px.withUnsafeBytes { Data($0) }.write(to: URL(fileURLWithPath: p)) }
        if let p = opt("--png") { png(px, pw, ph, p, exposure: Float(opt("--exposure") ?? "1") ?? 1) }
        emit(["tier": tier.name, "width": pw, "height": ph, "frames": n, "denoiser": r.denoising, "scale": Double(tier.scale), "phases": tier.phases,
              "jitter": looked, "meshMs": r.ms["mesh"]!, "traceMs": median(trace), "finishMs": median(finish), "device": dev.name,
              "cells": cellsOut(r, s.spheres.count)])
    case "live":
        // The app's own path for one body of fields (PLAN 52-13d, RayShow.swift): read as the app reads
        // them, laid out and lit as the app lays them out, drawn with their motion, and finished by the
        // GPU's tone into the BGRA bytes the projector would be handed. Reports what a check needs to
        // know those bytes are a picture of the fields: how many spheres were read, how much is lit.
        guard let d = FileManager.default.contents(atPath: args[2]), var fields = RayFields(d) else { fail("not fields: \(args[2])") }
        // The finish's dials, as a page's tail would set them (52-13q): a check asks for the plate's dimmer and knee
        // without writing a body for each.
        let sent = (dimmer: fields.dimmer, knee: fields.knee, tail: fields.finishSent)
        if let v = opt("--dimmer").flatMap(Float.init) { fields.dimmer = v }
        if let v = opt("--knee").flatMap(Float.init) { fields.knee = v }
        let (w, h) = size(), tier = RayTier.named(opt("--tier") ?? "still") ?? RayTier.all[0], n = Int(opt("--frames") ?? "8") ?? 8
        let r = try RayRenderer(device: dev, tier: tier, width: w, height: h)
        let scene = fields.scene(aspect: Float(w) / Float(h))
        r.load(scene)
        // The scene as it was handed to the tracer (52-13n): each liquid surface, upper first, and each medium. Taken
        // from the scene and not from the fields, so what is compared with the page's reading is what is drawn.
        let layers = scene.layers.map { (l) -> [String: Any] in ["side": l.side, "above": l.above, "below": l.below, "heights": l.heights.map { Double($0) }] }
        let media = scene.media.map { [Double($0.x), Double($0.y), Double($0.z)] }
        // The last fields' view (52-13l), as RayShow holds it: the camera's own move goes into the motion.
        let previous = opt("--previous").flatMap { FileManager.default.contents(atPath: $0) }.flatMap { RayFields($0) }?.view
        let row = (w * 4 + 255) / 256 * 256, buf = dev.makeBuffer(length: row * h, options: .storageModeShared)!
        var t: MTLTexture! = nil, toneMs = 0.0, moving = 0, centre: [Double] = [0, 0]
        for i in 0..<n {
            if let m = fields.motionPixels(width: r.tracedWidth, height: r.tracedHeight, previous: previous) {
                r.setMotion(m); moving = m.indices.filter { $0 % 2 == 0 && (m[$0] != 0 || m[$0 + 1] != 0) }.count
                let c = ((r.tracedHeight / 2) * r.tracedWidth + r.tracedWidth / 2) * 2
                centre = [Double(m[c]), Double(m[c + 1])]
            }
            t = r.draw(reset: i == 0)
        }
        toneMs = r.tone(t, finish: fields.finish, into: buf, bytesPerRow: row)
        let b = buf.contents().bindMemory(to: UInt8.self, capacity: row * h)
        var lit = 0, sum = 0.0, red = 0.0, blue = 0.0, rgba = [UInt8](repeating: 255, count: w * h * 4)
        // The middle of the picture (its central quarter each way, inside the dish), as RGB of 255: what the finish
        // made of the light there, for the lines that ask what a known scene is shown at.
        var mid = [0.0, 0.0, 0.0], midN = 0
        // Mean red in the picture's left, right, top and bottom halves: which way up a known scene is framed (52-13l).
        var halves = [0.0, 0.0, 0.0, 0.0]
        for y in 0..<h { for x in 0..<w {
            let o = y * row + x * 4, hi = max(b[o], b[o + 1], b[o + 2])
            halves[x < w / 2 ? 0 : 1] += Double(b[o + 2]); halves[y < h / 2 ? 2 : 3] += Double(b[o + 2])
            if x >= w * 3 / 8, x < w * 5 / 8, y >= h * 3 / 8, y < h * 5 / 8 { mid[0] += Double(b[o + 2]); mid[1] += Double(b[o + 1]); mid[2] += Double(b[o]); midN += 1 }
            if hi > 8 { lit += 1 }; sum += Double(b[o]) + Double(b[o + 1]) + Double(b[o + 2])
            red += Double(b[o + 2]); blue += Double(b[o])   // BGRA: red is the third byte, blue the first
            for (c, k) in [(0, 2), (1, 1), (2, 0)] { rgba[(y * w + x) * 4 + c] = b[o + k] }
        } }
        if let p = opt("--png") { pngBytes(&rgba, w, h, p) }
        // Every sum is worked out under a name and a type of its own before the dictionary is written. Written inside
        // it, they are all one expression to Swift, whose time to type grows with each key: the foam's two more keys
        // put it past the compiler's limit and the app did not build.
        let pixels = Double(w * h)
        let meanR: Double = red / pixels, meanB: Double = blue / pixels, mean: Double = sum / (pixels * 3), litShare: Double = Double(lit) / pixels
        let middle: [Double] = mid.map { $0 / Double(max(1, midN)) }
        let halvesR: [Double] = halves.map { $0 / Double(w * h / 2) }
        let view: [Double] = [Double(fields.view.cx), Double(fields.view.cy), Double(fields.view.span), Double(fields.view.turn)]
        let finish: [String: Any] = ["dimmer": fields.dimmer, "knee": fields.knee, "meter": fields.finish.meter,
                                     "sentDimmer": sent.dimmer, "sentKnee": sent.knee, "tail": sent.tail]
        let cells = cellsOut(r, scene.spheres.count)
        emit(["tier": tier.name, "lamp": "\(fields.lamp)", "spheres": fields.spheres.count, "planes": fields.planes.count, "borders": fields.borders.count, "heights": fields.heights?.side ?? 0, "dye": fields.dye.side,
              "motionPixels": moving, "centreMotion": centre, "traced": [r.tracedWidth, r.tracedHeight],
              "meanR": meanR, "meanB": meanB, "middle": middle,
              "halvesR": halvesR, "view": view,
              "finish": finish, "lit": litShare, "mean": mean, "denoiser": r.denoising, "toneMs": toneMs, "device": dev.name,
              "layers": layers, "media": media,
              "cells": cells])
    case "livefilm":
        // A film of the app's own path (PLAN 52-13d): every body of fields in a folder, in name order, drawn by
        // one renderer as the app's RayShow draws them (one load, the motion handed over, the history kept from
        // the first), finished by the same tone and written as numbered PNGs for ffmpeg.
        let dir = args[2], outDir = opt("--out") ?? dir
        let names = ((try? FileManager.default.contentsOfDirectory(atPath: dir)) ?? []).filter { $0.hasSuffix(".bin") }.sorted()
        guard !names.isEmpty else { fail("no .bin fields in \(dir)") }
        let (w, h) = size(), tier = RayTier.named(opt("--tier") ?? "still") ?? RayTier.all[0]
        let r = try RayRenderer(device: dev, tier: tier, width: w, height: h)
        let row = (w * 4 + 255) / 256 * 256, buf = dev.makeBuffer(length: row * h, options: .storageModeShared)!
        var trace: [Double] = [], finish: [Double] = [], tone: [Double] = [], lamp = "", last: RayView? = nil
        for (i, name) in names.enumerated() {
            guard let d = FileManager.default.contents(atPath: dir + "/" + name), var fields = RayFields(d) else { fail("not fields: \(name)") }
            if let l = opt("--lamp"), let k = ["bright", "dark", "gels"].firstIndex(of: l), let lp = RayFields.Lamp(rawValue: k) { fields.lamp = lp }
            lamp = "\(fields.lamp)"
            r.load(fields.scene(aspect: Float(w) / Float(h)))
            // As RayShow: the camera's own move between the fields goes into the motion, and a cut lets the history go.
            let cut = last.map { fields.view.cut(from: $0) } ?? false
            if let m = fields.motionPixels(width: r.tracedWidth, height: r.tracedHeight, previous: cut ? nil : last) { r.setMotion(m) }
            last = fields.view
            let t = r.draw(reset: i == 0 || cut)
            trace.append(r.ms["trace"] ?? 0); finish.append(r.ms["finish"] ?? 0)
            tone.append(r.tone(t, finish: fields.finish, into: buf, bytesPerRow: row))
            let b = buf.contents().bindMemory(to: UInt8.self, capacity: row * h)
            var rgba = [UInt8](repeating: 255, count: w * h * 4)
            for y in 0..<h { for x in 0..<w { let o = y * row + x * 4; rgba[(y * w + x) * 4] = b[o + 2]; rgba[(y * w + x) * 4 + 1] = b[o + 1]; rgba[(y * w + x) * 4 + 2] = b[o] } }
            pngBytes(&rgba, w, h, outDir + "/" + String(format: "frame-%04d.png", i))
        }
        emit(["tier": tier.name, "lamp": lamp, "frames": names.count, "denoiser": r.denoising, "traceMs": median(trace), "finishMs": median(finish), "toneMs": median(tone), "device": dev.name])
    case "bench":
        let (w, h) = size(), s = scene(args[2])
        var rows: [[String: Any]] = []
        for tier in RayTier.all {
            let r = try RayRenderer(device: dev, tier: tier, width: w, height: h)
            var mesh: [Double] = [], trace: [Double] = [], finish: [Double] = []
            for i in 0..<90 { r.load(s); r.draw(); if i >= 30 { mesh.append(r.ms["mesh"]!); trace.append(r.ms["trace"]!); finish.append(r.ms["finish"]!) } }
            rows.append(["tier": tier.name, "traced": "\(r.tracedWidth)x\(r.tracedHeight)", "denoiser": r.denoising, "meshMs": median(mesh), "traceMs": median(trace), "finishMs": median(finish), "frameMs": median(mesh) + median(trace) + median(finish)])
        }
        emit(["device": dev.name, "shown": "\(w)x\(h)", "tiers": rows])
    default: fail("unknown command \(args[1])")
    }
} catch { fail("\(error)") }
#else
print("{\"error\":\"the ray tracer is Metal's: a Mac only\"}")
#endif
