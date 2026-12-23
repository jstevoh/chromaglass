/**
 * Drawn light in WGSL (PLAN 59-20; lib/drawn.ts writes the pieces, and says
 * what they are and why): the ground first, over the whole frame, then the
 * pieces in the order they were written.
 *
 * Every piece is its own quad, so a pixel pays only for the pieces that touch
 * it: 1,800 short lines cost what they cover, where one shader asking every
 * pixel about every line would be fifteen thousand million tests a frame at 4K.
 *
 * The picture read here is the chain's (gpu/post.ts), with the liquid, the
 * lens and nothing else in it yet. A paper shape can be a window onto it, and
 * the liquid turns with the shape it is seen through; a tunnel's walls are it,
 * laid along the walls and running with them.
 */

const DRAWN_STRUCT = /* wgsl */ `
struct DrawnU {
  res: vec2f, hs: vec2f,
  light: f32, ground: f32, liquid: f32, wall: f32,
  paper: vec3f, shadow: f32,
  travel: f32, wide: f32, wind: f32, roll: f32,
  sidesA: f32, sidesB: f32, sidesMix: f32, haze: f32,
  physical: f32, bend0: f32, bend1: f32, bend2: f32,
  bend3: f32, scale: f32, pad0: f32, pad1: f32,
};
@group(0) @binding(0) var<uniform> D: DrawnU;
@group(0) @binding(1) var samp: sampler;
@group(0) @binding(2) var picture: texture_2d<f32>;

const TAU: f32 = 6.28318530718;

/*
  A target pixel to the frame's own units: the short side 1, y up. The chain's
  pictures are stored upside down (FLIP_Y in wgsl/plate.ts), so y runs up the
  rows; a pixel of this pass and a texel of the picture it reads are the same
  place, whichever way up that is.
*/
fn unitOf(px: vec2f) -> vec2f { return (px / D.res * 2.0 - 1.0) * D.hs; }
fn uvOf(p: vec2f) -> vec2f { return (p / D.hs + 1.0) * 0.5; }
/** The liquid at a place off the frame too: mirrored at the edge, never smeared from it. */
fn liquidAt(uv: vec2f) -> vec3f {
  let m = abs(fract(uv * 0.5 + 0.5) * 2.0 - 1.0);
  return max(textureSampleLevel(picture, samp, m, 0.0).rgb, vec3f(0.0));
}
/** An ink or a light, chosen on a screen, as light when the plate hands on light. */
fn lit(c: vec3f) -> vec3f { return select(c, pow(max(c, vec3f(0.0)), vec3f(2.2)), D.physical > 0.5); }
`;

export const DRAWN_GROUND_WGSL = `${DRAWN_STRUCT}
@vertex fn vs(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f {
  let p = vec2f(f32((i << 1u) & 2u), f32(i & 2u));
  return vec4f(p * 2.0 - 1.0, 0.0, 1.0);
}

/** As \`sideAt\` in lib/drawn.ts. */
fn sideAt(n: f32, a: f32) -> f32 {
  if (n < 2.5) { return 1.0; }
  let w = TAU / n;
  let d = a - floor(a / w) * w - 0.5 * w;
  return cos(3.14159265359 / n) / cos(d);
}
/** Where the tunnel's middle is at depth z, from where it is at the eye: \`bendX\`, \`bendY\` in lib/drawn.ts. */
fn bend(z: f32) -> vec2f {
  return vec2f(
    0.62 * (sin(z * 0.21 + D.bend0) - sin(D.bend0)) + 0.3 * (sin(z * 0.093 + D.bend1) - sin(D.bend1)),
    0.42 * (sin(z * 0.17 + D.bend2) - sin(D.bend2)) + 0.26 * (sin(z * 0.071 + D.bend3) - sin(D.bend3)));
}

@fragment fn fs(@builtin(position) pos: vec4f) -> @location(0) vec4f {
  let pic = max(textureLoad(picture, vec2i(pos.xy), 0).rgb, vec3f(0.0));
  let p = unitOf(pos.xy);
  var g = mix(lit(D.paper), pic, D.ground);
  if (D.wall > 0.5 && D.liquid > 0.0) {
    var uv = vec2f(0.0);
    var z = 0.0;
    var near = 1.0;
    if (D.wall < 1.5) {
      /*
        The wall under this pixel. In a straight tunnel its depth is the
        tunnel's half width over the pixel's distance from the middle; in a
        bent one the middle moves with the depth, so the two are found
        together. Six rounds settle it to under a pixel for the bends
        lib/drawn.ts asks; damped, because at the mouth the middle runs
        away from the pixel faster than one round follows.
      */
      z = D.wide / max(length(p), 0.02);
      var a = 0.0;
      for (var i = 0; i < 6; i++) {
        let q = p - bend(z) * (D.wide / z);
        a = atan2(q.y, q.x) - D.roll - z * D.wind;
        let r = max(length(q), 0.004);
        let edge = mix(sideAt(D.sidesA, a), sideAt(D.sidesB, a), D.sidesMix);
        z = mix(z, clamp(D.wide * edge / r, 0.05, 40.0), 0.7);
      }
      // Round the wall and back, twice, so the picture meets itself with no seam.
      uv = vec2f(a / TAU * 4.0, z * D.scale + D.travel);
      near = smoothstep(0.0, 0.5, z);
    } else {
      let c = cos(D.roll); let s = sin(D.roll);
      let q = vec2f(c * p.x + s * p.y, c * p.y - s * p.x);
      z = D.wide / max(abs(q.y), 0.004);
      uv = vec2f(q.x * z / D.wide * 0.22 + select(0.0, 0.6, q.y > 0.0), z * D.scale + D.travel);
    }
    // The walls lose their light with depth, as the rings and the streaks do.
    let wall = liquidAt(uv) * exp(-z * 0.2) * near;
    g = mix(g, wall, D.liquid);
  }
  return vec4f(mix(pic, g, D.light), 1.0);
}
`;

export const DRAWN_PIECES_WGSL = `${DRAWN_STRUCT}
@group(0) @binding(3) var<storage, read> pieces: array<vec4f>;

struct VsOut {
  @builtin(position) pos: vec4f,
  @location(0) at: vec2f,
  @location(1) @interpolate(flat) id: u32,
};

fn clip(p: vec2f) -> vec4f { let c = p / D.hs; return vec4f(c.x, -c.y, 0.0, 1.0); }
/** One pixel, in the frame's units. */
fn onePx() -> f32 { return 2.0 * D.hs.y / D.res.y; }
/** How far out a line's glow is drawn, in its half widths and in the frame's units. */
fn reachOf(w: f32, glow: f32) -> f32 { return 3.0 * w + glow * (0.02 + 5.0 * w); }

@vertex fn vs(@builtin(vertex_index) vi: u32, @builtin(instance_index) ii: u32) -> VsOut {
  let a = pieces[ii * 3u];
  let b = pieces[ii * 3u + 1u];
  var cx = array<f32, 6>(-1.0, 1.0, -1.0, -1.0, 1.0, 1.0);
  var cy = array<f32, 6>(-1.0, -1.0, 1.0, 1.0, -1.0, 1.0);
  let q = vec2f(cx[vi], cy[vi]);
  var out: VsOut;
  out.id = ii;
  if (b.y > 9.5 && b.y < 11.5) {
    // A line: along it 0 to 1, across it in the frame's units.
    let d = a.zw - a.xy;
    let len = max(length(d), 1e-6);
    let e = d / len;
    let w = max(max(b.x, b.z), 0.75 * onePx());
    let side = q.y * reachOf(w, b.w);
    let along = 0.5 * (q.x + 1.0);
    out.pos = clip(a.xy + d * along + vec2f(-e.y, e.x) * side);
    out.at = vec2f(along, side);
    return out;
  }
  // A shape: its own square with room for a shadow, still upright here; the shader turns the place, not the quad.
  var h = vec2f(length(a.zw));
  if (b.y > 4.5 && b.y < 5.5) { h = vec2f(a.z + b.z); }
  if (b.y > 11.5) { h = a.zw; }
  h += vec2f(0.03);
  out.at = q * h;
  out.pos = clip(a.xy + out.at);
  return out;
}

fn turned(p: vec2f, a: f32) -> vec2f { let c = cos(a); let s = sin(a); return vec2f(c * p.x + s * p.y, c * p.y - s * p.x); }

/** The distance to a shape's edge, inside below 0, in the shape's own frame. */
fn edgeOf(kind: i32, p: vec2f, h: vec2f, part: f32) -> f32 {
  switch (kind) {
    case 1: { return length(p) - h.x; }
    // A half disc, flat side through its middle, moved so it turns about its own centre.
    case 2: { let q = p + vec2f(0.0, 0.5 * h.y); return max(length(q) - h.x, -q.y); }
    // A quarter disc with its corner in the box's corner, filling the box.
    case 3: { let q = p + h; return max(length(q) - 2.0 * h.x, max(-q.x, -q.y)); }
    // A triangle standing on its base.
    case 4: {
      let e = normalize(vec2f(2.0 * h.y, h.x));
      return max(dot(vec2f(abs(p.x), p.y - h.y), e), -p.y - h.y);
    }
    case 5: { return abs(length(p) - h.x) - part; }
    default: { let d = abs(p) - h; return max(d.x, d.y); }
  }
}

fn hash2(p: vec2f) -> f32 {
  let q = vec2u(vec2i(floor(p)) + vec2i(32768));
  var v = q.x * 747796405u + q.y * 2891336453u;
  v = ((v >> ((v >> 28u) + 4u)) ^ v) * 277803737u;
  return f32((v >> 22u) ^ v) / 4294967295.0;
}
fn smoke(p: vec2f) -> f32 {
  let i = floor(p); let f = fract(p); let u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash2(i), hash2(i + vec2f(1.0, 0.0)), u.x), mix(hash2(i + vec2f(0.0, 1.0)), hash2(i + vec2f(1.0, 1.0)), u.x), u.y);
}

/*
  Colour goes out already multiplied by how much of it there is, and the blend
  is one and one-minus-alpha: paper covers what is under it (alpha its share),
  light is added to it (alpha 0). One pipeline, one order, both kinds.
*/
@fragment fn fs(in: VsOut) -> @location(0) vec4f {
  let a = pieces[in.id * 3u];
  let b = pieces[in.id * 3u + 1u];
  let ink = pieces[in.id * 3u + 2u];
  let px = onePx();
  if (b.y > 11.5) {
    // A lamp's own flare in the haze.
    let r = length(in.at) / a.z;
    let f = max(0.0, 1.0 - r);
    return vec4f(lit(ink.rgb) * (0.9 * f * f * f + 0.9 * exp(-r * r * 160.0)) * D.light, 0.0);
  }
  if (b.y > 9.5) {
    let w0 = mix(b.x, b.z, in.at.x);
    // Under a pixel a line keeps its light by dimming, not its width by shimmering.
    let w = max(w0, 0.75 * px);
    let x = in.at.y / w;
    let far = reachOf(max(max(b.x, b.z), 0.75 * px), b.w);
    let y = abs(in.at.y) / far;
    let core = exp(-x * x);
    let halo = b.w * 0.3 * pow(max(0.0, 1.0 - y), 3.0);
    var c = ink.rgb * (core + halo);
    // The middle of a strong beam overloads the eye toward white.
    c += vec3f(0.32 * max(max(ink.r, ink.g), ink.b)) * exp(-3.0 * x * x);
    if (b.y > 10.5) {
      // A beam is seen by the haze it lights: thinner away from its head, and drifting smoke in it.
      let p = mix(a.xy, a.zw, in.at.x);
      let s = smoke(p * 5.0 + vec2f(D.haze * 0.9, -D.haze * 0.5)) * 0.6 + smoke(p * 13.0 - vec2f(D.haze * 1.3, D.haze)) * 0.4;
      c *= mix(1.0, 0.25 + 1.5 * s * s, 0.35 + 0.5 * b.w) * (0.25 + 0.9 * exp(-in.at.x * 2.6));
    }
    return vec4f(lit(c) * min(1.0, w0 / w + 0.15) * D.light, 0.0);
  }
  let kind = i32(b.y + 0.5);
  let p = turned(in.at, b.x);
  let cover = clamp(0.5 - edgeOf(kind, p, a.zw, b.z) / px, 0.0, 1.0) * ink.a;
  // Paper on paper: the shadow falls the same way whichever way the shape is turned.
  let drop = vec2f(0.006, -0.009) * (0.4 + D.shadow);
  let sd = edgeOf(kind, turned(in.at - drop, b.x), a.zw, b.z);
  let shade = D.shadow * 0.5 * ink.a * (1.0 - smoothstep(-0.008, 0.014, sd)) * select(1.0, 0.0, kind == 0 && a.z == a.w);
  var c = lit(ink.rgb);
  if (b.w > 0.0) {
    // A window: the liquid behind it, turned as the shape is turned, with the shape's ink as a gel over it.
    let wet = liquidAt(uvOf(a.xy + p));
    c = mix(c, wet * mix(vec3f(1.0), c * 1.5, 0.18), b.w);
  }
  return vec4f(c * cover, cover + (1.0 - cover) * shade) * D.light;
}
`;
