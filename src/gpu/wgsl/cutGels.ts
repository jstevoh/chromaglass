/**
 * Cut gels in WGSL (PLAN 59-20; lib/cutGels.ts writes the pieces, and says
 * what they are and why): the glass first, over the whole frame, then the
 * pieces in the order they were laid.
 *
 * Every piece is its own quad, so a pixel pays only for the pieces that touch
 * it. A gel's quad goes out as what the gel lets through, and the pipeline's
 * blend multiplies the picture by it: that is the whole of the optics, and it
 * is why two gels crossed make the third colour a real pair makes and why no
 * order of drawing them matters. A hole in card is the other way round: the
 * glass pass draws the card, and the quad puts back the liquid that was under
 * it.
 */

const GEL_STRUCT = /* wgsl */ `
struct GelU {
  res: vec2f, hs: vec2f,
  amount: f32, liquid: f32, card: f32, physical: f32,
  corner: f32, pad0: f32, pad1: f32, pad2: f32,
};
@group(0) @binding(0) var<uniform> G: GelU;
@group(0) @binding(1) var picture: texture_2d<f32>;

/*
  A target pixel to the frame's own units: the short side 1, y up. The chain's
  pictures are stored upside down (FLIP_Y in wgsl/plate.ts), so y runs up the
  rows; a pixel of this pass and a texel of the picture it reads are the same
  place, whichever way up that is.
*/
fn unitOf(px: vec2f) -> vec2f { return (px / G.res * 2.0 - 1.0) * G.hs; }
/** A transmission chosen on a screen, as light when the plate hands on light. */
fn lit(c: vec3f) -> vec3f { return select(c, pow(max(c, vec3f(0.0)), vec3f(2.2)), G.physical > 0.5); }
/** The glass with the dye on it, or as much of the dye wiped off as Cut Liquid says: then the bare lamp, warm, and falling off to the corners as an overhead's does. */
fn glass(px: vec2f) -> vec3f {
  let pic = max(textureLoad(picture, vec2i(px), 0).rgb, vec3f(0.0));
  let r = length(unitOf(px)) / G.corner;
  return mix(lit(vec3f(1.0, 0.965, 0.89) * (0.95 - 0.33 * r * r)), pic, G.liquid);
}
/** Black card, and what leaks through it. */
const CARD: vec3f = vec3f(0.016, 0.014, 0.013);
`;

export const GEL_GLASS_WGSL = `${GEL_STRUCT}
@vertex fn vs(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f {
  let p = vec2f(f32((i << 1u) & 2u), f32(i & 2u));
  return vec4f(p * 2.0 - 1.0, 0.0, 1.0);
}
@fragment fn fs(@builtin(position) pos: vec4f) -> @location(0) vec4f {
  let pic = max(textureLoad(picture, vec2i(pos.xy), 0).rgb, vec3f(0.0));
  let g = select(glass(pos.xy), lit(CARD), G.card > 0.5);
  return vec4f(mix(pic, g, G.amount), 1.0);
}
`;

export const GEL_PIECES_WGSL = `${GEL_STRUCT}
@group(0) @binding(2) var<storage, read> pieces: array<vec4f>;

struct VsOut {
  @builtin(position) pos: vec4f,
  @location(0) at: vec2f,
  @location(1) @interpolate(flat) id: u32,
};

/** One pixel, in the frame's units. */
fn onePx() -> f32 { return 2.0 * G.hs.y / G.res.y; }
/** How wide an edge is, a piece this far off the glass: the lens is focused on the glass, and its blur grows with the height. */
fn softOf(lift: f32) -> f32 { return onePx() + 0.045 * lift; }

@vertex fn vs(@builtin(vertex_index) vi: u32, @builtin(instance_index) ii: u32) -> VsOut {
  let a = pieces[ii * 3u];
  let b = pieces[ii * 3u + 1u];
  var cx = array<f32, 6>(-1.0, 1.0, -1.0, -1.0, 1.0, 1.0);
  var cy = array<f32, 6>(-1.0, -1.0, 1.0, 1.0, -1.0, 1.0);
  // Its own square, upright here: the shader turns the place, not the quad.
  let h = length(a.zw) + b.z + softOf(b.w);
  var out: VsOut;
  out.id = ii;
  out.at = vec2f(cx[vi], cy[vi]) * h;
  let c = (a.xy + out.at) / G.hs;
  out.pos = vec4f(c.x, -c.y, 0.0, 1.0);
  return out;
}

fn turned(p: vec2f, a: f32) -> vec2f { let c = cos(a); let s = sin(a); return vec2f(c * p.x + s * p.y, c * p.y - s * p.x); }

/** The distance to a piece's edge, inside below 0, in its own frame. */
fn edgeOf(kind: i32, p: vec2f, h: vec2f, ring: f32) -> f32 {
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
    case 5: { return abs(length(p) - h.x) - ring; }
    default: { let d = abs(p) - h; return max(d.x, d.y); }
  }
}

struct Cover { much: f32, edge: f32 };
/** How much of the pixel the piece covers, and how much of it is the cut edge itself. */
fn coverOf(in: VsOut) -> Cover {
  let a = pieces[in.id * 3u];
  let b = pieces[in.id * 3u + 1u];
  let d = edgeOf(i32(b.y + 0.5), turned(in.at, b.x), a.zw, b.z);
  let soft = softOf(b.w);
  let much = 1.0 - smoothstep(-0.5 * soft, 0.5 * soft, d);
  // A cut edge turns the lamp's light out of the lens, so a sheet in focus is outlined by a hair of dark; out of focus it is spread away.
  let hair = 0.0016 + 0.5 * soft;
  return Cover(much * pieces[in.id * 3u + 2u].a, max(0.0, 1.0 - abs(d + 0.5 * hair) / hair) * 0.0016 / hair);
}

/** What the gel lets through, for a pipeline that multiplies by it. */
@fragment fn gel(in: VsOut) -> @location(0) vec4f {
  let c = coverOf(in);
  let through = lit(pieces[in.id * 3u + 2u].rgb) * (1.0 - 0.5 * c.edge);
  return vec4f(mix(vec3f(1.0), through, c.much * G.amount), 1.0);
}

/**
 * The glass seen through a hole in the card, laid over it. The hole covers as
 * much as it is cut, whatever the amount: the amount is in what is seen there,
 * the liquid on its way to the glass. Multiplied into the cover as well, it
 * let the half-faded card under it show, and the holes went a quarter dark
 * halfway through every fade to or from Black Card.
 */
@fragment fn hole(in: VsOut) -> @location(0) vec4f {
  let c = coverOf(in).much;
  let pic = max(textureLoad(picture, vec2i(in.pos.xy), 0).rgb, vec3f(0.0));
  return vec4f(mix(pic, glass(in.pos.xy), G.amount) * c, c);
}
`;

/**
 * Logo stencil cut-gel: matte black card cut cleanly to the loaded logo's
 * full-resolution alpha (or corner-keyed silhouette for opaque logos), letting
 * the live liquid shine through with razor-sharp edges at Cut Lift 0 and optical
 * lens defocus as Cut Lift rises. Saturated logo accents (e.g. a red guitar)
 * act as subtractive coloured-gel windows scaled by Cut Colour Spread.
 */
export const GEL_LOGO_WGSL = `${GEL_STRUCT}
@group(0) @binding(2) var<storage, read> pieces: array<vec4f>;
@group(0) @binding(3) var markTex: texture_2d<f32>;
@group(0) @binding(4) var markSamp: sampler;

@vertex fn vs(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f {
  let p = vec2f(f32((i << 1u) & 2u), f32(i & 2u));
  return vec4f(p * 2.0 - 1.0, 0.0, 1.0);
}

fn turned(p: vec2f, a: f32) -> vec2f { let c = cos(a); let s = sin(a); return vec2f(c * p.x + s * p.y, c * p.y - s * p.x); }

fn sampleLogo(uv: vec2f, opaqueBg: bool, bgRgb: vec3f) -> vec4f {
  let inside = uv.x >= 0.0 && uv.x <= 1.0 && uv.y >= 0.0 && uv.y <= 1.0;
  let s = textureSampleLevel(markTex, markSamp, clamp(uv, vec2f(0.0), vec2f(1.0)), 0.0);
  if (!inside) { return vec4f(0.0); }
  if (!opaqueBg) { return vec4f(s.rgb, s.a); }
  let dist = length(s.rgb - bgRgb);
  return vec4f(s.rgb, smoothstep(0.11, 0.28, dist));
}

@fragment fn logo(@builtin(position) pos: vec4f) -> @location(0) vec4f {
  let a = pieces[0];
  let b = pieces[1];
  let p = unitOf(pos.xy);
  let q = turned(p - a.xy, b.x);
  let mdim = vec2f(textureDimensions(markTex, 0));
  let hasMark = mdim.x > 1.5 || mdim.y > 1.5;
  let lift = clamp(b.w, 0.0, 1.0);
  let spread = clamp(b.z, 0.0, 1.0);
  let px = 2.0 * G.hs.y / max(1.0, G.res.y);

  var cover = 0.0;
  var tint = vec3f(1.0);

  if (hasMark) {
    let aspect = max(0.05, mdim.x / max(1.0, mdim.y));
    let fitH = min(G.hs.y * 0.90, (G.hs.x * 0.92) / aspect);
    let halfH = fitH * clamp(a.z * 1.15, 0.15, 1.15);
    let halfW = halfH * aspect;
    // unitOf has +y up; markTex has v=0 at the top row.
    let uv = vec2f(0.5 + q.x / (2.0 * halfW), 0.5 - q.y / (2.0 * halfH));
    let corner = textureSampleLevel(markTex, markSamp, vec2f(0.01, 0.01), 0.0);
    let opaqueBg = corner.a > 0.95;

    var acc = sampleLogo(uv, opaqueBg, corner.rgb);
    if (lift > 0.02) {
      let r = 0.022 * lift;
      let duv = vec2f(r / max(2.0 * halfW, 0.05), r / max(2.0 * halfH, 0.05));
      // Smooth 24-tap Vogel spiral bokeh disc for true isotropic overhead-projector lens defocus.
      var sum = vec4f(0.0);
      var wsum = 0.0;
      for (var k = 0u; k < 24u; k++) {
        let frac = (f32(k) + 0.5) / 24.0;
        let rad = sqrt(frac);
        let ang = f32(k) * 2.39996322973;
        let w = 1.0 - 0.35 * frac;
        let off = vec2f(cos(ang), sin(ang)) * rad * duv;
        sum += sampleLogo(uv + off, opaqueBg, corner.rgb) * w;
        wsum += w;
      }
      acc = sum / wsum;
    } else {
      // Crisp 4-tap supersample around the texel for razor-clean edges without jagged aliasing.
      let d = vec2f(px / (4.0 * max(halfW, 0.05)), px / (4.0 * max(halfH, 0.05)));
      let s0 = sampleLogo(uv + vec2f(-d.x, -d.y), opaqueBg, corner.rgb);
      let s1 = sampleLogo(uv + vec2f( d.x, -d.y), opaqueBg, corner.rgb);
      let s2 = sampleLogo(uv + vec2f(-d.x,  d.y), opaqueBg, corner.rgb);
      let s3 = sampleLogo(uv + vec2f( d.x,  d.y), opaqueBg, corner.rgb);
      acc = 0.4 * acc + 0.15 * (s0 + s1 + s2 + s3);
    }

    let sharpCover = smoothstep(0.37, 0.53, acc.a);
    let softBlend = smoothstep(0.02, 0.18, lift);
    cover = mix(sharpCover, acc.a, softBlend) * pieces[2].a;
    // Saturated logo accents become subtractive coloured lighting gel windows; neutral lettering stays clear.
    let hi = max(acc.r, max(acc.g, acc.b));
    let lo = min(acc.r, min(acc.g, acc.b));
    let sat = select(0.0, (hi - lo) / max(hi, 1e-4), hi > 0.10);
    let gelCol = clamp(acc.rgb / max(hi, 1e-4), vec3f(0.08), vec3f(1.0));
    let gelAmt = smoothstep(0.22, 0.48, sat) * spread * 0.82;
    tint = lit(mix(vec3f(1.0), gelCol, gelAmt));
  } else {
    // Fallback crisp aperture cutout when no logo is loaded yet.
    let r = min(G.hs.x, G.hs.y) * clamp(a.z * 0.82, 0.18, 0.82);
    let ang = atan2(q.y, q.x);
    let star = r * (0.76 + 0.24 * cos(5.0 * ang));
    let d = length(q) - star;
    let soft = px + 0.045 * lift;
    cover = (1.0 - smoothstep(-0.5 * soft, 0.5 * soft, d)) * pieces[2].a;
  }

  let pic = max(textureLoad(picture, vec2i(pos.xy), 0).rgb, vec3f(0.0));
  let through = mix(pic, glass(pos.xy) * tint, G.amount);
  return vec4f(through * cover, cover);
}
`;
