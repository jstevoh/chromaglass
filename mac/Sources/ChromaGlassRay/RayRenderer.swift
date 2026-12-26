// The plate drawn by rays (PLAN 52-13c): bubbles, drops and the liquid's surfaces as
// real shapes in Metal's hardware ray tracing, with the MetalFX denoiser finishing
// the frame. A Mac only, on Apple silicon from the M3, where the GPU walks the
// acceleration structure itself; the page, the phone and every other machine keep
// the plate shader they have, which draws the same laws by a march.
//
// What was asked (the owner, 2026-11-28): the bubbles read as drawings of bubbles
// beside a macro film of real foam. The plate shader gives a bubble a lens normal
// and a rim tint, each a good stand-in, but a stand-in cannot do what the film
// shows: the lamp's ring mirrored once in every dome, the dark band where a
// bubble's wall turns light past the critical angle, a neighbour seen bent through
// a bubble, colours parting at an edge. Those are not effects to add one by one.
// They are what happens to a ray, so this follows rays.
//
// What a frame is. A camera above the dish with a real pupil (its size is the depth
// of field) sends each pixel's rays down. A ray meets:
//
//  - a liquid surface, given as a grid of heights in metres (the solver's
//    SurfaceHeight field), drawn as a mesh the accelerator refits each frame (the
//    spike's measure on the M4: 1.9 ms for 522 thousand triangles, a rebuild 12);
//  - a sphere, exact (the quadratic's root in an intersection function, not a
//    tessellation): a bubble, whose dome above the waterline is soap film and whose
//    wall below it is liquid against air, or a drop of another liquid;
//  - the dish's glass floor, and under it the lamp.
//
// At each it reflects or bends by the shared optics (src/lib/optics.ts, here as
// Resources/optics.msl, which scripts/opticsmsl.mjs writes from the WGSL twin so
// there is no third copy): Fresnel's share, Snell's angle at Cauchy's index for
// the path's own wavelength, Airy's sum on a film, Beer and Lambert through dyed
// liquid. A path ends at a light, a disc or a ring, below the dish or above it.
// Nothing is lit by a formula: a caustic is where many paths happen to arrive.
//
// Why a denoiser. One path a pixel is a noisy picture: a pupil point, a
// wavelength and each surface's reflect-or-pass are each one draw from many. The
// MetalFX temporal denoised scaler gathers draws over frames and neighbours and
// scales the picture up, which is the only reason this fits in a frame at all. On
// the M4 it cost 18.7 ms by itself (PLAN 52-13), so the tiers below exist: the
// same physics at fewer pixels, paths and bounces, and under them a tier with no
// denoiser that averages frames, right for a still plate and a smear on a moving
// one. `cgray-probe bench` prints what each costs on the Mac it runs on.
#if canImport(Metal) && canImport(MetalFX)
import Foundation
import Metal
import MetalFX
import simd

public struct RayTier: Sendable {
    public var name: String
    /// The traced picture's side as a share of the shown one; the denoiser scales the rest.
    public var scale: Float
    /// Camera samples a pixel a frame, and the spectrum's strata each is traced in (16 bands cut into this many).
    public var samples: Int, strata: Int, bounces: Int
    /// The side of each surface's mesh.
    public var grid: Int
    public var denoise: Bool
    public init(_ name: String, scale: Float, samples: Int, strata: Int, bounces: Int, grid: Int, denoise: Bool) {
        self.name = name; self.scale = scale; self.samples = samples; self.strata = strata; self.bounces = bounces; self.grid = grid; self.denoise = denoise
    }
    /// Reference is the judge, not a way to play: many frames of it averaged are what the others are held to.
    public static let all: [RayTier] = [
        RayTier("still", scale: 0.5, samples: 1, strata: 4, bounces: 8, grid: 256, denoise: false),
        RayTier("low", scale: 0.5, samples: 1, strata: 4, bounces: 8, grid: 256, denoise: true),
        RayTier("high", scale: 0.5, samples: 2, strata: 8, bounces: 12, grid: 512, denoise: true),
        RayTier("max", scale: 0.667, samples: 4, strata: 8, bounces: 16, grid: 512, denoise: true),
        RayTier("reference", scale: 1, samples: 4, strata: 16, bounces: 24, grid: 512, denoise: false),
    ]
    public static func named(_ n: String) -> RayTier? { all.first { $0.name == n } }

    /// How many places inside a traced pixel the frames walk through before the walk repeats (PLAN 52-13i). The
    /// denoiser builds the shown picture's pixels out of traced ones that each frame laid somewhere else, so the
    /// smaller the traced picture the more places it needs: Apple's figure is eight for each shown pixel a traced
    /// one covers, 8 over the scale squared. It was eight for every tier. At half scale that is two places a shown
    /// pixel where eight are wanted, and what no frame ever lands on the scaler has to make up.
    public var phases: Int { max(8, Int((8 / (scale * scale)).rounded())) }
    /// Where in its traced pixel frame `n` looks, from the pixel's middle, in traced pixels: Halton's 2 and 3.
    public func jitter(_ n: Int) -> SIMD2<Float> {
        func halton(_ i: Int, _ b: Int) -> Float { var f: Float = 1, r: Float = 0, k = i; while k > 0 { f /= Float(b); r += f * Float(k % b); k /= b }; return r }
        let i = n % phases + 1
        return SIMD2(halton(i, 2) - 0.5, halton(i, 3) - 0.5)
    }
}

/// OpticsLight, field for field (the generated optics.msl declares it; `kind` 0 a disc, 1 a ring).
public struct RayLight {
    public var pos: SIMD3<Float>, kind: Float, axis: SIMD3<Float>, rIn: Float, radiance: SIMD3<Float>, rOut: Float
    public init(pos: SIMD3<Float>, kind: Float, axis: SIMD3<Float>, rIn: Float, radiance: SIMD3<Float>, rOut: Float) {
        self.pos = pos; self.kind = kind; self.axis = axis; self.rIn = rIn; self.radiance = radiance; self.rOut = rOut
    }
}

public struct RaySphere {
    /// Centre and radius in metres; the film's thickness in nm at the crown and at the waterline, and its index;
    /// `inside` the medium within, 0 for a bubble.
    public var center: SIMD3<Float>, radius: Float, filmTop: Float, filmWaterline: Float, filmIor: Float, inside: Int
    public init(center: SIMD3<Float>, radius: Float, filmTop: Float = 150, filmWaterline: Float = 700, filmIor: Float = 1.33, inside: Int = 0) {
        self.center = center; self.radius = radius; self.filmTop = filmTop; self.filmWaterline = filmWaterline; self.filmIor = filmIor; self.inside = inside
    }
}

/// A flat wall of one bubble, where it presses on a neighbour (52-13g-2): the bubble is the part of its sphere
/// with `dot(normal, p − centre) ≤ off`. The neighbour carries the same wall from its own side.
/// `toward` is that neighbour, −1 where nobody says: a corner needs its bubble's walls by whom they face.
public struct RayPlane {
    public var sphere: Int, normal: SIMD3<Float>, off: Float, film: Float, toward: Int
    public init(sphere: Int, normal: SIMD3<Float>, off: Float, film: Float, toward: Int = -1) {
        self.sphere = sphere; self.normal = normal; self.off = off; self.film = film; self.toward = toward
    }
}

/// The liquid where three bubbles' walls meet (a Plateau border, 52-13o): the three bubbles, a point of the line
/// its middle runs along, that line's direction, and the radius of the three faces that hold it in, each of
/// which hollows toward one bubble and meets that bubble's two walls without a kink.
public struct RayBorder {
    public var cells: (Int, Int, Int), at: SIMD3<Float>, axis: SIMD3<Float>, r: Float
    public init(cells: (Int, Int, Int), at: SIMD3<Float>, axis: SIMD3<Float>, r: Float) {
        self.cells = cells; self.at = at; self.axis = axis; self.r = r
    }
}

public struct RayScene {
    /// The dish's extent in metres, centred on the origin, its floor at z = 0.
    public var plate = SIMD2<Float>(0.2, 0.2)
    /// Media by index: Cauchy's a and b, and the share of the dye it carries. 0 is always air.
    public var media: [SIMD3<Float>] = [SIMD3(1, 0, 0), SIMD3(1.324, 3046, 1)]
    /// Up to two surfaces, the upper first: heights in metres on a square grid, and the media above and below.
    public var layers: [(heights: [Float], side: Int, above: Int, below: Int)] = []
    /// The dye as absorbance a metre, RGBA on a square grid (alpha unused); nil is clear liquid.
    public var dye: (sigma: [Float], side: Int)? = nil
    public var spheres: [RaySphere] = []
    public var planes: [RayPlane] = []
    public var borders: [RayBorder] = []
    public var lights: [RayLight] = []
    public var eye = SIMD3<Float>(0, 0, 0.5), target = SIMD3<Float>(0, 0, 0), up = SIMD3<Float>(0, 1, 0)
    /// The picture's vertical angle in radians, the pupil's radius and the focus distance in metres.
    public var fovY: Float = 0.2, aperture: Float = 0, focus: Float = 0.5
    /// How soft a light's edge is, as a slope (optLightAlong's blur).
    public var lightBlur: Float = 0.002
    public init() {}
}

struct GPUScene {
    var eye = SIMD4<Float>(), right = SIMD4<Float>(), up = SIMD4<Float>(), fwd = SIMD4<Float>()
    var media = (SIMD4<Float>(), SIMD4<Float>(), SIMD4<Float>(), SIMD4<Float>())
    var dims = SIMD4<UInt32>(), counts = SIMD4<UInt32>(), layerMedia = SIMD4<UInt32>()
    var misc = SIMD4<Float>()
    var viewProj = matrix_identity_float4x4
    var lights = (RayLight.dark, RayLight.dark, RayLight.dark, RayLight.dark)
}
extension RayLight { static let dark = RayLight(pos: .zero, kind: 0, axis: SIMD3(0, 0, 1), rIn: 0, radiance: .zero, rOut: 0) }

public enum RayError: Error { case unsupported(String), shader(String) }

public final class RayRenderer {
    public static let maxSpheres = 16384
    /// Room for eight walls a sphere on average; a bubble in a flat foam has six neighbours.
    public static let maxPlanes = maxSpheres * 8
    /// And for eight corners: a border is a corner of each of three bubbles, and that same bubble has six.
    public static let maxCorners = maxSpheres * 8
    /// How far apart two walls must turn to have a corner, as the sine: about half a degree. Foam's own turn 60°
    /// from one normal to the next; a body whose walls lie along one another gives the shader no axis to draw round.
    public static let leastTurn: Float = 0.01
    public let device: MTLDevice, tier: RayTier
    public let width: Int, height: Int, tracedWidth: Int, tracedHeight: Int
    /// GPU milliseconds of the last frame's parts: "mesh" (heights to mesh and the refit), "trace", "finish" (the denoiser or the average).
    public private(set) var ms: [String: Double] = [:]
    public private(set) var frame = 0
    public var denoising: Bool { denoiser != nil }

    let queue: MTLCommandQueue
    let meshPSO: MTLComputePipelineState, tracePSO: MTLComputePipelineState, avgPSO: MTLComputePipelineState, casesPSO: MTLComputePipelineState
    let tonePSO: MTLComputePipelineState
    /// The motion as the CPU writes it, in whole floats, copied into the denoiser's half-float guide (`setMotion`).
    var motionIn: MTLTexture?
    let table: MTLIntersectionFunctionTable
    let pos: [MTLBuffer], nrm: MTLBuffer, idx: MTLBuffer, sph: MTLBuffer, boxes: MTLBuffer, cel: MTLBuffer
    // Metal keeps triangles and boxes in separate structures (one holding both is an exception in the driver,
    // found the first time this ran), so the meshes are one, the spheres another, and an instance structure
    // of the two is what a ray is sent into. The two are refitted each frame; the pair is rebuilt, which for
    // two instances is nothing.
    var meshAS: MTLAccelerationStructure?, ballAS: MTLAccelerationStructure?, accel: MTLAccelerationStructure?
    let meshDesc: MTLPrimitiveAccelerationStructureDescriptor, ballDesc: MTLPrimitiveAccelerationStructureDescriptor
    let pairDesc: MTLInstanceAccelerationStructureDescriptor, instances: MTLBuffer, scratch: MTLBuffer
    var heights: [MTLTexture?] = [nil, nil], dye: MTLTexture
    let color: MTLTexture, depth: MTLTexture, normal: MTLTexture, albedo: MTLTexture, motion: MTLTexture, rough: MTLTexture, spec: MTLTexture
    var out: [MTLTexture]
    /// The MetalFX temporal denoised scaler, held untyped because it is macOS 26's and this package builds from 14.
    var denoiser: AnyObject?
    var gpu = GPUScene(), view = matrix_identity_float4x4, proj = matrix_identity_float4x4

    /// The tracer's shaders, compiled. They are text until an app starts, so this is the one place a mistake in
    /// them shows; it needs no ray tracing hardware, which is what lets a hosted Mac ask (`cgray-probe shaders`).
    public static func library(_ device: MTLDevice) throws -> MTLLibrary {
        func text(_ n: String) throws -> String {
            // A packed app keeps this library's resources in Contents/Resources (Bridge.resources says why).
            let inside = Bundle.main.resourceURL?.appendingPathComponent("ChromaGlassMac_ChromaGlassRay.bundle")
            let bundle = inside.flatMap { FileManager.default.fileExists(atPath: $0.path) ? Bundle(url: $0) : nil } ?? Bundle.module
            guard let u = bundle.url(forResource: n, withExtension: "msl") else { throw RayError.shader("\(n).msl is not in the bundle") }
            return try String(contentsOf: u, encoding: .utf8)
        }
        let src = "#include <metal_stdlib>\n#include <metal_raytracing>\nusing namespace metal;\nusing namespace raytracing;\n" + (try text("optics")) + (try text("trace"))
        do { return try device.makeLibrary(source: src, options: nil) } catch { throw RayError.shader("\(error)") }
    }

    public init(device: MTLDevice, tier: RayTier, width: Int, height: Int) throws {
        guard device.supportsRaytracing else { throw RayError.unsupported("this GPU has no ray tracing") }
        self.device = device; self.tier = tier; self.width = width; self.height = height
        tracedWidth = max(16, Int(Float(width) * tier.scale)); tracedHeight = max(16, Int(Float(height) * tier.scale))
        queue = device.makeCommandQueue()!
        let lib = try RayRenderer.library(device)
        meshPSO = try device.makeComputePipelineState(function: lib.makeFunction(name: "rayMesh")!)
        avgPSO = try device.makeComputePipelineState(function: lib.makeFunction(name: "rayAverage")!)
        casesPSO = try device.makeComputePipelineState(function: lib.makeFunction(name: "rayOpticsCases")!)
        tonePSO = try device.makeComputePipelineState(function: lib.makeFunction(name: "rayTone")!)
        let hitFn = lib.makeFunction(name: "raySphereHit")!
        let pd = MTLComputePipelineDescriptor(); pd.computeFunction = lib.makeFunction(name: "rayTrace")
        let linked = MTLLinkedFunctions(); linked.functions = [hitFn]; pd.linkedFunctions = linked
        tracePSO = try device.makeComputePipelineState(descriptor: pd, options: [], reflection: nil)

        let G = tier.grid, cells = (G - 1) * (G - 1)
        pos = (0..<2).map { _ in device.makeBuffer(length: G * G * 12, options: .storageModePrivate)! }
        nrm = device.makeBuffer(length: 2 * G * G * 12, options: .storageModePrivate)!
        var ix = [UInt32](); ix.reserveCapacity(cells * 6)
        for y in 0..<(G - 1) { for x in 0..<(G - 1) { let a = UInt32(y * G + x), b = a + 1, c = a + UInt32(G), d = c + 1; ix += [a, b, d, a, d, c] } }
        idx = device.makeBuffer(bytes: ix, length: ix.count * 4)!
        sph = device.makeBuffer(length: Self.maxSpheres * 32)!
        boxes = device.makeBuffer(length: Self.maxSpheres * 24)!
        cel = device.makeBuffer(length: Self.maxSpheres * 16 + (Self.maxPlanes + Self.maxCorners) * 32)!

        let td = MTLIntersectionFunctionTableDescriptor(); td.functionCount = 3
        table = tracePSO.makeIntersectionFunctionTable(descriptor: td)!
        table.setOpaqueTriangleIntersectionFunction(signature: [.triangleData, .instancing], range: NSRange(location: 0, length: 2))
        table.setFunction(tracePSO.functionHandle(function: hitFn), index: 2)
        table.setBuffer(sph, offset: 0, index: 0)
        table.setBuffer(cel, offset: 0, index: 1)

        var geo: [MTLAccelerationStructureGeometryDescriptor] = []
        meshDesc = MTLPrimitiveAccelerationStructureDescriptor(); ballDesc = MTLPrimitiveAccelerationStructureDescriptor()
        for l in 0..<2 {
            let t = MTLAccelerationStructureTriangleGeometryDescriptor()
            t.vertexBuffer = pos[l]; t.vertexStride = 12; t.vertexFormat = .float3
            t.indexBuffer = idx; t.indexType = .uint32; t.triangleCount = cells * 2; t.opaque = true; t.intersectionFunctionTableOffset = l
            geo.append(t)
        }
        let bb = MTLAccelerationStructureBoundingBoxGeometryDescriptor()
        bb.boundingBoxBuffer = boxes; bb.boundingBoxStride = 24; bb.boundingBoxCount = Self.maxSpheres; bb.opaque = true; bb.intersectionFunctionTableOffset = 2
        meshDesc.geometryDescriptors = geo; meshDesc.usage = .refit
        ballDesc.geometryDescriptors = [bb]; ballDesc.usage = .refit
        instances = device.makeBuffer(length: 2 * MemoryLayout<MTLAccelerationStructureInstanceDescriptor>.stride)!
        let inst = instances.contents().bindMemory(to: MTLAccelerationStructureInstanceDescriptor.self, capacity: 2)
        for i in 0..<2 {
            var d = MTLAccelerationStructureInstanceDescriptor()
            d.transformationMatrix = MTLPackedFloat4x3(columns: (MTLPackedFloat3Make(1, 0, 0), MTLPackedFloat3Make(0, 1, 0), MTLPackedFloat3Make(0, 0, 1), MTLPackedFloat3Make(0, 0, 0)))
            d.mask = 0xFF; d.options = .opaque; d.intersectionFunctionTableOffset = 0; d.accelerationStructureIndex = UInt32(i)
            inst[i] = d
        }
        pairDesc = MTLInstanceAccelerationStructureDescriptor()
        pairDesc.instanceCount = 2; pairDesc.instanceDescriptorBuffer = instances
        let sizes = [meshDesc, ballDesc].map { device.accelerationStructureSizes(descriptor: $0) }
        scratch = device.makeBuffer(length: max(4096, sizes.map { max($0.buildScratchBufferSize, $0.refitScratchBufferSize) }.max()!), options: .storageModePrivate)!

        func tex(_ f: MTLPixelFormat, _ w: Int, _ h: Int) -> MTLTexture {
            let d = MTLTextureDescriptor.texture2DDescriptor(pixelFormat: f, width: w, height: h, mipmapped: false)
            d.usage = [.shaderRead, .shaderWrite, .renderTarget]; d.storageMode = .private
            return device.makeTexture(descriptor: d)!
        }
        let (tw, th) = (tracedWidth, tracedHeight)
        color = tex(.rgba16Float, tw, th); depth = tex(.r32Float, tw, th); normal = tex(.rgba16Float, tw, th); albedo = tex(.rgba16Float, tw, th)
        motion = tex(.rg16Float, tw, th); rough = tex(.r16Float, tw, th); spec = tex(.rgba16Float, tw, th)
        dye = tex(.rgba16Float, 1, 1)
        if tier.denoise, #available(macOS 26.0, *), MTLFXTemporalDenoisedScalerDescriptor.supportsDevice(device) {
            let d = MTLFXTemporalDenoisedScalerDescriptor()
            d.colorTextureFormat = .rgba16Float; d.depthTextureFormat = .r32Float; d.motionTextureFormat = .rg16Float
            d.diffuseAlbedoTextureFormat = .rgba16Float; d.specularAlbedoTextureFormat = .rgba16Float
            d.normalTextureFormat = .rgba16Float; d.roughnessTextureFormat = .r16Float; d.outputTextureFormat = .rgba16Float
            d.inputWidth = tw; d.inputHeight = th; d.outputWidth = width; d.outputHeight = height
            denoiser = d.makeTemporalDenoisedScaler(device: device)
        }
        // The denoiser writes half floats. The average is kept in whole floats: a running mean in half floats
        // sticks (after a hundred frames a small step up rounds to nothing and a big step down does not), and
        // the reference read 0.923 where 0.934 was right until this was found.
        let fmt: MTLPixelFormat = denoiser != nil ? .rgba16Float : .rgba32Float
        out = [tex(fmt, width, height), tex(fmt, width, height)]
        // The guides the denoiser asks for that this scene has one answer to: nothing here is rough. Motion is
        // zero until the live step hands the solver's velocity in (PLAN 52-13d). The share a surface mirrors is
        // drawn with the other guides (52-13i); it was filled with 1 here, which told the denoiser that all of
        // every pixel is a mirror's light where water mirrors two hundredths of it.
        fill(motion, 0); fill(rough, 0.02)
    }

    private func fill(_ t: MTLTexture, _ v: Double) {
        let rp = MTLRenderPassDescriptor(); rp.colorAttachments[0].texture = t; rp.colorAttachments[0].loadAction = .clear
        rp.colorAttachments[0].clearColor = MTLClearColor(red: v, green: v, blue: v, alpha: 1); rp.colorAttachments[0].storeAction = .store
        let cb = queue.makeCommandBuffer()!; cb.makeRenderCommandEncoder(descriptor: rp)!.endEncoding(); cb.commit()
    }
    private func upload(_ data: [Float], side: Int, format: MTLPixelFormat, channels: Int) -> MTLTexture {
        let d = MTLTextureDescriptor.texture2DDescriptor(pixelFormat: format, width: side, height: side, mipmapped: false)
        d.usage = [.shaderRead]
        let t = device.makeTexture(descriptor: d)!
        data.withUnsafeBytes { t.replace(region: MTLRegionMake2D(0, 0, side, side), mipmapLevel: 0, withBytes: $0.baseAddress!, bytesPerRow: side * channels * 4) }
        return t
    }
    /// The walls as the shader reads them: (first, count) for every sphere, then each sphere's walls together,
    /// two float4s a wall. The page sends them pair by pair, so they are sorted by sphere here. Walls past the
    /// room there is are left off, and those bubbles are drawn whole on that side. The corners go after them.
    private func loadWalls(_ planes: [RayPlane], borders: [RayBorder], spheres n: Int) {
        let out = cel.contents().bindMemory(to: Float.self, capacity: Self.maxSpheres * 4 + (Self.maxPlanes + Self.maxCorners) * 8)
        var count = [Int](repeating: 0, count: n), room = Self.maxPlanes
        for w in planes where w.sphere >= 0 && w.sphere < n && room > 0 { count[w.sphere] += 1; room -= 1 }
        var next = [Int](repeating: 0, count: n), at = Self.maxSpheres
        for i in 0..<Self.maxSpheres {
            let c = i < n ? count[i] : 0
            out[i * 4] = Float(at); out[i * 4 + 1] = Float(c); out[i * 4 + 2] = 0; out[i * 4 + 3] = 0
            if i < n { next[i] = at }
            at += 2 * c
        }
        room = Self.maxPlanes
        var rows: [Int: Int] = [:]
        for w in planes where w.sphere >= 0 && w.sphere < n && room > 0 {
            let k = next[w.sphere] * 4
            out[k] = w.normal.x; out[k + 1] = w.normal.y; out[k + 2] = w.normal.z; out[k + 3] = w.off
            out[k + 4] = w.film; out[k + 5] = 0; out[k + 6] = 0; out[k + 7] = 0
            if !borders.isEmpty, w.toward >= 0, w.toward < n { rows[w.sphere * n + w.toward] = next[w.sphere] }
            next[w.sphere] += 2; room -= 1
        }
        if !borders.isEmpty { loadCorners(borders, rows: rows, spheres: n, at: at, into: out) }
    }

    /// The corners as the shader reads them (52-13o): a border is a corner of each of its three bubbles, so it is
    /// written three times, once from each, and a bubble finds its own by the (first, count) in the second half of
    /// its range. Two float4s a corner: a point of the axis from that bubble's centre and how far the liquid
    /// reaches along a wall from there (the faces' radius over √3, since the walls meet at 120°), then the rows of
    /// the two walls it lies between. The shader works in the bubble's own frame because a dish is a tenth of a
    /// metre across and a border a tenth of a millimetre, and the difference of two dish-sized numbers would lose
    /// it. A corner whose wall was left off has nothing to lie between and is left off with it.
    private func loadCorners(_ borders: [RayBorder], rows: [Int: Int], spheres n: Int, at start: Int, into out: UnsafeMutablePointer<Float>) {
        // `sph` holds this frame's centres by now: `load` writes the spheres before it comes here.
        let sp = sph.contents().bindMemory(to: Float.self, capacity: Self.maxSpheres * 8)
        typealias Corner = (sphere: Int, point: SIMD3<Float>, reach: Float, a: Int, b: Int)
        var corners: [Corner] = [], count = [Int](repeating: 0, count: n)
        for b in borders {
            let (i, j, k) = b.cells
            for (me, one, two) in [(i, j, k), (j, i, k), (k, i, j)] {
                guard corners.count < Self.maxCorners, me >= 0, me < n, let p = rows[me * n + one], let q = rows[me * n + two] else { continue }
                // Walls that lie along one another have no line where they meet, and the shader would divide by its length.
                let na = SIMD3<Float>(out[p * 4], out[p * 4 + 1], out[p * 4 + 2]), nb = SIMD3<Float>(out[q * 4], out[q * 4 + 1], out[q * 4 + 2])
                guard simd_length(simd_cross(na, nb)) > Self.leastTurn else { continue }
                let centre = SIMD3<Float>(sp[me * 8], sp[me * 8 + 1], sp[me * 8 + 2])
                corners.append((me, b.at - centre, b.r / Float(3).squareRoot(), p, q)); count[me] += 1
            }
        }
        var next = [Int](repeating: 0, count: n), at = start
        for i in 0..<n {
            next[i] = at
            out[i * 4 + 2] = Float(at); out[i * 4 + 3] = Float(count[i])
            at += 2 * count[i]
        }
        for c in corners {
            let k = next[c.sphere] * 4
            out[k] = c.point.x; out[k + 1] = c.point.y; out[k + 2] = c.point.z; out[k + 3] = c.reach
            out[k + 4] = Float(c.a); out[k + 5] = Float(c.b); out[k + 6] = 0; out[k + 7] = 0
            next[c.sphere] += 2
        }
    }

    /// What `loadWalls` and `loadCorners` wrote for the first `n` spheres, four floats a row, for the check that
    /// holds it against the rows scripts/raycpu.mjs works out by itself (raytraceCells.mjs). The buffer keeps
    /// its walls after room for every sphere there could be, and that script right after the ones there are, so
    /// row numbers are given as they would be there: the same rows, whatever `maxSpheres` is.
    public func cellRows(spheres n: Int) -> [[Float]] {
        guard n > 0, n <= Self.maxSpheres else { return [] }
        let c = cel.contents().bindMemory(to: Float.self, capacity: Self.maxSpheres * 4), shift = Float(Self.maxSpheres - n)
        func row(_ i: Int) -> [Float] { (0..<4).map { c[i * 4 + $0] } }
        var out = (0..<n).map { row($0) }
        let walls = out.reduce(0) { $0 + Int($1[1]) }, corners = out.reduce(0) { $0 + Int($1[3]) }
        for i in 0..<n { out[i][0] -= shift; if corners > 0 { out[i][2] -= shift } }
        for i in 0..<(2 * walls) { out.append(row(Self.maxSpheres + i)) }
        for i in 0..<(2 * corners) {
            var r = row(Self.maxSpheres + 2 * walls + i)
            if i % 2 == 1 { r[0] -= shift; r[1] -= shift }
            out.append(r)
        }
        return out
    }

    private func gpuMs(_ cb: MTLCommandBuffer) -> Double { cb.waitUntilCompleted(); return (cb.gpuEndTime - cb.gpuStartTime) * 1000 }

    /// The scene as this frame has it: surfaces, spheres, lights and camera. Call before each `draw`.
    public func load(_ s: RayScene) {
        let G = tier.grid
        for l in 0..<2 {
            if l < s.layers.count { heights[l] = upload(s.layers[l].heights, side: s.layers[l].side, format: .r32Float, channels: 1) }
            else { heights[l] = upload([-1], side: 1, format: .r32Float, channels: 1) }   // under the floor, where no ray goes
        }
        if let d = s.dye { dye = upload(d.sigma, side: d.side, format: .rgba32Float, channels: 4) } else { dye = upload([0, 0, 0, 0], side: 1, format: .rgba32Float, channels: 4) }
        let n = min(s.spheres.count, Self.maxSpheres)
        let sp = sph.contents().bindMemory(to: Float.self, capacity: Self.maxSpheres * 8), bx = boxes.contents().bindMemory(to: Float.self, capacity: Self.maxSpheres * 6)
        for i in 0..<Self.maxSpheres {
            if i < n {
                let b = s.spheres[i]
                sp[i * 8] = b.center.x; sp[i * 8 + 1] = b.center.y; sp[i * 8 + 2] = b.center.z; sp[i * 8 + 3] = b.radius
                sp[i * 8 + 4] = b.filmTop; sp[i * 8 + 5] = b.filmWaterline; sp[i * 8 + 6] = b.filmIor; sp[i * 8 + 7] = Float(b.inside)
                for a in 0..<3 { bx[i * 6 + a] = b.center[a] - b.radius; bx[i * 6 + 3 + a] = b.center[a] + b.radius }
            } else {
                // An unused sphere is a point ten metres under the dish with no radius, which no ray reaches and the
                // intersection function refuses, so the count can stay fixed and the structure be refitted.
                sp[i * 8 + 3] = 0; for a in 0..<3 { bx[i * 6 + a] = a == 2 ? -10 : 0; bx[i * 6 + 3 + a] = a == 2 ? -10 : 0 }
            }
        }
        loadWalls(s.planes, borders: s.borders, spheres: n)
        let f = simd_normalize(s.target - s.eye), r = simd_normalize(simd_cross(f, s.up)), u = simd_cross(r, f)
        let th = tan(s.fovY / 2), aspect = Float(width) / Float(height)
        gpu.eye = SIMD4(s.eye, s.aperture); gpu.right = SIMD4(r * th * aspect, s.focus); gpu.up = SIMD4(u * th, s.plate.x); gpu.fwd = SIMD4(f, s.plate.y)
        var m = [SIMD4<Float>](repeating: SIMD4(1, 0, 0, 0), count: 4)
        for (i, x) in s.media.prefix(4).enumerated() { m[i] = SIMD4(x, 0) }
        gpu.media = (m[0], m[1], m[2], m[3])
        gpu.counts = SIMD4(UInt32(tier.bounces), UInt32(s.layers.count), UInt32(G), UInt32(min(s.lights.count, 4)))
        func lm(_ l: Int) -> UInt32 { l < s.layers.count ? UInt32(s.layers[l].above) | UInt32(s.layers[l].below) << 8 : 0 }
        gpu.layerMedia = SIMD4(lm(0), lm(1), UInt32(tier.strata), UInt32(n))
        var L = [RayLight](repeating: gpu.lights.0, count: 4)
        for (i, x) in s.lights.prefix(4).enumerated() { L[i] = x }
        gpu.lights = (L[0], L[1], L[2], L[3]); gpu.misc.z = s.lightBlur
        view = simd_float4x4(rows: [SIMD4(r, -simd_dot(r, s.eye)), SIMD4(u, -simd_dot(u, s.eye)), SIMD4(-f, simd_dot(f, s.eye)), SIMD4(0, 0, 0, 1)])
        let near: Float = 0.001, far: Float = 10
        proj = simd_float4x4(rows: [SIMD4(1 / (th * aspect), 0, 0, 0), SIMD4(0, 1 / th, 0, 0), SIMD4(0, 0, far / (near - far), far * near / (near - far)), SIMD4(0, 0, -1, 0)])
        gpu.viewProj = proj * view

        let cb = queue.makeCommandBuffer()!
        let e = cb.makeComputeCommandEncoder()!
        e.setComputePipelineState(meshPSO)
        for l in 0..<2 {
            var layer = UInt32(l)
            e.setTexture(heights[l], index: 0); e.setBuffer(pos[l], offset: 0, index: 0); e.setBuffer(nrm, offset: 0, index: 1)
            e.setBytes(&gpu, length: MemoryLayout<GPUScene>.stride, index: 2); e.setBytes(&layer, length: 4, index: 3)
            e.dispatchThreads(MTLSize(width: G, height: G, depth: 1), threadsPerThreadgroup: MTLSize(width: 16, height: 16, depth: 1))
        }
        e.endEncoding()
        let a = cb.makeAccelerationStructureCommandEncoder()!
        if let m = meshAS, let b = ballAS {
            a.refit(sourceAccelerationStructure: m, descriptor: meshDesc, destinationAccelerationStructure: nil, scratchBuffer: scratch, scratchBufferOffset: 0)
            a.refit(sourceAccelerationStructure: b, descriptor: ballDesc, destinationAccelerationStructure: nil, scratchBuffer: scratch, scratchBufferOffset: 0)
        } else {
            meshAS = device.makeAccelerationStructure(size: device.accelerationStructureSizes(descriptor: meshDesc).accelerationStructureSize)!
            ballAS = device.makeAccelerationStructure(size: device.accelerationStructureSizes(descriptor: ballDesc).accelerationStructureSize)!
            a.build(accelerationStructure: meshAS!, descriptor: meshDesc, scratchBuffer: scratch, scratchBufferOffset: 0)
            a.build(accelerationStructure: ballAS!, descriptor: ballDesc, scratchBuffer: scratch, scratchBufferOffset: 0)
            pairDesc.instancedAccelerationStructures = [meshAS!, ballAS!]
            accel = device.makeAccelerationStructure(size: device.accelerationStructureSizes(descriptor: pairDesc).accelerationStructureSize)!
        }
        a.build(accelerationStructure: accel!, descriptor: pairDesc, scratchBuffer: scratch, scratchBufferOffset: 0)
        a.endEncoding(); cb.commit()
        ms["mesh"] = gpuMs(cb)
    }

    /// Where in its traced pixels the last frame looked, as the kernel was told: the walk itself, for a check to
    /// read, since `tier.jitter` says only what the walk was meant to be.
    public private(set) var jitterUsed = SIMD2<Float>(0, 0)

    /// One frame. `mean` true keeps a running mean of every frame since `reset` (the reference); false is the tier's own finish.
    @discardableResult public func draw(mean: Bool = false, reset: Bool = false) -> MTLTexture {
        if reset { frame = 0 }
        let (jx, jy) = (tier.jitter(frame).x, tier.jitter(frame).y)
        gpu.dims = SIMD4(UInt32(tracedWidth), UInt32(tracedHeight), UInt32(frame), UInt32(tier.samples))
        // With the denoiser on, every sample of a pixel looks through the one place the denoiser is told of, and the
        // guides are drawn; an average has no use for either, and takes the rest of its samples all over the pixel.
        gpu.misc.x = jx; gpu.misc.y = jy; gpu.misc.w = denoising && !mean ? 1 : 0
        jitterUsed = SIMD2(gpu.misc.x, gpu.misc.y)
        let cb = queue.makeCommandBuffer()!, e = cb.makeComputeCommandEncoder()!
        e.setComputePipelineState(tracePSO)
        e.setAccelerationStructure(accel, bufferIndex: 0); e.setIntersectionFunctionTable(table, bufferIndex: 1)
        e.setBytes(&gpu, length: MemoryLayout<GPUScene>.stride, index: 2)
        e.setBuffer(nrm, offset: 0, index: 3); e.setBuffer(idx, offset: 0, index: 4); e.setBuffer(sph, offset: 0, index: 5); e.setBuffer(cel, offset: 0, index: 6)
        e.setTexture(heights[0], index: 0); e.setTexture(heights[1], index: 1); e.setTexture(dye, index: 2)
        e.setTexture(color, index: 3); e.setTexture(depth, index: 4); e.setTexture(normal, index: 5); e.setTexture(albedo, index: 6); e.setTexture(spec, index: 7)
        e.useResource(meshAS!, usage: .read); e.useResource(ballAS!, usage: .read)
        e.dispatchThreads(MTLSize(width: tracedWidth, height: tracedHeight, depth: 1), threadsPerThreadgroup: MTLSize(width: 8, height: 8, depth: 1))
        e.endEncoding(); cb.commit()
        ms["trace"] = gpuMs(cb)

        let fb = queue.makeCommandBuffer()!
        let to = out[frame % 2], was = out[(frame + 1) % 2]
        if #available(macOS 26.0, *), let d = denoiser as? MTLFXTemporalDenoisedScaler, !mean {
            d.colorTexture = color; d.depthTexture = depth; d.motionTexture = motion; d.normalTexture = normal
            d.diffuseAlbedoTexture = albedo; d.specularAlbedoTexture = spec; d.roughnessTexture = rough; d.outputTexture = to
            d.jitterOffsetX = -jx; d.jitterOffsetY = -jy; d.motionVectorScaleX = 1; d.motionVectorScaleY = 1
            d.worldToViewMatrix = view; d.viewToClipMatrix = proj; d.isDepthReversed = false; d.shouldResetHistory = frame == 0
            d.encode(commandBuffer: fb)
        } else {
            var keep: Float = frame == 0 ? 0 : (mean ? Float(frame) / Float(frame + 1) : 0.9)
            let a = fb.makeComputeCommandEncoder()!
            a.setComputePipelineState(avgPSO); a.setTexture(color, index: 0); a.setTexture(was, index: 1); a.setTexture(to, index: 2); a.setBytes(&keep, length: 4, index: 0)
            a.dispatchThreads(MTLSize(width: width, height: height, depth: 1), threadsPerThreadgroup: MTLSize(width: 8, height: 8, depth: 1))
            a.endEncoding()
        }
        fb.commit()
        ms["finish"] = gpuMs(fb)
        frame += 1
        return to
    }

    /// The denoiser's motion for the next frame (PLAN 52-13d): two floats a traced pixel, row by row from the
    /// top, where what the pixel shows was a frame ago, in traced pixels, previous minus now. Until this is
    /// called the motion is zero, right for a still plate (the probe's scenes) and a smear on a moving one.
    public func setMotion(_ px: [Float]) {
        guard px.count >= tracedWidth * tracedHeight * 2 else { return }
        if motionIn == nil {
            let d = MTLTextureDescriptor.texture2DDescriptor(pixelFormat: .rg32Float, width: tracedWidth, height: tracedHeight, mipmapped: false)
            d.usage = [.shaderRead]; d.storageMode = .shared
            motionIn = device.makeTexture(descriptor: d)
        }
        guard let m = motionIn else { return }
        px.withUnsafeBytes { m.replace(region: MTLRegionMake2D(0, 0, tracedWidth, tracedHeight), mipmapLevel: 0, withBytes: $0.baseAddress!, bytesPerRow: tracedWidth * 8) }
        // rayAverage at no history is a copy, format to format: the same pixel grid, so the sample is the pixel.
        var keep: Float = 0
        let cb = queue.makeCommandBuffer()!, a = cb.makeComputeCommandEncoder()!
        a.setComputePipelineState(avgPSO); a.setTexture(m, index: 0); a.setTexture(m, index: 1); a.setTexture(motion, index: 2); a.setBytes(&keep, length: 4, index: 0)
        a.dispatchThreads(MTLSize(width: tracedWidth, height: tracedHeight, depth: 1), threadsPerThreadgroup: MTLSize(width: 8, height: 8, depth: 1))
        a.endEncoding(); cb.commit()
    }

    /// A finished frame as 8-bit BGRA rows for a screen, into `buffer` (shared, `bytesPerRow` a row, the
    /// texture's size), by the plate's own finish (PLAN 52-13q, rayTone in trace.msl): the exposure, metered
    /// on the lamp through clear liquid where `finish` asks, the plate's tone curve with the Light dial's
    /// knee, the plate's encode and its dimmer. The probe's pictures and the app's projector both come
    /// through here, so a film is what the wall shows. Waits for the GPU; returns its milliseconds.
    @discardableResult public func tone(_ t: MTLTexture, finish: RayFinish, into buffer: MTLBuffer, bytesPerRow: Int) -> Double {
        var f = SIMD4<Float>(finish.exposure, finish.knee, finish.dimmer, finish.meter ? 1 : 0), row = UInt32(bytesPerRow / 4)
        let cb = queue.makeCommandBuffer()!, a = cb.makeComputeCommandEncoder()!
        a.setComputePipelineState(tonePSO); a.setTexture(t, index: 0); a.setBuffer(buffer, offset: 0, index: 0)
        a.setBytes(&f, length: 16, index: 1); a.setBytes(&row, length: 4, index: 2)
        a.dispatchThreads(MTLSize(width: t.width, height: t.height, depth: 1), threadsPerThreadgroup: MTLSize(width: 8, height: 8, depth: 1))
        a.endEncoding(); cb.commit()
        return gpuMs(cb)
    }

    /// A texture's pixels as linear RGBA floats, row by row from the top: the probe's way to measure a picture.
    public func pixels(_ t: MTLTexture) -> [Float] {
        let d = MTLTextureDescriptor.texture2DDescriptor(pixelFormat: .rgba32Float, width: t.width, height: t.height, mipmapped: false)
        d.usage = [.shaderWrite, .shaderRead]; d.storageMode = .shared
        let s = device.makeTexture(descriptor: d)!
        var keep: Float = 0
        let cb = queue.makeCommandBuffer()!, a = cb.makeComputeCommandEncoder()!
        a.setComputePipelineState(avgPSO); a.setTexture(t, index: 0); a.setTexture(t, index: 1); a.setTexture(s, index: 2); a.setBytes(&keep, length: 4, index: 0)
        a.dispatchThreads(MTLSize(width: t.width, height: t.height, depth: 1), threadsPerThreadgroup: MTLSize(width: 8, height: 8, depth: 1))
        a.endEncoding(); cb.commit(); cb.waitUntilCompleted()
        var px = [Float](repeating: 0, count: t.width * t.height * 4)
        px.withUnsafeMutableBytes { s.getBytes($0.baseAddress!, bytesPerRow: t.width * 16, from: MTLRegionMake2D(0, 0, t.width, t.height), mipmapLevel: 0) }
        return px
    }
    public var traced: MTLTexture { color }

    /// The shared optics asked of Metal: each case 24 floats (the function's number, then its arguments), four floats back.
    public func optics(_ cases: [Float]) -> [Float] {
        let n = cases.count / 24
        let i = device.makeBuffer(bytes: cases, length: cases.count * 4)!, o = device.makeBuffer(length: n * 16)!
        let cb = queue.makeCommandBuffer()!, e = cb.makeComputeCommandEncoder()!
        e.setComputePipelineState(casesPSO); e.setBuffer(i, offset: 0, index: 0); e.setBuffer(o, offset: 0, index: 1)
        e.dispatchThreads(MTLSize(width: n, height: 1, depth: 1), threadsPerThreadgroup: MTLSize(width: 1, height: 1, depth: 1))
        e.endEncoding(); cb.commit(); cb.waitUntilCompleted()
        return Array(UnsafeBufferPointer(start: o.contents().bindMemory(to: Float.self, capacity: n * 4), count: n * 4))
    }
}
#endif
