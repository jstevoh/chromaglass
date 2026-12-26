// Enough of the Metal shading language for g++ to compile the ray tracer's own kernels
// (mac/Sources/ChromaGlassRay/Resources/optics.msl and trace.msl) and run them on a processor.
//
// Why this exists. The shaders are text until the app starts, on a Mac with the ray hardware, so
// from a cloud session or the pull request's own Linux checks a mistake in one could not be seen at
// all, and what the denoiser is handed (its depth, its normals) had never been looked at anywhere:
// the Mac's check reads the finished picture, in which a wrong guide is only a softer rim. Here the
// shipped text itself is compiled, not a copy of it, so what a check reads is what the shader does.
//
// What it is not. Metal's own arithmetic (fast maths, half floats, its own order of adds) and
// MetalFX are not here, and nothing here is a timing. The accelerator is replaced by plain loops
// that give the nearest hit, which is all its contract promises; `rayTraversals` counts how often
// it was asked, which is the count the hardware would be asked too.
//
// A bare 1.0 is a float in Metal and a double in C++: scripts/raycpu.mjs gives each its f before this is compiled.
#pragma once
// (The includes are main.cpp's: this file is read inside a namespace.)

#define constant const
#define device
#define thread
#define kernel

typedef uint32_t uint;
typedef uint8_t uchar;
using std::abs; using std::sqrt; using std::cos; using std::sin; using std::tan; using std::exp; using std::log; using std::pow;

// A swizzle is a view onto its vector's own numbers: read by turning into a plain vector, written
// through one. (`a.xyz = b.xyz` between two four-vectors would copy the w as well, being the same
// type on both sides; the shaders write a swizzle only from a value.)
template <class V, class E, int N, int A, int B, int C = -1> struct Swz {
  E d[N];
  operator V() const { if constexpr (C < 0) return V(d[A], d[B]); else return V(d[A], d[B], d[C]); }
  Swz& operator=(const V& v) { d[A] = v.x; d[B] = v.y; if constexpr (C >= 0) d[C] = v.z; return *this; }
};

struct uint2 { union { struct { uint x, y; }; }; uint2(uint a = 0) : x(a), y(a) {} uint2(uint a, uint b) : x(a), y(b) {} };
struct uint4 { union { struct { uint x, y, z, w; }; Swz<uint2, uint, 4, 0, 1> xy; };
  uint4(uint a = 0) : x(a), y(a), z(a), w(a) {} uint4(uint a, uint b, uint c, uint e) : x(a), y(b), z(c), w(e) {} };

struct float2 { union { struct { float x, y; }; };
  float2(float a = 0) : x(a), y(a) {} float2(float a, float b) : x(a), y(b) {} explicit float2(uint2 g) : x(float(g.x)), y(float(g.y)) {} };
struct packed_float3;
struct float3 { union { struct { float x, y, z; }; struct { float r, g, b; }; Swz<float2, float, 3, 0, 1> xy; };
  float3(float a = 0) : x(a), y(a), z(a) {} float3(float a, float b, float c) : x(a), y(b), z(c) {} float3(float2 a, float c) : x(a.x), y(a.y), z(c) {}
  explicit float3(const packed_float3& p); };
struct packed_float3 { float x, y, z; packed_float3(float a = 0) : x(a), y(a), z(a) {} packed_float3(float a, float b, float c) : x(a), y(b), z(c) {}
  explicit packed_float3(const float3& v) : x(v.x), y(v.y), z(v.z) {} };
inline float3::float3(const packed_float3& p) : x(p.x), y(p.y), z(p.z) {}
struct float4 { union { struct { float x, y, z, w; }; struct { float r, g, b, a; }; Swz<float2, float, 4, 0, 1> xy; Swz<float3, float, 4, 0, 1, 2> xyz; Swz<float3, float, 4, 0, 1, 2> rgb; };
  float4(float v = 0) : x(v), y(v), z(v), w(v) {} float4(float p, float q, float s, float t) : x(p), y(q), z(s), w(t) {} float4(const float3& v, float t) : x(v.x), y(v.y), z(v.z), w(t) {} };
struct uchar3 { union { struct { uchar x, y, z; }; struct { uchar r, g, b; }; }; explicit uchar3(const float3& v) : x(uchar(v.x)), y(uchar(v.y)), z(uchar(v.z)) {} };
struct uchar4 { uchar x, y, z, w; uchar4(uchar a, uchar b, uchar c, uchar e) : x(a), y(b), z(c), w(e) {} };
struct float4x4 { float4 c[4]; };   // columns, as Metal's

#define OPS(V, E) \
  inline V operator+(const V& a, const V& b) { return E(+); } inline V operator-(const V& a, const V& b) { return E(-); } \
  inline V operator*(const V& a, const V& b) { return E(*); } inline V operator/(const V& a, const V& b) { return E(/); } \
  inline V& operator+=(V& a, const V& b) { return a = a + b; } inline V& operator-=(V& a, const V& b) { return a = a - b; } \
  inline V& operator*=(V& a, const V& b) { return a = a * b; } inline V& operator/=(V& a, const V& b) { return a = a / b; } \
  inline V operator-(const V& a) { return V(0.0) - a; }
#define E2(o) float2(a.x o b.x, a.y o b.y)
#define E3(o) float3(a.x o b.x, a.y o b.y, a.z o b.z)
#define E4(o) float4(a.x o b.x, a.y o b.y, a.z o b.z, a.w o b.w)
OPS(float2, E2) OPS(float3, E3) OPS(float4, E4)
inline float4 operator*(const float4x4& m, const float4& v) { return m.c[0] * v.x + m.c[1] * v.y + m.c[2] * v.z + m.c[3] * v.w; }

inline float min(float a, float b) { return a < b ? a : b; } inline float max(float a, float b) { return a > b ? a : b; }
inline uint min(uint a, uint b) { return a < b ? a : b; } inline uint max(uint a, uint b) { return a > b ? a : b; }
inline float clamp(float v, float a, float b) { return min(max(v, a), b); }
inline float saturate(float v) { return clamp(v, 0.0, 1.0); }
inline float mix(float a, float b, float t) { return a + (b - a) * t; }
inline float smoothstep(float a, float b, float v) { float t = saturate((v - a) / (b - a)); return t * t * (3.0 - 2.0 * t); }
inline float select(float a, float b, bool c) { return c ? b : a; }
inline float3 max(const float3& a, const float3& b) { return float3(max(a.x, b.x), max(a.y, b.y), max(a.z, b.z)); }
inline float3 min(const float3& a, const float3& b) { return float3(min(a.x, b.x), min(a.y, b.y), min(a.z, b.z)); }
inline float3 clamp(const float3& v, const float3& a, const float3& b) { return min(max(v, a), b); }
inline float3 saturate(const float3& v) { return clamp(v, float3(0.0), float3(1.0)); }
inline float3 mix(const float3& a, const float3& b, float t) { return a + (b - a) * t; }
inline float4 mix(const float4& a, const float4& b, float t) { return a + (b - a) * t; }
inline float3 exp(const float3& v) { return float3(exp(v.x), exp(v.y), exp(v.z)); }
inline float3 pow(const float3& v, const float3& e) { return float3(pow(v.x, e.x), pow(v.y, e.y), pow(v.z, e.z)); }
inline float dot(const float2& a, const float2& b) { return a.x * b.x + a.y * b.y; }
struct bool3 { bool x, y, z; };
inline bool3 operator==(const float3& a, const float3& b) { return { a.x == b.x, a.y == b.y, a.z == b.z }; }
inline bool all(bool3 v) { return v.x && v.y && v.z; }
inline float dot(const float3& a, const float3& b) { return a.x * b.x + a.y * b.y + a.z * b.z; }
inline float length(const float3& v) { return sqrt(dot(v, v)); }
inline float3 normalize(const float3& v) { return v / length(v); }
inline float3 cross(const float3& a, const float3& b) { return float3(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x); }
inline float3 reflect(const float3& i, const float3& n) { return i - 2.0 * dot(i, n) * n; }
inline bool all(bool v) { return v; }

// Textures: whole floats, clamped at the edge and bilinear, which is the one sampler the shaders make.
namespace access { enum kind { sample, read, write, read_write }; }
namespace filter { enum kind { nearest, linear }; } namespace address { enum kind { clamp_to_edge }; } namespace coord { enum kind { normalized }; }
struct sampler { template <class... A> constexpr sampler(A...) {} };
struct level { float l; explicit level(float v) : l(v) {} };
struct Picture { uint w = 0, h = 0; std::vector<float4> px; Picture() {} Picture(uint a, uint b, float4 v = float4(0.0)) : w(a), h(b), px(size_t(a) * b, v) {} };
template <class T, access::kind A = access::sample> struct texture2d {
  Picture* p = nullptr; texture2d() {} texture2d(Picture& q) : p(&q) {}
  uint get_width() const { return p->w; } uint get_height() const { return p->h; }
  float4 at(int x, int y) const { x = std::clamp(x, 0, int(p->w) - 1); y = std::clamp(y, 0, int(p->h) - 1); return p->px[size_t(y) * p->w + x]; }
  float4 read(uint2 g) const { return at(int(g.x), int(g.y)); }
  float4 sample(const sampler&, const float2& uv, level = level(0)) const {
    float x = uv.x * float(p->w) - 0.5, y = uv.y * float(p->h) - 0.5, fx = std::floor(x), fy = std::floor(y); int i = int(fx), j = int(fy);
    return mix(mix(at(i, j), at(i + 1, j), x - fx), mix(at(i, j + 1), at(i + 1, j + 1), x - fx), y - fy);
  }
  void write(const float4& v, uint2 g) const { p->px[size_t(g.y) * p->w + g.x] = v; }
};

// The accelerator: the liquid's layers as the shader's own mesh, and the spheres through the
// shader's own intersection function (main.cpp sets both).
struct triangle_data {}; struct instancing {};
struct ray { float3 origin, direction; float min_distance, max_distance; ray(float3 o, float3 d, float a = 0, float b = INFINITY) : origin(o), direction(d), min_distance(a), max_distance(b) {} };
enum class intersection_type { none, triangle, bounding_box };
struct RayHit { intersection_type type = intersection_type::none; float distance = 0; uint primitive_id = 0, geometry_id = 0; float2 triangle_barycentric_coord; };
template <class... T> struct intersection_function_table {};
struct instance_acceleration_structure {};
RayHit rayNearest(const ray& r);
extern thread_local long rayTraversals;
template <class... T> struct intersector {
  typedef RayHit result_type;
  RayHit intersect(const ray& r, instance_acceleration_structure, uint, intersection_function_table<T...>) const { rayTraversals++; return rayNearest(r); }
};
