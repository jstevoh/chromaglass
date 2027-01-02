/**
 * Value noise, pigment granulation, paint cells, lacing and closeup detail
 * (PLAN 50e, moved verbatim from `../plate.ts`).
 */

/** Value noise, the pigment's speckle, and the satellite droplets. */
export const NOISE = /* wgsl */ `
// The two-component hash microDrops jitters its grid with.
fn hash22(p: vec2f) -> vec2f {
  var p3 = fract(vec3f(p.xyx) * vec3f(0.1031, 0.1030, 0.0973));
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.xx + p3.yz) * p3.zy);
}

fn hash12(p: vec2f) -> f32 {
  var p3 = fract(vec3f(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

fn vnoise(p: vec2f) -> f32 {
  let i = floor(p);
  let f = fract(p);
  let u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash12(i), hash12(i + vec2f(1.0, 0.0)), u.x),
             mix(hash12(i + vec2f(0.0, 1.0)), hash12(i + vec2f(1.0, 1.0)), u.x), u.y);
}

fn fbm3(p: vec2f) -> f32 {
  var a = 0.5;
  var sum = 0.0;
  // A parameter cannot be written to in WGSL, so the walk is its own var.
  var q = p;
  for (var i = 0; i < 3; i++) { sum += a * vnoise(q); q *= 2.07; a *= 0.5; }
  return sum * 1.14;   // ~0..1
}

/**
 * Pigment texture, painted on the liquid rather than on the glass.
 *
 * Heavy pigment does not stay in suspension: it separates into a fine speckle
 * that is part of why a filmed pour carries texture everywhere and not only at
 * its boundaries. The coordinates come from the solver, which carries them
 * along with the flow, so the speckle travels with the dye instead of swimming
 * under it. Two phases are blended because coordinates advected for long enough
 * stretch into streaks; see seedGrain in gpuFluid.ts.
 */
fn grainAt(p: vec2f) -> f32 {
  // Mostly one octave: an fbm puts its energy two octaves up, which lands the
  // speckle at a pixel or two and reads as video noise rather than as pigment.
  return vnoise(p) * 0.78 + vnoise(p * 2.13 + 11.7) * 0.22;
}

fn pigmentGrain(grainTex: texture_2d<f32>, fuv: vec2f) -> f32 {
  var a = fuv;
  var b = fuv;
  if (U.grainOn > 0.5) { let g = tex2(grainTex, fuv); a = g.rg; b = g.ba; }
  // Past 1x zoom, step the lattice up with the camera's magnification so
  // pigment speckle stays at screen scale instead of growing into coarse
  // cell-sized blobs at zoom 4 and over (PLAN 38h-9). Adjacent power-of-two
  // octaves crossfade on equal-power weights (cos^2 + sin^2 = 1) so variance
  // stays level and nothing pops or swims while zooming; at zoom <= 1 this
  // evaluates only the single base octave, identical to before.
  let oct = clamp(log2(max(U.camZoom, 1.0)), 0.0, 6.0);
  let k0 = floor(oct);
  let f = oct - k0;
  let s0 = U.grainScale * exp2(k0);
  let o0 = vec2f(k0 * 17.3, k0 * 29.7);
  let g0 = mix(grainAt(a * s0 + o0), grainAt(b * s0 + o0), U.grainMix) - 0.5;
  if (f < 0.001) { return g0; }
  let k1 = k0 + 1.0;
  let s1 = s0 * 2.0;
  let o1 = vec2f(k1 * 17.3, k1 * 29.7);
  let g1 = mix(grainAt(a * s1 + o1), grainAt(b * s1 + o1), U.grainMix) - 0.5;
  let t = f * f * (3.0 - 2.0 * f) * 1.5707963;
  return g0 * cos(t) + g1 * sin(t);
}

/*
  What the grain does to the colour's depth at a point, as a factor on the
  opacity the curve made: the grain is more or less pigment, so it scales the
  dye's optical depth, and an opacity a = 1 - exp(-t) with t times g is
  1 - (1 - a)^g. A thin wash takes the grain nearly in proportion; a body
  already near opaque hardly moves. Taken against the bare opacity (the
  dye's own, before the gooey curve) so the factor is the pigment's alone,
  and the curve, which is the meniscus, keeps deciding where the edge is.
*/
fn grainedDepth(bare: f32, grain: f32) -> f32 {
  let a = clamp(bare, 1e-4, 0.999);
  return (1.0 - pow(1.0 - a, grain)) / a;
}

/*
  The closeup lens's sunflower tap offset for layer 0 or 1 (PLAN 38q-2,
  38q-2e). Kept identical to decodeFluidParts in view.ts so the grain, lacing
  and paint cells average over the same disc and the same taps as the dye.
*/
fn closeLensOff(rUv: f32, taps: i32, i: i32) -> vec2f {
  let k = f32(i / 2);
  let a = k * 2.39996323;
  let pairs = 2.0 / f32(taps);
  return (1.0 - 2.0 * f32(i % 2)) * rUv * sqrt((k + 0.5) * pairs) * vec2f(cos(a), sin(a));
}

/*
  Pigment grain over the closeup lens's disc (PLAN 38q-2e).

  What the grain lets through is (1 - bare)^g, a convex curve in g, so
  averaging g itself across the disc under-transmits heavily on thick dye
  (keeping 0.35 of the light that should stay on the back plate, against 1.03
  when averaging what it lets through). Each tap therefore contributes
  (1 - bare)^g and this returns the effective grain with the same mean
  transmittance, so grainedDepth, more0/1 and lampGrain0/1 all share it. On
  the focal plane, at Depth 0, or outside the closeup (count <= 0), it runs
  one tap at the pixel and returns straight away with no extra reads.
*/
fn grainAtLens(grainTex: texture_2d<f32>, fuv: vec2f, bare: f32, lens: vec2f) -> f32 {
  let count = i32(lens.y + 0.5);
  let on = count > 0;
  let taps = max(count, 1);
  let a = clamp(bare, 1e-4, 0.999);
  let kept = 1.0 - a;
  var sum = 0.0;
  for (var i = 0; i < taps; i++) {
    var off = vec2f(0.0);
    if (on) { off = closeLensOff(lens.x, taps, i); }
    let g = max(0.0, 1.0 + U.granulation * pigmentGrain(grainTex, fuv + off) * 1.6);
    if (!on) { return g; }
    sum += pow(kept, g);
  }
  return max(0.0, log(max(sum / f32(taps), 1e-20)) / log(kept));
}

`;

/** The paint's cells, and the lacing that outlines every colour boundary. */
export const CELLS = /* wgsl */ `
struct Cell {
  core: f32,    // interior mask
  rim: f32,     // bright ring, negative just outside (the dark outline)
  id: f32,      // per-bubble random
  slope: vec2f, // 2D gradient of the cell's surface height
};

// Surface height across one cell, as a function of the signed distance to its
// edge: the film is thin over the sunken core and piles into a meniscus ridge
// at the rim. Differentiating this along the radial direction gives an exact
// normal — screen-space derivatives of the same field come out blocky, because
// they are evaluated per 2x2 quad over hard-edged masks.
fn cellHeight(d: f32, rimWidth: f32) -> f32 {
  let sunk = 1.0 - smoothstep(-rimWidth * 1.6, rimWidth * 0.1, d);
  let ridge = exp(-pow((d - rimWidth * 0.25) / (rimWidth * 1.2), 2.0));
  return ridge * 0.55 - sunk * 0.85;
}

// One generation of cells: born, carried along by the dye, dissolved again.
//
// Every cell in the 3x3 neighbourhood is evaluated against its own profile and
// the strongest wins per feature, so each one keeps a complete circular ring
// even where its neighbours crowd it. (Assigning each pixel to its nearest
// centre instead — a plain Voronoi — clips those rings along the cell
// boundaries and turns round cells into polygons.)
//
// Cross-fading two offsets of the *same* pattern would average two distance
// fields into mush, so instead each generation is its own pattern under a
// sin^2 envelope; two generations half a cycle apart sum to exactly 1, giving
// continuous cover with no ghosting and no reset pop.
fn cellField(p0: vec2f, flow: vec2f, seed: f32, period: f32, phase: f32, rimWidth: f32, clock: f32) -> Cell {
  // The clock the generations are timed on. The closeup's cells pass the
  // paint's own travel (the cell clock, lib/detailFlow.ts), so the slide
  // below is exactly as far as the dye went, however the frames and the
  // steps fell; the plate's cells, which only slide once the closeup is on,
  // keep the plate's clock and so breathe at 1x as they always have.
  let a = fract(clock / period + phase);
  var env = sin(3.14159265 * a);
  env *= env;

  let p = p0 - flow * (a * period);
  let ip = floor(p);
  let fp = fract(p);

  var core = 0.0;
  var bright = 0.0;
  var outline = 0.0;
  var id = 0.0;
  var bestW = -1.0;
  var bestD = 1.0;
  var bestDir = vec2f(1.0, 0.0);

  for (var j = -1; j <= 1; j++) {
    for (var i = -1; i <= 1; i++) {
      let g = vec2f(f32(i), f32(j));
      let h = hash22(ip + g + seed);
      let c = g + 0.5 + (h - 0.5) * 0.62;
      let r = 0.16 + h.x * 0.22;
      let delta = fp - c;
      let dist = length(delta);
      let d = dist - r;
      if (d > rimWidth * 3.5) { continue; }               // nowhere near this cell

      let cr = 1.0 - smoothstep(-rimWidth * 0.8, -rimWidth * 0.15, d);
      let br = 1.0 - smoothstep(rimWidth * 0.35, rimWidth * 1.15, abs(d));
      let ol = 1.0 - smoothstep(rimWidth * 0.5, rimWidth * 1.3, abs(d - rimWidth * 2.0));

      core = max(core, cr);
      bright = max(bright, br);
      outline = max(outline, ol);

      let w = max(cr, br);
      if (w > bestW) { bestW = w; bestD = d; bestDir = delta / max(dist, 1e-4); id = h.y; }
    }
  }

  // Slope only for the cell that owns this pixel — two profile evaluations
  // per generation instead of eighteen.
  let e = rimWidth * 0.35;
  let dh = (cellHeight(bestD + e, rimWidth) - cellHeight(bestD - e, rimWidth)) / (2.0 * e);

  // A bright ring covers the dark outline of whatever it overlaps.
  let rim = bright - outline * 0.7 * (1.0 - bright);
  return Cell(core * env, rim * env, id, bestDir * dh * env);
}

/**
 * Lacing: the pale hair-thin threads that outline every colour boundary in a
 * poured film. See the GLSL for the whole of why it is built this way — the
 * level line, the span, the walk and the curvature that sets the width.
 *
 * WGSL only allows the derivative builtins where every pixel of the quad is
 * still running, so the two widths this measures with fwidth are taken at
 * the top, above the early exits, and the caller masks the result rather than
 * branching around the call on a per-pixel test.
 */
fn lacing(color: vec3f, t: texture_2d<f32>, grainTex: texture_2d<f32>, fuv: vec2f, alpha: f32, amount: f32) -> vec3f {
  let e = 3.0 / U.logicalGrid;       // one solver cell, in fluid uv
  let cR = decodeFluid(t, fuv + vec2f( e, 0.0), 0.0, false);
  let cL = decodeFluid(t, fuv + vec2f(-e, 0.0), 0.0, false);
  let cT = decodeFluid(t, fuv + vec2f(0.0,  e), 0.0, false);
  let cB = decodeFluid(t, fuv + vec2f(0.0, -e), 0.0, false);
  // Which way is across the boundary: the principal axis of the colour
  // structure tensor, which keeps the sign a pair of lengths would lose.
  let dx = (cR.rgb - cL.rgb) * smoothstep(0.02, 0.2, min(cR.a, cL.a));
  let dy = (cT.rgb - cB.rgb) * smoothstep(0.02, 0.2, min(cT.a, cB.a));
  let jxx = dot(dx, dx);
  let jyy = dot(dy, dy);
  let jxy = dot(dx, dy);
  let jd = jxx - jyy;
  let gm = sqrt(0.5 * (jxx + jyy + sqrt(jd * jd + 4.0 * jxy * jxy)));
  let th = select(0.0, 0.5 * atan2(2.0 * jxy, jd), abs(jxy) + abs(jd) > 1e-9);
  let n = vec2f(cos(th), sin(th));              // across the boundary
  let tang = vec2f(-n.y, n.x);                  // along it
  var axis = (cR.rgb - cL.rgb) * n.x + (cT.rgb - cB.rgb) * n.y;
  let al = length(axis);
  axis /= max(al, 1e-4);                        // the max only bites on the way out, below
  // The axis, the colour along it and the two pixel widths are worked out here,
  // above every exit, because WGSL forbids fwidth once part of the quad has
  // returned: a derivative is read across all four pixels or not at all.
  let fC = dot(color, axis);
  let px = max(fwidth(fuv.x), fwidth(fuv.y)) + 1e-6;
  let fwC = fwidth(fC);
  if (gm < 0.004) { return color; }
  if (al < 1e-4) { return color; }
  // The whole colour change across the boundary, not the change per cell.
  let fAhead = decodeFluid(t, fuv + n * e * 4.0, 0.0, false);
  let fBack  = decodeFluid(t, fuv - n * e * 4.0, 0.0, false);
  let span = abs(dot(fAhead.rgb - fBack.rgb, axis)) * smoothstep(0.02, 0.2, min(fAhead.a, fBack.a));
  let band = smoothstep(0.05, 0.3, span) * smoothstep(0.08, 0.20, al);
  if (band < 0.004) { return color; }
  // Whether the boundary here is folding or being drawn out, from its own
  // curvature rather than from the velocity field.
  let t2 = e * 2.0;
  let bend = abs(dot(decodeFluid(t, fuv + tang * t2, 0.0, false).rgb, axis)
               + dot(decodeFluid(t, fuv - tang * t2, 0.0, false).rgb, axis)
               - 2.0 * fC) / max(al, 1e-3);
  let fold = max(smoothstep(0.15, 1.6, bend), 0.4);                  // 1 curling, 0.4 straight
  // One thread, at the middle of the change — walked out along the normal
  // until the colour stops changing at a boundary's rate, stopping on a
  // fractional step so the thread has no stair-steps in it.
  var fP = fC;
  var fM = fC;
  let stepRate = al * 0.35;                     // still changing at a boundary's rate
  var goP = true;
  var goM = true;
  var prevP = color;
  var prevM = color;
  for (var i = 1; i <= 5; i++) {
    let o = n * e * 2.0 * f32(i);
    if (goP) {
      let cp = decodeFluid(t, fuv + o, 0.0, false).rgb;
      let d = length(cp - prevP);
      if (d < stepRate) { fP = mix(fP, dot(cp, axis), d / max(stepRate, 1e-5)); goP = false; }
      else { fP = dot(cp, axis); prevP = cp; }
    }
    if (goM) {
      let cm = decodeFluid(t, fuv - o, 0.0, false).rgb;
      let d = length(cm - prevM);
      if (d < stepRate) { fM = mix(fM, dot(cm, axis), d / max(stepRate, 1e-5)); goM = false; }
      else { fM = dot(cm, axis); prevM = cm; }
    }
  }
  let reach = abs(fP - fM);                     // the whole change, in colour
  if (reach < 0.02) { return color; }
  // The level to draw at: the middle of that change, jittered toward the
  // brighter side rather than along n, in the grain's carried coordinates (PLAN 38u-9).
  var a = fuv;
  var b = fuv;
  if (textureDimensions(grainTex).x > 1u) { let g = tex2(grainTex, fuv); a = g.rg; b = g.ba; }
  let ls = U.logicalGrid * 0.16;
  let toward = clamp(dot(axis, vec3f(0.299, 0.587, 0.114)) * 8.0, -1.0, 1.0);
  let mid = 0.5 * (fP + fM) + (mix(fbm3(a * ls), fbm3(b * ls), U.grainMix) - 0.5) * 0.14 * reach * toward;
  let lvl = abs(fC - mid);
  // A thread is a few pixels wide on a rim and on a fifty-cell ramp alike, so
  // the width is set in pixels and only then capped by the change.
  let perPixel = al * px / e;                   // colour change per screen pixel
  let wide = min(max(mix(1.6, 4.5, fold) * perPixel, fwC * 0.75),
                 mix(0.10, 0.30, fold) * reach);
  let line = 1.0 - smoothstep(0.0, wide, lvl);
  let thread = line * band * mix(0.55, 1.0, fold);
  let pale = mix(vec3f(1.0), color, 0.18) * mix(0.85, 1.2, fold);
  return mix(color, pale, clamp(thread * amount, 0.0, 1.0) * smoothstep(0.02, 0.16, alpha));
}
`;

/** The closeup: the silhouette warp, the defocus, and the paint's own detail. */
export const MACRO = /* wgsl */ `
/*
  The closeup reads the plate where the camera points and nowhere else.

  It used to read it through a warp (Edge Detail, macroEdge): two octaves of
  value noise, drifting on the clock and swelling on the beat, moved every
  sample by up to a cell so that "bicubic-smooth silhouettes gain sub-cell
  structure". Reported by the owner in the closeup (2026-11-13): "the drops in
  macro still have jagged edges". At this scale a pool's edge is the smoothest
  thing on the plate: interfacial tension pulls out any bump shorter than the
  capillary length (2.7 mm for water in air, a few millimetres for oil in
  water), and a closeup frame is a centimetre or two across. A ragged edge is
  real only where something made it: a pinned contact line, a finger of a less
  viscous liquid (Saffman–Taylor), a dewetting film. Each of those is the
  solver's to produce and the camera's to find. The warp also crawled with
  the clock on a plate that was not moving (npm run stillcloseup, line 1:
  on a still plate of hard-edged discs 0.12% to 0.38% of the frame's mean
  changed in ten seconds, 0 now), which is
  motion the solver never made. So it is gone, and the setting with it: there
  is no physical quantity for a dial to scale here (PLAN 47a-7, 38u-1).
*/

/*
  How far a structure of this size on the plate (in plate widths) is
  resolved at the zoom the camera is at: 0 while it is too small on screen to
  see, 1 once it spans the given fraction of the frame. The frame shows 1/1.5
  of the plate at 1x (see the exposure in LiquidVisualizer).

  So the closeup is a microscope pushing in, not a filter: reported, the
  cells were all there at full strength the moment the zoom left 1x. Now the
  paint comes closer first, then the coarse cells break out of it, then the
  fine cells between them and the lacing, each as it grows big enough to see.
*/
fn resolved(size: f32, lo: f32, hi: f32) -> f32 {
  return smoothstep(lo, hi, size * 1.5 * max(U.camZoom, 1.0));
}

// Decode an already-fetched texel — the defocused path doesn't need bicubic
// filtering or a gooey blur, so it costs 5 plain fetches instead of 5 decodes.
fn decodeFluidRaw(raw: vec4f) -> vec4f {
  dyeThrough = vec3f(1.0);
  let totalDensity = decodeDensity(raw.a);
  if (totalDensity < 0.001 / DENSITY_SCALE) { return vec4f(0.0); }
  let norm = 1.0 / totalDensity;
  let unit = exp(-vec3f(decodeDensity(raw.r), decodeDensity(raw.g), decodeDensity(raw.b)) * norm);
  let c = lightThrough(unit, totalDensity);
  let darkness = 1.0 - max(c.r, max(c.g, c.b));
  let amount = mix(totalDensity * 2.8, max(0.0, totalDensity - U.filmLevel) * U.filmGain, clamp(U.macroOn, 0.0, 1.0));
  if (U.lampGround > 0.001 || U.glow > 0.001 || U.uvLamp > 0.001 || U.inkWater > 0.001 || U.edgeLamp > 0.001) { dyeThrough = lampThrough(unit, amount * gapScale); }
  let thickness = amount * (1.0 + darkness * 1.7) * gapScale;
  return vec4f(c, min(mix(0.95, 0.995, clamp(U.macroOn, 0.0, 1.0)), 1.0 - exp(-thickness)));
}

// 5-tap defocus. The blur radius is constant in screen space, so the
// out-of-focus surround holds still as the camera zooms.
fn decodeFluidDof(t: texture_2d<f32>, fuv: vec2f, blurFluid: f32, useBlur: bool, dof: f32) -> vec4f {
  if (dof < 0.02) { return decodeFluid(t, fuv, blurFluid, useBlur); }
  let r = dof * 0.022 / (1.5 * U.camZoom);
  let raw = (tex2(t, fuv)
           + tex2(t, fuv + vec2f(r, 0.0)) + tex2(t, fuv - vec2f(r, 0.0))
           + tex2(t, fuv + vec2f(0.0, r)) + tex2(t, fuv - vec2f(0.0, r))) * 0.2;
  return decodeFluidRaw(raw);
}

// Paint cells, lacing and relief lighting for one layer's decoded dye.
//   grad  — silhouette/interface gradient strength, 0..1
//   dof   — defocus at this pixel, 0..1 (detail dissolves out of focus)
// Returns shaded colour in .rgb and a corrected opacity in .a.
//
// Control flow here is uniform (branches test uniforms only, masks do the
// per-pixel work) because the relief pass takes screen-space derivatives of
// the height field, which are undefined inside divergent branches.
fn macroDetail(colIn: vec3f, alpha: f32, grainTex: texture_2d<f32>, fuv: vec2f, flow: vec2f, gridNormal: vec3f, grad: f32, dof: f32, lapK: f32, lens: vec2f) -> vec4f {
  var col = colIn;
  let focus = 1.0 - dof * 0.85;
  let paint = smoothstep(0.02, 0.20, alpha);
  let count = i32(lens.y + 0.5);
  let on = count > 0;
  let taps = max(count, 1);
  let inv = 1.0 / f32(taps);

  // ── Packed cells and lacing, averaged over the closeup lens's disc (PLAN 38q-2e) ──
  // Both share one loop and one grainTex fetch per tap so the cell functions
  // are not duplicated and the relief below stays outside the loop, evaluated
  // once per pixel from the disc-averaged masks and slope. When count <= 0
  // (focal plane, Depth 0, or outside the closeup) the loop breaks after tap 0
  // with no extra texture reads and no gamma round-trip.
  var core = 0.0; var fineCore = 0.0; var k = 0.0; var seeWall = 0.0; var lace = 0.0;
  var cellSlope = vec2f(0.0);
  var singleA = alpha;
  if (U.macroCells > 0.005 || U.macroLacing > 0.005) {
    let hasGrain = textureDimensions(grainTex).x > 1u;
    let freq = U.logicalGrid / max(0.15, U.macroCellScale * 8.0);
    // Each generation as it resolves (see resolved): at the default Cell
    // Size the coarse cells break out from about 2.5x to 5x, the fine ones
    // from about 6x to 12x. Bigger cells show sooner, smaller ones later.
    let cell = 1.0 / freq;
    let seeCoarse = resolved(cell, 0.078, 0.156);
    let seeFine = resolved(cell / 2.9, 0.065, 0.13);
    // A cell's wall, from sunken core to ridge, is about 0.4 of the cell
    // (cellHeight: 1.6 + 1.2 rim widths); the relief's dark ring is resolved
    // when the wall is, after the cell itself.
    seeWall = resolved(cell * 0.4, 0.078, 0.156);
    let clumpA = smoothstep(0.04, 0.26, alpha);
    var flowDir = vec2f(1.0, 0.0);
    if (length(flow) > 1e-5) { flowDir = normalize(flow); }
    let flowNrm = vec2f(-flowDir.y, flowDir.x);
    let edgeMask = (0.35 + 0.65 * smoothstep(0.08, 0.45, grad)) * smoothstep(0.04, 0.2, alpha);
    // Filaments a fraction of a cell wide: they come through last.
    let laceZoom = smoothstep(4.0, 9.0, U.camZoom);

    var colLin = vec3f(0.0);
    var singleCol = colIn;
    var alphaSum = 0.0;
    var coreSum = 0.0; var fineCoreSum = 0.0; var kSum = 0.0; var laceSum = 0.0;
    var cellSlopeSum = vec2f(0.0);
    for (var i = 0; i < taps; i++) {
      var cuv = fuv;
      if (on) { cuv = fuv + closeLensOff(lens.x, taps, i); }
      var cTap = colIn;
      var ga = cuv; var gb = cuv;
      if (hasGrain) { let g = tex2(grainTex, cuv); ga = g.rg; gb = g.ba; }
      var coreTap = 0.0; var fineCoreTap = 0.0; var kTap = 0.0; var laceTap = 0.0;
      var slopeTap = vec2f(0.0);

      if (U.macroCells > 0.005) {
        let p = cuv * freq;
        let f = flow * freq;
        // Cells cluster in patches carried with the paint's coordinates (PLAN 38u-9).
        let clumping = clumpA * smoothstep(0.26, 0.60, mix(fbm3(ga * 8.0), fbm3(gb * 8.0), U.grainMix));
        kTap = U.macroCells * focus * clumping * seeCoarse;

        // Coarse cells: two generations, half a cycle apart
        let g0 = cellField(p, f, 0.0, 3.2, 0.0, 0.13, U.cellClock);
        let g1 = cellField(p, f, 17.0, 3.2, 0.5, 0.13, U.cellClock);
        // Union, not sum: adding two generations' masks welds their circles into
        // compound blobs, while taking the stronger of the two keeps every cell
        // round as it fades in over the one it replaces.
        coreTap = max(g0.core, g1.core);
        let rimTap = max(g0.rim, g1.rim);
        let idTap = select(g1.id, g0.id, g0.core > g1.core);

        // Fine cells crowd into the gaps between the big ones, as they do in a
        // real pour, and read as the grain of the film rather than as bubbles.
        let h0 = cellField(p * 2.9 + 11.3, f * 2.9, 41.0, 2.1, 0.0, 0.16, U.cellClock);
        let h1 = cellField(p * 2.9 + 11.3, f * 2.9, 63.0, 2.1, 0.5, 0.16, U.cellClock);
        // The fine cells crowd the gaps the coarse ones leave, once those are there.
        let gap = clamp(1.0 - coreTap * 1.6 * seeCoarse, 0.0, 1.0);
        // Everything below scales by k, which is whole by the time these begin
        // to resolve (the fine cells are 2.9 times smaller).
        fineCoreTap = max(h0.core, h1.core) * gap * seeFine;
        let fineRimTap = max(h0.rim, h1.rim) * gap * seeFine;
        slopeTap = (g0.slope + g1.slope) + (h0.slope + h1.slope) * 0.55 * gap * seeFine;

        let ring = mix(cTap, vec3f(1.0, 0.94, 0.74), 0.55) * (1.25 + idTap * 0.6);
        // Cell cores are fluid lenses, not black holes! Instead of darkening them,
        // we make them slightly deeper and richer in color, while preserving the
        // specular rim. They act like oil bubbles revealing the paint underneath.
        let coreLens = mix(cTap, cTap * vec3f(0.8, 0.9, 1.2), 0.5);
        cTap = mix(cTap, coreLens, clamp(coreTap + fineCoreTap * 0.55, 0.0, 1.0) * min(1.0, kTap * 1.6));
        cTap += ring * clamp(rimTap * 1.1 + fineRimTap * 0.5, -0.5, 2.0) * kTap;
      }

      // ── Lacing — thin dark filaments carried with the flow (PLAN 38u-9) ──
      if (U.macroLacing > 0.005) {
        let qa = vec2f(dot(ga, flowDir) * U.logicalGrid * 0.35, dot(ga, flowNrm) * U.logicalGrid * 3.2);
        let qb = vec2f(dot(gb, flowDir) * U.logicalGrid * 0.35, dot(gb, flowNrm) * U.logicalGrid * 3.2);
        let n = mix(fbm3(qa), fbm3(qb), U.grainMix) - 0.5;
        let line = 1.0 - smoothstep(0.0, 0.055, abs(n));
        laceTap = line * edgeMask * U.macroLacing * focus * laceZoom;
        cTap = mix(cTap, cTap * 0.04, laceTap);
      }

      // Ink pooled in a cell core is opaque — let it read as true black rather
      // than as the lit ground showing through.
      let aTap = clamp(alpha + clamp(coreTap * kTap, 0.0, 1.0) * 0.5 * paint, 0.0, 1.0);
      if (!on) {
        singleCol = cTap;
        singleA = aTap;
        core = coreTap; fineCore = fineCoreTap; k = kTap; lace = laceTap; cellSlope = slopeTap;
        break;
      }
      // Average in linear light before clamping at white so bright cell rims keep their energy.
      colLin += pow(max(cTap, vec3f(0.0)), vec3f(2.2));
      alphaSum += aTap;
      coreSum += coreTap;
      fineCoreSum += fineCoreTap;
      kSum += kTap;
      laceSum += laceTap;
      cellSlopeSum += slopeTap;
    }
    if (on) {
      col = pow(colLin * inv, vec3f(1.0 / 2.2));
      singleA = alphaSum * inv;
      core = coreSum * inv;
      fineCore = fineCoreSum * inv;
      k = kSum * inv;
      lace = laceSum * inv;
      cellSlope = cellSlopeSum * inv;
    } else {
      col = singleCol;
    }
  }

  // ── Relief ──────────────────────────────────────────────────────
  /*
    The surface's slope from two scales: the field's own (the solver-grid
    normal, steepened by Glossiness as the plate's is), and the meniscus of
    every cell (analytic, from each cell's radial slope) with grooves where
    the lacing cuts in, at the weight they always had, times Macro Relief.
    Lit from beneath, as the closeup's camera sees a plate on a light box
    (PLAN 38h-2): the relief is the share of the light that slope leaves in
    the lens (edgePass, the camera's fill), so a steep cell wall or groove
    is a dark ring and a level top is the plate; the field keeps its own
    slope here, and the dome a bead has is the beads' block's.
    A cell's wall is as steep at 4x as at 14x; what the zoom changes is
    whether the camera resolves it. So the wall's full slope goes through
    the lens and its dark ring is faded in as the wall is resolved (k
    times seeWall), not its slope scaled by k (npm run microscope).
  */
  if (U.macroRelief > 0.005) {
    let r3 = U.macroRelief;
    let field = gridNormal.xy / max(gridNormal.z, 1e-3) - vec2f(0.0, lace * 0.6) * r3 * 2.2;
    let nC = normalize(vec3f(field - cellSlope * 1.6 * r3 * 2.2, 1.0));
    let throughRaw = mix(edgePass(dyeBend(normalize(vec3f(field, 1.0))), 1.0), edgePass(dyeBend(nC), 1.0), clamp(k * seeWall, 0.0, 1.0));
    // Under Dark Field on the derived path, phaseChem lights the bend with the
    // ring directly; easing bright field's light-box attenuation out keeps the
    // steep walls lit instead of pre-darkened (PLAN 47b-5).
    let through = mix(throughRaw, 1.0, select(0.0, U.darkField, U.derivedOn > 0.5 && U.cameraOn <= 1));
    // Recessed cores and grooves sit in their own shadow.
    let ao = 1.0 - clamp(core * k * 0.55 + fineCore * k * 0.25 + lace * 0.4, 0.0, 1.0) * 0.45;
    col *= mix(1.0, through * ao, r3 * paint) * mix(1.0, camShadow(lapK, r3), paint);
  }

  /*
    No "dome shading" (PLAN 38u-2). Until 2026-11-13 Depth / Focus also
    multiplied the colour by 0.74 where the dye was thin and by 1.16 where it
    was thick, to make a pool's middle read as a lit belly. A plate on a
    lamp does the opposite: more dye in the path passes less light
    (Beer–Lambert, which the decode above has already applied once), and no
    thickness of dye passes more than the lamp gave it. A pool's depth is
    in the picture twice already, as its colour's depth and as the relief's
    shadowgraph of its curvature just above.
  */

  return vec4f(col, singleA);
}
`;
