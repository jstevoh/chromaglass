// The ray tracer's own shader text, run on a CPU (PLAN 52-13i). `trace.msl` and
// `optics.msl` are included as they ship, with metal.hpp standing in for Metal's
// standard library, so what is measured here is the kernel the Mac runs and not a
// second copy of it that can agree with itself and be wrong. Written because the
// faults the denoiser showed were in what the kernel hands it (a depth that was not
// the hit's, a guide with no bubble in it), and those are numbers a plane holds on any
// machine: only what MetalFX does with them needs a Mac.
//
// The accelerator is the one thing not shared. Here a ray is tried against every cell
// of the mesh its own shadow crosses, by the same Möller and Trumbore test, and
// against every sphere through the kernel's own raySphereHit: slower than a tree and
// with nothing in it to be out of date.
//
//   raycpu <scene.txt> <out prefix>     (scripts/raycpu.mjs writes one and reads the other)
#include <algorithm>
#include <atomic>
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <fstream>
#include <string>
#include <thread>
#include <vector>

// The system's headers come first and Metal's words after them, in a namespace of their
// own: Metal says `thread` and `access`, and so do C++'s library and unistd.h.
typedef std::thread Worker;
static uint32_t workers() { return std::max(1u, Worker::hardware_concurrency()); }
namespace msl {
#include "metal.hpp"
#include "optics.msl"
#include "trace.msl"

thread_local long rayTraversals = 0;
static RayScene S;
static std::vector<packed_float3> nrm;
static std::vector<std::vector<packed_float3>> pos;
static std::vector<uint> idx;
static std::vector<RaySphere> spheres;
static std::vector<RayWall> walls;
static std::vector<RayCorner> corners;
static std::vector<float> lo, hi;

static bool triangle(const float3& o, const float3& d, const float3& a, const float3& b, const float3& c, float& t, float& u, float& v) {
  float3 e1 = b - a, e2 = c - a, q = cross(d, e2); float det = dot(e1, q);
  if (det == 0) return false;
  float3 s = o - a; u = dot(s, q) / det; if (u < 0 || u > 1) return false;
  float3 r = cross(s, e1); v = dot(d, r) / det; if (v < 0 || u + v > 1) return false;
  t = dot(e2, r) / det; return true;
}

RayHit rayNearest(const ray& r) {
  RayHit best; float far = r.max_distance; const float3 o = r.origin, d = r.direction;
  const uint G = S.counts.z; const float X = S.up.w, Y = S.fwd.w;
  for (uint l = 0; l < S.counts.y; l++) {
    // The stretch of the ray between the layer's lowest and highest point, and the cells under it.
    float a = r.min_distance, b = far; const float z0 = lo[l] - 1e-6, z1 = hi[l] + 1e-6;
    if (d.z != 0) { float p = (z0 - o.z) / d.z, q = (z1 - o.z) / d.z; if (p > q) std::swap(p, q); a = std::max(a, p); b = std::min(b, q); }
    else if (o.z < z0 || o.z > z1) continue;
    if (a > b) continue;
    auto cell = [&](float v, float size) { return (v / size + 0.5) * float(G - 1); };
    float xa = cell(o.x + a * d.x, X), xb = cell(o.x + b * d.x, X), ya = cell(o.y + a * d.y, Y), yb = cell(o.y + b * d.y, Y);
    if (xa > xb) std::swap(xa, xb);
    if (ya > yb) std::swap(ya, yb);
    const float n = float(G) - 2;
    if (xb < -1 || yb < -1 || xa > n + 2 || ya > n + 2) continue;
    const uint i0 = uint(std::clamp(xa - 1, 0.0f, n)), i1 = uint(std::clamp(xb + 1, 0.0f, n)), j0 = uint(std::clamp(ya - 1, 0.0f, n)), j1 = uint(std::clamp(yb + 1, 0.0f, n));
    for (uint j = j0; j <= j1; j++) for (uint i = i0; i <= i1; i++) for (uint k = 0; k < 2; k++) {
      const uint prim = (j * (G - 1) + i) * 2 + k; float t, u, v;
      if (!triangle(o, d, float3(pos[l][idx[prim * 3]]), float3(pos[l][idx[prim * 3 + 1]]), float3(pos[l][idx[prim * 3 + 2]]), t, u, v)) continue;
      if (t < r.min_distance || t > far) continue;
      far = t; best.type = intersection_type::triangle; best.distance = t; best.primitive_id = prim; best.geometry_id = l; best.triangle_barycentric_coord = float2(u, v);
    }
  }
  for (uint i = 0; i < S.layerMedia.w; i++) {
    BoxHit b = raySphereHit(o, d, r.min_distance, far, i, spheres.data(), walls.data(), corners.data());
    if (b.accept) { far = b.distance; best.type = intersection_type::bounding_box; best.distance = far; best.primitive_id = i; best.geometry_id = 0; }
  }
  return best;
}

static std::ifstream in;
static float num() { std::string s; if (!(in >> s)) { fprintf(stderr, "raycpu: the scene ends early\n"); exit(2); } return strtof(s.c_str(), nullptr); }
static float4 four() { float a = num(), b = num(), c = num(), e = num(); return float4(a, b, c, e); }
static float3 three() { float a = num(), b = num(), c = num(); return float3(a, b, c); }
static uint4 whole() { float a = num(), b = num(), c = num(), e = num(); return uint4(uint(a), uint(b), uint(c), uint(e)); }

static int run(int argc, char** argv) {
  if (argc < 3) { fprintf(stderr, "raycpu <scene.txt> <out prefix>\n"); return 2; }
  in.open(argv[1]);
  S.eye = four(); S.right = four(); S.up = four(); S.fwd = four();
  for (auto& m : S.media) m = four();
  S.dims = whole(); S.counts = whole(); S.layerMedia = whole(); S.misc = four();
  for (auto& c : S.viewProj.c) c = four();
  for (auto& l : S.lights) { l.pos = three(); l.kind = num(); l.axis = three(); l.rIn = num(); l.radiance = three(); l.rOut = num(); }
  const uint G = S.counts.z, L = S.counts.y;
  Picture h[2], dye(1, 1);
  for (auto& p : h) { uint n = uint(num()); p = Picture(n, n); for (auto& v : p.px) v = float4(num(), 0, 0, 0); }
  dye.px[0] = float4(three(), 0);
  for (uint i = 0; i < S.layerMedia.w; i++) { float4 a = four(), b = four(), c = four(); spheres.push_back({a, b, uint4(uint(c.x), uint(c.y), uint(c.z), uint(c.w))}); }
  for (uint n = uint(num()); n > 0; n--) { float4 a = four(), b = four(); walls.push_back({a, b}); }
  for (uint n = uint(num()); n > 0; n--) { float4 a = four(), b = four(); corners.push_back({a, uint4(uint(b.x), uint(b.y), uint(b.z), uint(b.w))}); }

  nrm.resize(size_t(G) * G * std::max(L, 1u)); pos.assign(L, std::vector<packed_float3>(size_t(G) * G));
  for (uint l = 0; l < L; l++) {
    for (uint y = 0; y < G; y++) for (uint x = 0; x < G; x++) rayMesh(texture2d<float>(h[l]), pos[l].data(), nrm.data(), S, l, uint2(x, y));
    float a = INFINITY, b = -INFINITY; for (auto& p : pos[l]) { a = std::min(a, p.z); b = std::max(b, p.z); }
    lo.push_back(a); hi.push_back(b);
  }
  for (uint y = 0; y + 1 < G; y++) for (uint x = 0; x + 1 < G; x++) {
    const uint a = y * G + x, b = a + 1, c = a + G, d = c + 1;
    for (uint i : {a, b, d, a, d, c}) idx.push_back(i);
  }

  const uint W = S.dims.x, H = S.dims.y;
  Picture color(W, H), depth(W, H), normal(W, H), albedo(W, H), spec(W, H);
  std::atomic<long> total{0}; std::atomic<uint> row{0}; std::vector<Worker> pool;
  for (uint i = 0; i < workers(); i++) pool.emplace_back([&] {
    for (uint y; (y = row++) < H;) for (uint x = 0; x < W; x++)
      rayTrace({}, {}, S, nrm.data(), idx.data(), spheres.data(), walls.data(), corners.data(), texture2d<float>(h[0]), texture2d<float>(h[1]), texture2d<float>(dye),
               texture2d<float, access::write>(color), texture2d<float, access::write>(depth), texture2d<float, access::write>(normal), texture2d<float, access::write>(albedo),
               texture2d<float, access::write>(spec),
               uint2(x, y));
    total += rayTraversals;
  });
  for (auto& t : pool) t.join();
  std::ofstream out(std::string(argv[2]), std::ios::binary);
  for (Picture* p : {&color, &depth, &normal, &albedo, &spec}) out.write(reinterpret_cast<const char*>(p->px.data()), std::streamsize(p->px.size() * sizeof(float4)));
  printf("{\"width\":%u,\"height\":%u,\"traversals\":%ld}\n", W, H, total.load());
  return 0;
}
}
int main(int argc, char** argv) { return msl::run(argc, argv); }
