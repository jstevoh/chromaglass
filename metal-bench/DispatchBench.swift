// Temporary bench (PLAN 13-native, the re-plan of 2026-12-08). Two questions, on this Mac's GPU:
//  1. What does one compute dispatch cost in Metal, serial encoder (what WebGPU's Metal backends
//     use) against a concurrent encoder with explicit barriers? A chain of N dependent 5-point
//     Jacobi sweeps over an n x n float grid, timed by the command buffer's own GPU clock, fitted
//     as a + b*N. b is the per-dispatch cost.
//  2. What MetalFX costs per frame at the sizes the show needs (laptop Retina, the 4K projector).
// Build: swiftc -O DispatchBench.swift -o dispatchbench   Run: ./dispatchbench > metal.json
import Foundation
import Metal
import MetalFX

let dev = MTLCreateSystemDefaultDevice()!
let q = dev.makeCommandQueue()!
let src = """
#include <metal_stdlib>
using namespace metal;
kernel void jacobi(device const float* a [[buffer(0)]], device float* b [[buffer(1)]],
                   constant uint& n [[buffer(2)]], uint2 g [[thread_position_in_grid]]) {
  if (g.x >= n || g.y >= n) return;
  uint x0 = g.x == 0 ? 0 : g.x - 1, x1 = min(g.x + 1, n - 1);
  uint y0 = g.y == 0 ? 0 : g.y - 1, y1 = min(g.y + 1, n - 1);
  b[g.y * n + g.x] = 0.25 * (a[g.y * n + x0] + a[g.y * n + x1] + a[y0 * n + g.x] + a[y1 * n + g.x]);
}
"""
let lib = try! dev.makeLibrary(source: src, options: nil)
let pso = try! dev.makeComputePipelineState(function: lib.makeFunction(name: "jacobi")!)

func median(_ v: [Double]) -> Double { let s = v.sorted(); return s[s.count / 2] }

func chain(n: Int, count: Int, concurrent: Bool) -> Double {
  let bytes = n * n * 4
  let a = dev.makeBuffer(length: bytes, options: .storageModePrivate)!
  let b = dev.makeBuffer(length: bytes, options: .storageModePrivate)!
  var nn = UInt32(n)
  var times: [Double] = []
  for _ in 0..<9 {
    let cb = q.makeCommandBuffer()!
    let enc = concurrent ? cb.makeComputeCommandEncoder(dispatchType: .concurrent)! : cb.makeComputeCommandEncoder()!
    enc.setComputePipelineState(pso)
    enc.setBytes(&nn, length: 4, index: 2)
    for i in 0..<count {
      if concurrent && i > 0 { enc.memoryBarrier(scope: .buffers) }
      enc.setBuffer(i % 2 == 0 ? a : b, offset: 0, index: 0)
      enc.setBuffer(i % 2 == 0 ? b : a, offset: 0, index: 1)
      enc.dispatchThreads(MTLSize(width: n, height: n, depth: 1), threadsPerThreadgroup: MTLSize(width: 8, height: 8, depth: 1))
    }
    enc.endEncoding()
    cb.commit(); cb.waitUntilCompleted()
    times.append((cb.gpuEndTime - cb.gpuStartTime) * 1000)
  }
  return median(Array(times.dropFirst(2)))
}

var out: [String: Any] = ["device": dev.name]
var disp: [[String: Any]] = []
for n in [256, 512, 768, 1024] {
  for conc in [false, true] {
    let t100 = chain(n: n, count: 100, concurrent: conc)
    let t400 = chain(n: n, count: 400, concurrent: conc)
    let b = (t400 - t100) / 300 * 1000   // microseconds per dispatch
    let a = t100 - 100 * b / 1000
    disp.append(["grid": n, "encoder": conc ? "concurrent+barrier" : "serial", "ms100": t100, "ms400": t400,
                 "usPerDispatch": b, "fixedMs": a, "ms370": a + 370 * b / 1000])
  }
}
out["dispatch"] = disp

func tex(_ w: Int, _ h: Int, _ f: MTLPixelFormat, _ u: MTLTextureUsage) -> MTLTexture {
  let d = MTLTextureDescriptor.texture2DDescriptor(pixelFormat: f, width: w, height: h, mipmapped: false)
  d.usage = u; d.storageMode = .private
  return dev.makeTexture(descriptor: d)!
}
func gpuMs(_ body: (MTLCommandBuffer) -> Void) -> Double {
  var t: [Double] = []
  for _ in 0..<40 { let cb = q.makeCommandBuffer()!; body(cb); cb.commit(); cb.waitUntilCompleted(); t.append((cb.gpuEndTime - cb.gpuStartTime) * 1000) }
  return median(Array(t.dropFirst(5)))
}
var fx: [[String: Any]] = []
let sizes = [(1920, 1080, 3840, 2160), (2560, 1440, 3840, 2160), (1512, 982, 3024, 1964), (1280, 720, 1920, 1080)]
for (iw, ih, ow, oh) in sizes {
  let sd = MTLFXSpatialScalerDescriptor()
  sd.inputWidth = iw; sd.inputHeight = ih; sd.outputWidth = ow; sd.outputHeight = oh
  sd.colorTextureFormat = .rgba16Float; sd.outputTextureFormat = .rgba16Float; sd.colorProcessingMode = .hdr
  var row: [String: Any] = ["in": "\(iw)x\(ih)", "out": "\(ow)x\(oh)"]
  if let s = sd.makeSpatialScaler(device: dev) {
    s.colorTexture = tex(iw, ih, .rgba16Float, s.colorTextureUsage)
    s.outputTexture = tex(ow, oh, .rgba16Float, s.outputTextureUsage)
    row["spatialMs"] = gpuMs { s.encode(commandBuffer: $0) }
  }
  let td = MTLFXTemporalScalerDescriptor()
  td.inputWidth = iw; td.inputHeight = ih; td.outputWidth = ow; td.outputHeight = oh
  td.colorTextureFormat = .rgba16Float; td.outputTextureFormat = .rgba16Float
  td.depthTextureFormat = .depth32Float; td.motionTextureFormat = .rg16Float
  if let s = td.makeTemporalScaler(device: dev) {
    s.colorTexture = tex(iw, ih, .rgba16Float, s.colorTextureUsage)
    s.depthTexture = tex(iw, ih, .depth32Float, s.depthTextureUsage)
    s.motionTexture = tex(iw, ih, .rg16Float, s.motionTextureUsage)
    s.outputTexture = tex(ow, oh, .rgba16Float, s.outputTextureUsage)
    s.inputContentWidth = iw; s.inputContentHeight = ih
    row["temporalMs"] = gpuMs { s.encode(commandBuffer: $0) }
  }
  fx.append(row)
}
out["metalfx"] = fx
let data = try! JSONSerialization.data(withJSONObject: out, options: [.prettyPrinted, .sortedKeys])
print(String(data: data, encoding: .utf8)!)
