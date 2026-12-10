import { OIL_PACK_WORDS } from './pack';

/**
 * Where the oil meets the water, drawn as sharp as the real interface is
 * (Crisp Edges, PLAN 38w-15). Built into the display shader's VIEW block
 * (plate.ts) after viewAt, since it reads view0 the same way.
 */
export const INTERFACE_WGSL = /* wgsl */ `
/*
  The owner's note on Classic was "complexity and clarity": the reference
  stills from the 1960s shows have crisp, clean rims between the coloured
  water and the oil cells, and the plate drew those rims as a smear several
  pixels wide.

  The smear is not the liquid's. Oil and water do not mix: the real
  interface between them is a few molecules thick, far below anything a
  projector resolves, so on the wall it is a step. The solver carries the
  two phases as a Cahn-Hilliard order parameter (the oil fraction in view0),
  and Cahn-Hilliard has to spread that step over a few grid cells to step
  it at all: its equilibrium profile is s = (1 + tanh(x / eps)) / 2 across
  the interface, with eps about one cell. At N = 512 on a 1280-pixel wall
  one cell is two and a half pixels, so the band where s runs from 0.03 to
  0.97 was ten pixels of mixed colour that no real dish shows. That width is
  the numerics' (the interface's thickness in the model is set by the grid,
  not by the chemistry), so drawing it is drawing the solver's discretisation,
  not the liquid.

  What the solver does know exactly is where the interface is (the level
  set s = 1/2) and which way it faces (the gradient of s), and that is all a
  sharp interface is. So inside the band each pixel reads the plate not at
  its own point but at the point on its own side where the band has ended:
  it is moved along the interface's normal, out of the band, onto the pure
  phase it belongs to. A pixel within a pixel of the level set keeps a
  share of the band, so the step is drawn one pixel wide and antialiased,
  and a pixel outside the band is not moved at all. Everything the plate
  reads afterwards (the dye, the oil's own dye, the chemistry, the relief)
  is read at the moved point, so the colours are each side's own, unmixed,
  up to the line.

  The distance to the level set comes from the tanh profile itself, not from
  a straight line through it: with u = x / eps, s(1 - s) = s' eps / 2, so
  eps = 2 s (1 - s) / |grad s| and u = atanh(2s - 1) = ln(s / (1 - s)) / 2.
  That holds whatever the local width is (the band widens where the flow
  shears it and thins where it presses it) and stays exact far into the
  band, where the straight-line estimate (s - 1/2) / |grad s| overshoots.

  The remap, in u: half a pixel is pu = px / (2 eps) in u. A sharp line
  seen through a pixel shows the share of the pixel on each side of it: s
  runs straight from 0 to 1 across the one pixel the line crosses, which is
  2s - 1 = u / pu. So inside |u| < CRISP_BAND the pixel is read at
  u' = atanh(clamp(u / pu, -T, T)), T = tanh(CRISP_BAND): the pixel the line
  crosses gets its coverage, everything past it is read at the band's edge
  (s = 0.012 or 0.988), and at |u| = CRISP_BAND u' = u, so the remap meets
  the unmoved plate without a seam. The first remap stretched the pixel
  linearly in u, u' = CRISP_BAND * u / pu, which is a tanh across the pixel,
  not its coverage: its 10-90 rise was half a pixel, so at pixel centres
  more than half the rims came out as a hard step, a staircase
  (classicdish: 45% antialiased). Where pixels are already wider than the band (pu >= CRISP_BAND: a
  zoomed-out plate, a coarse grid) nothing moves.

  Only a real interface is drawn sharp. A faint trace of oil left in the
  water (s a few hundredths, no s = 1/2 anywhere near) also has a value and
  a gradient, and moved by the same rule its pixels were read from wherever
  its gradient pointed: the first render showed flecks of oil dye scattered
  over the water. Its profile is no tanh: a speck of oil fraction A and
  radius r gives s(1 - s) / |grad s| about r, so its eps reads as several
  cells, where the solver's interface keeps eps near one (the measured 10-90
  width, 1.9 cells, is 2.2 eps). So the offset fades out between eps of
  2 and 3.5 cells; eps varies smoothly, so the fade leaves no seam.

  The relief round every cell (Edge Relief, the meniscus) is the one read
  that stays at the unmoved point (rim0 in plate.ts). It is the lamp's light
  bent by the curved oil surface at the rim, and that curve has a width of
  its own, set by surface tension and the gap between the glasses, not by
  the grid. Read at the moved point it was read out in the flat pure phase,
  and the dark and bright line round every cell went: classicdish measures
  that the relief survives.

  It moves where the plate is read, never what the solver holds: the flow,
  the mixing and the interface's motion are all the solver's. Off (0) it
  changes nothing; Crisp Edges between 0 and 1 blends the offset, so a look
  can keep some of the soft band.

  The move says where to read each liquid's colour. How much of the pixel
  each liquid covers it hands on as a number (crispCover, with crispShare
  the weight the move had), and Oil Bodies' decode takes that cover rather
  than the oil fraction it finds at the moved point (PLAN 19ak-31g). The two
  were meant to be the same: on a tanh band the moved point holds exactly
  the pixel's share, clamped at the band's edge. On Classic they were not.
  A faint fringe of the oil's own colour stayed one to three cells outside
  every rim, the green of yellow oil showing through the magenta water: in
  the lab (one oil disc in magenta water, Classic's settings, 384 grid,
  1024 px) the water's green was 14 levels 5 px out against 0.3 in the open
  water. The band the solver keeps is no longer the tanh this reads: its
  local width eps, measured as above, falls from 1.2 cells at the rim to 0.5
  three cells out, so its tail runs out faster than a tanh would. The move,
  extrapolated with the local eps, then stops short of where the band has
  ended, and the point it lands on still holds 1.5 to 2% oil: emulated on
  the solver's own field, a cover of 0.4 to 0.5% two to three cells out. In
  linear light, side by side with water that passes almost no green, half a
  percent of a yellow oil is that fringe (0.005 of the lamp is 23 levels on
  a dark channel).

  The pixel's real cover is not a fraction read anywhere: it is the share
  of the pixel on the oil's side of the sharp interface, which the solver's
  half contour stands for. For a pixel at distance d from a straight edge
  that is 1/2 + d / px, clamped, and d / px is u / (2 pu), the number the
  move already computed. It does not lean on the tanh's tail at all, only on
  the profile near the pixel to place the half contour, and a pixel a whole
  pixel or more from that contour is all one liquid, as a real rim between
  two liquids that do not mix would show it.
*/
var<private> crispCover: f32 = 0.0;
var<private> crispShare: f32 = 0.0;
var<private> rimPos0: vec2f = vec2f(0.0);
var<private> rimPx0: f32 = 0.0;
var<private> rimGap0: f32 = 0.03;
const CRISP_BAND = 2.2;
fn oilTexel(p: vec2i) -> f32 {
  let d = vec2i(textureDimensions(view0)) - 1;
  return unpack2x16unorm(textureLoad(view0, clamp(p, vec2i(0), d), 0).x).y;
}
fn oilAt(uv: vec2f) -> f32 {
  let n = vec2f(textureDimensions(view0));
  let q = uv * n - 0.5;
  let i = vec2i(floor(q));
  let f = q - floor(q);
  return mix(mix(oilTexel(i), oilTexel(i + vec2i(1, 0)), f.x),
             mix(oilTexel(i + vec2i(0, 1)), oilTexel(i + vec2i(1, 1)), f.x), f.y);
}
// Signed distance inside the oil/water rim and effective meniscus width in plate uv.
// Returns x = d, y = rEff, z = mode (0 inside oil rim, -2 away from oil, -1 in water inside derive's oil bleed;
// in mode -1, z-1 or outward normal isn't needed if caller samples pure water 3.5 cells away via oilOutward).
var<private> oilOutward: vec2f = vec2f(0.0);
fn oilEdgeDist(p: vec2f, rm: f32) -> vec3f {
  if (U.meniscus > 0.001) { return vec3f(0.0, rm, -2.0); }
  let dims = textureDimensions(view0);
  if (dims.x <= 1u) { return vec3f(0.0, rm, -2.0); }
  let h = 1.0 / vec2f(dims);
  let s = oilAt(p);
  if (s <= 0.004) {
    let r = 3.2 * h.x;
    let oxp = oilAt(p + vec2f(r, 0.0));
    let oxm = oilAt(p - vec2f(r, 0.0));
    let oyp = oilAt(p + vec2f(0.0, r));
    let oym = oilAt(p - vec2f(0.0, r));
    let oNear = max(max(oxp, oxm), max(oyp, oym));
    if (oNear > 0.04) {
      let away = vec2f(oxm - oxp, oym - oyp);
      let al = length(away);
      oilOutward = select(vec2f(1.0, 0.0), away / al, al > 1e-4);
      return vec3f(-1.0, rm, -1.0);
    }
    return vec3f(-2.0, rm, -2.0);
  }
  if (s < 0.988) {
    let g = vec2f(oilAt(p + vec2f(h.x, 0.0)) - oilAt(p - vec2f(h.x, 0.0)),
                  oilAt(p + vec2f(0.0, h.y)) - oilAt(p - vec2f(0.0, h.y))) / (2.0 * h);
    let gl = length(g);
    if (gl >= 1e-3) {
      let dir = g / gl;
      oilOutward = -dir;
      var d = (2.0 * s * (1.0 - s) / gl) * (0.5 * log(s / (1.0 - s)));
      if (s >= 0.65) {
        // Beyond s = 0.65 central diffs clip on the oil plateau and underestimate d; bisect along -dir.
        var lo = 0.0;
        var hi = min(rm + h.x, 4.0 * h.x);
        var sLo = s;
        var sHi = oilAt(p - dir * hi);
        if (sHi < 0.5) {
          for (var it = 0; it < 3; it++) {
            let mid = 0.5 * (lo + hi);
            let sm = oilAt(p - dir * mid);
            if (sm < 0.5) { hi = mid; sHi = sm; } else { lo = mid; sLo = sm; }
          }
          d = lo + (hi - lo) * clamp((sLo - 0.5) / max(1e-3, sLo - sHi), 0.0, 1.0);
        } else {
          d = rm + 1.0;
        }
      }
      let pRim = p - dir * d;
      var rEff = rm;
      let sFar = oilAt(pRim + dir * (2.0 * rm));
      if (sFar < 0.5) {
        let sMid = oilAt(pRim + dir * rm);
        if (sMid >= 0.5) {
          rEff = clamp(0.5 * (rm + (sMid - 0.5) / max(1e-3, sMid - sFar) * rm), 1e-5, rm);
        } else {
          let sQ = oilAt(pRim + dir * (0.5 * rm));
          let wQ = select(0.25 * rm, 0.5 * rm + (sQ - 0.5) / max(1e-3, sQ - sMid) * (0.5 * rm), sQ >= 0.5);
          rEff = clamp(0.5 * wQ, 1e-5, rm);
        }
      }
      return vec3f(d, rEff, 0.0);
    }
  }
  var dMin = rm + 1.0;
  var dirMin = vec2f(1.0, 0.0);
  for (var k = 0; k < 8; k++) {
    let a = f32(k) * 0.78539816;
    let dir = vec2f(cos(a), sin(a));
    let sFull = oilAt(p + dir * rm);
    let sHalf = oilAt(p + dir * (0.5 * rm));
    if (sFull < 0.5 || sHalf < 0.5) {
      var lo = select(0.5 * rm, 0.0, sHalf < 0.5);
      var hi = select(rm, 0.5 * rm, sHalf < 0.5);
      var sLo = select(sHalf, s, sHalf < 0.5);
      var sHi = select(sFull, sHalf, sHalf < 0.5);
      for (var it = 0; it < 3; it++) {
        let mid = 0.5 * (lo + hi);
        let sm = oilAt(p + dir * mid);
        if (sm < 0.5) { hi = mid; sHi = sm; } else { lo = mid; sLo = sm; }
      }
      let dk = lo + (hi - lo) * clamp((sLo - 0.5) / max(1e-3, sLo - sHi), 0.0, 1.0);
      if (dk < dMin) { dMin = dk; dirMin = dir; }
    }
  }
  if (dMin > rm) { return vec3f(rm + 1.0, rm, 1.0); }
  oilOutward = dirMin;
  let pRim = p + dirMin * dMin;
  var rEff = rm;
  let sFar = oilAt(pRim - dirMin * (2.0 * rm));
  if (sFar < 0.5) {
    let sMid = oilAt(pRim - dirMin * rm);
    if (sMid >= 0.5) {
      rEff = clamp(0.5 * (rm + (sMid - 0.5) / max(1e-3, sMid - sFar) * rm), 1e-5, rm);
    } else {
      let sQ = oilAt(pRim - dirMin * (0.5 * rm));
      let wQ = select(0.25 * rm, 0.5 * rm + (sQ - 0.5) / max(1e-3, sQ - sMid) * (0.5 * rm), sQ >= 0.5);
      rEff = clamp(0.5 * wQ, 1e-5, rm);
    }
  }
  return vec3f(dMin, rEff, 0.0);
}
// The point to read the plate at for a pixel at p, px plate units wide.
fn crispInterface(p: vec2f, px: f32) -> vec2f {
  if (U.crispEdges < 0.005) { return p; }
  let s = oilAt(p);
  if (s < 0.012 || s > 0.988) { return p; }
  let h = 1.0 / vec2f(textureDimensions(view0));
  let g = vec2f(oilAt(p + vec2f(h.x, 0.0)) - oilAt(p - vec2f(h.x, 0.0)),
                oilAt(p + vec2f(0.0, h.y)) - oilAt(p - vec2f(0.0, h.y))) / (2.0 * h);
  let gl = length(g);
  if (gl < 1e-3) { return p; }
  let eps = 2.0 * s * (1.0 - s) / gl;
  let u = 0.5 * log(s / (1.0 - s));
  let pu = 0.5 * px / eps;
  if (pu >= CRISP_BAND || abs(u) >= CRISP_BAND) { return p; }
  let T = tanh(CRISP_BAND);
  let ut = atanh(clamp(u / max(pu, 1e-4), -T, T));
  let real = 1.0 - smoothstep(2.0, 3.5, eps / h.x);
  let w = clamp(U.crispEdges, 0.0, 1.0) * real;
  crispShare = w;
  crispCover = 0.5 + 0.5 * clamp(u / max(pu, 1e-4), -1.0, 1.0);
  return p + (g / gl) * eps * (ut - u) * w;
}
`;

/**
 * Per-pixel side-by-side light averaging for Oil Bodies (PLAN 47z-1b):
 * reads the oil's dye and the water's dye (`oilDyeBuf`, each packed on its
 * own: PLAN 53-3f, pack.ts packOil says why) in the pixel's column at
 * `c = oilFrac`, decodes each liquid independently at the pixel's
 * `gapScale` / `filmWater`, and averages their light rather than summing
 * their absorbances across the grid-broadened interface.
 */
export const OIL_DECODE_WGSL = /* wgsl */ `
/*
  How much of a pixel's column is oil, read from the solver's oil fraction s
  (PLAN 19ak-31c). The owner saw Classic's cells ringed by a dark halo, and
  classicdish measured it: the water two to eight pixels outside a rim at
  89% of the open water's light on Metal, 95% with this decode off. The ring
  was not darker. The open water was paler: 66 levels against 49, its green,
  which the magenta water should take almost entirely, at 26 where the old
  decode drew it at 1.

  The cause was oil that is not there. Cahn-Hilliard holds the two phases
  apart with a tanh profile a cell or so wide, and its tails leave the water
  a trace of oil fraction: measured on Classic after five seconds, 2% one
  cell past a rim, 0.7% at three cells, 0.35% at eleven, everywhere the dish
  has water, and none of it carrying any oil dye. Taken as the share of the
  column that is oil, that trace was clear oil standing in the water, and
  side by side in linear light (mixLight) clear oil passes the bare lamp:
  0.35% of the lamp's green is 0.08 in display light, 20 levels, on a
  channel the water holds near 0. The cells sit in the water the solver
  keeps densest (the water's dye 1.0 one cell out, 0.67 at eleven) and drew
  near the old decode's colour, while the open water washed out round them,
  which reads as a dark halo in the picture and in the check.

  Oil and water do not dissolve each other: a mineral oil's solubility in
  water is parts per million, and real oil in water is drops that carry the
  oil's own dye. The trace is the numerics' width, the same band Crisp Edges
  (INTERFACE_WGSL) already declines to draw: it reads each pixel at the edge
  of the band, s = (1 - tanh(CRISP_BAND)) / 2 = 0.0121 on the water's side
  and 1 - 0.0121 on the oil's, and calls those the pure phases. So the
  coverage is s measured between those two, 0 at the water's edge and 1 at
  the oil's: a pixel the crisp rim reads as water is water, the one pixel the
  rim crosses keeps its share, and the trace out in the open dish is no oil
  at all. The dye is still split at s itself: the oil's dye is the oil's
  wherever the solver put it, and handed to the water instead it would be
  summed into the water's absorbance, the murky rim 47z-1 took out (tried:
  dropcolour's water beside the drop fell from 0.2045 to 0.1582 of the
  lamp). So each liquid's colour comes from its share of the column, and
  only the light each one shows is weighted by the cover; the oil dye in the
  last tail of the band is simply not drawn, as the crisp rim does not draw
  it either. Measured in the lab (Classic, seed 1, 300 steps, 1024 px): the
  ring 102.6% of the open water (was 88.9%), the open water 49.5 levels
  (49.1 with this decode off), the rims' median rise 1 px with 97% of them
  kept (was 80%). That left a faint fringe of the oil's own colour a cell
  or two out, 52.7 levels against 48.5 at 5 px. Where Crisp Edges moved the
  read, the cover is now the pixel's own, from its distance to the half
  contour (crispCover, INTERFACE_WGSL says why), not this remap of the
  fraction at the moved point: the green 2 to 8 px out fell from 2.9-9.6
  levels to 1.3-1.4 (PLAN 19ak-31g). This remap still draws the soft band
  (Crisp Edges off), the defocus taps and the back plate.
*/
const OIL_PURE = 0.0121;
struct OilWholeC {
  whole: vec4f,
  c: f32,
};

struct OilMix {
  oil: vec4f,
  water: vec4f,
};

struct BodyDecode {
  lt: vec3f,
  through: vec3f,
  alpha: f32,
};

fn dyeTexelVal(t: texture_2d<f32>, p: vec2i, n: u32) -> vec4f {
  let c = clamp(p, vec2i(0), vec2i(i32(n) - 1));
  let v = textureLoad(t, c, 0);
  return v * v * DENSITY_SCALE;
}

// The oil's share of one texel (packed word 4, PLAN 47z-1b, 18l-2): read on every pixel before oil/water dye words.
fn oilFracTexelVal(p: vec2i, off: u32, n: u32) -> f32 {
  let c = clamp(p, vec2i(0), vec2i(i32(n) - 1));
  let k = off + ${OIL_PACK_WORDS}u * (u32(c.y) * n + u32(c.x));
  return clamp(unpack2x16unorm(oilDyeBuf[k + 4u]).x, 0.0, 1.0);
}

// The oil's dye and the water's dye of one texel, read only on mixed interface pixels.
fn oilMixTexelVal(p: vec2i, off: u32, n: u32) -> OilMix {
  let c = clamp(p, vec2i(0), vec2i(i32(n) - 1));
  let k = off + ${OIL_PACK_WORDS}u * (u32(c.y) * n + u32(c.x));
  let o = vec4f(unpack2x16float(oilDyeBuf[k]), unpack2x16float(oilDyeBuf[k + 1u]));
  let w = vec4f(unpack2x16float(oilDyeBuf[k + 2u]), unpack2x16float(oilDyeBuf[k + 3u]));
  return OilMix(o * o * DENSITY_SCALE, w * w * DENSITY_SCALE);
}

fn sampleBodiesWholeC(t: texture_2d<f32>, fuv: vec2f, off: u32, n: u32) -> OilWholeC {
  let q = fuv * f32(n) - 0.5;
  let i = vec2i(floor(q));
  let f = q - floor(q);
  let w00 = dyeTexelVal(t, i, n);
  let w10 = dyeTexelVal(t, i + vec2i(1, 0), n);
  let w01 = dyeTexelVal(t, i + vec2i(0, 1), n);
  let w11 = dyeTexelVal(t, i + vec2i(1, 1), n);
  let f00 = oilFracTexelVal(i, off, n);
  let f10 = oilFracTexelVal(i + vec2i(1, 0), off, n);
  let f01 = oilFracTexelVal(i + vec2i(0, 1), off, n);
  let f11 = oilFracTexelVal(i + vec2i(1, 1), off, n);
  let k00 = (1.0 - f.x) * (1.0 - f.y);
  let k10 = f.x * (1.0 - f.y);
  let k01 = (1.0 - f.x) * f.y;
  let k11 = f.x * f.y;
  let whole = w00 * k00 + w10 * k10 + w01 * k01 + w11 * k11;
  let c = f00 * k00 + f10 * k10 + f01 * k01 + f11 * k11;
  return OilWholeC(whole, c);
}

fn sampleBodiesMix(fuv: vec2f, off: u32, n: u32) -> OilMix {
  let q = fuv * f32(n) - 0.5;
  let i = vec2i(floor(q));
  let f = q - floor(q);
  let m00 = oilMixTexelVal(i, off, n);
  let m10 = oilMixTexelVal(i + vec2i(1, 0), off, n);
  let m01 = oilMixTexelVal(i + vec2i(0, 1), off, n);
  let m11 = oilMixTexelVal(i + vec2i(1, 1), off, n);
  let k00 = (1.0 - f.x) * (1.0 - f.y);
  let k10 = f.x * (1.0 - f.y);
  let k01 = (1.0 - f.x) * f.y;
  let k11 = f.x * f.y;
  let oil = m00.oil * k00 + m10.oil * k10 + m01.oil * k01 + m11.oil * k11;
  let water = m00.water * k00 + m10.water * k10 + m01.water * k01 + m11.water * k11;
  return OilMix(oil, water);
}

fn decodeBodyLiquid(d: vec4f) -> BodyDecode {
  if (d.a < 0.001 / DENSITY_SCALE) { return BodyDecode(vec3f(0.0), vec3f(1.0), 0.0); }
  let norm = 1.0 / d.a;
  let unit = exp(-d.rgb * norm);
  let lt = lightThrough(unit, d.a);
  let darkness = 1.0 - max(lt.r, max(lt.g, lt.b));
  let exposed = max(0.0, d.a - U.filmLevel) * U.filmGain;
  let m = clamp(U.macroOn, 0.0, 1.0);
  let body = clamp(U.colourBody, 0.0, 1.0);
  let depth = mix(mix(d.a * 2.8, exposed, U.exposure), exposed, m) * gapScale * (1.0 + 3.0 * body);
  var through = vec3f(1.0);
  if (U.lampGround > 0.001) { through = lampThrough(unit, depth); }
  let thickness = mix(mix(d.a * 2.8, exposed, U.exposure), exposed, m) * (1.0 + darkness * 1.7) * gapScale * (1.0 + 3.0 * body);
  let alpha = min(mix(0.95, 0.995, m), 1.0 - exp(-thickness));
  var ltBody = lt;
  if (body > 0.001) {
    let l = dot(lt, vec3f(0.299, 0.587, 0.114));
    ltBody = clamp(vec3f(l) + (lt - vec3f(l)) * (1.0 + 0.8 * body), vec3f(0.0), vec3f(1.0));
  }
  return BodyDecode(ltBody, through, alpha);
}

/*
  decodeFluidParts (plate.ts) calls this from one place, after both of its
  branches, not from each early return. That is not style. The display calls
  decodeFluidParts once per layer, and every call of a function is a copy of
  it in the compiled program, so this written at both returns was four copies
  of six bilinear reads (eight loads each) and three light decodes in the
  whole display. On software WebGPU (SwiftShader: the lab and Linux CI) that
  program crashed the GPU process while it was built (exit 11, a segfault;
  with the GPU watchdog off it still did): from #1064 every lab check that
  drew the whole display lost its device, Classic included, whose fields
  never take this branch (PLAN 47z-1f; \`npm run leandisplay\`, \`npm run glint\`).
  One call site and the defocus taps in a loop below are the same arithmetic
  in the same order (the lab's pictures are the same bytes), and the program
  is back under what SwiftShader builds. The whole display is also what a
  phone compiles behind the show (displayLean.ts), so its size is not only
  the lab's concern.
*/
fn decodeFluidBodies(t: texture_2d<f32>, fuv: vec2f, dof: f32, layer: i32, extra: vec4f) -> vec4f {
  let off = oilDyeBuf[u32(layer) * 2u];
  let n = oilDyeBuf[u32(layer) * 2u + 1u];
  var wc: OilWholeC;
  var r = 0.0;
  let taps = array<vec2f, 5>(vec2f(0.0), vec2f(1.0, 0.0), vec2f(-1.0, 0.0), vec2f(0.0, 1.0), vec2f(0.0, -1.0));
  if (dof < 0.02) {
    wc = sampleBodiesWholeC(t, fuv, off, n);
  } else {
    r = dof * 0.022 / (1.5 * U.camZoom);
    /*
      The five taps in a loop, not written out: the display is compiled
      whole, and a written-out tap is five copies of sampleBodiesWholeC's
      loads in it (see above for why its size matters). The sums run in the same order as the written-out ones,
      and the fifth is taken once at the end, so the picture is the same.
    */
    wc = OilWholeC(vec4f(0.0), 0.0);
    for (var j = 0; j < 5; j++) {
      let sj = sampleBodiesWholeC(t, fuv + taps[j] * r, off, n);
      wc.whole += sj.whole;
      wc.c += sj.c;
    }
    wc = OilWholeC(wc.whole * 0.2, wc.c * 0.2);
  }
  let whole = wc.whole + extra;
  let c = clamp(wc.c, 0.0, 1.0);
  if (c <= 0.001 || c >= 0.999) {
    let w = decodeBodyLiquid(whole);
    dyeThrough = w.through;
    return vec4f(w.lt, w.alpha);
  }
  var ow: OilMix;
  if (dof < 0.02) {
    ow = sampleBodiesMix(fuv, off, n);
  } else {
    ow = OilMix(vec4f(0.0), vec4f(0.0));
    for (var j = 0; j < 5; j++) {
      let mj = sampleBodiesMix(fuv + taps[j] * r, off, n);
      ow.oil += mj.oil;
      ow.water += mj.water;
    }
    ow = OilMix(ow.oil * 0.2, ow.water * 0.2);
  }
  // What the particles or the closeup's fine detail add (extra) is the water's, as it was when the water was the rest.
  let water = ow.water + extra;
  let oil = ow.oil;
  // Each liquid's dye at its own share of the column (c), as before; each
  // liquid's light at the cover the pixel shows (k, the note above).
  let oOut = decodeBodyLiquid(oil / c);
  let wOut = decodeBodyLiquid(water / (1.0 - c));
  var k = clamp((c - OIL_PURE) / (1.0 - 2.0 * OIL_PURE), 0.0, 1.0);
  // The front plate where Crisp Edges moved the read: the pixel's own cover
  // from its distance to the half contour (INTERFACE_WGSL, PLAN 19ak-31g).
  // Not through the defocus taps, which average the band on purpose. Faded
  // in with c: the cover is placed on view0's grid and c read on the dye's,
  // and where those differ a pixel can have a cover and almost no oil in its
  // column, whose dye (oil / c, a few 8-bit steps over a tiny c) is noise.
  if (layer == 0 && dof < 0.02) { k = mix(k, crispCover, crispShare * smoothstep(0.001, OIL_PURE, c)); }
  dyeThrough = mixLight(wOut.through, oOut.through, k);
  let aOut = k * oOut.alpha + (1.0 - k) * wOut.alpha;
  let lit = k * oOut.lt * oOut.alpha + (1.0 - k) * wOut.lt * wOut.alpha;
  return vec4f(select(vec3f(0.0), lit / max(aOut, 1e-4), aOut > 1e-4), aOut);
}
`;
