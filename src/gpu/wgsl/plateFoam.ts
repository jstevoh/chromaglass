/**
 * Foam Optics: the light a soap foam sends to a macro lens, drawn off the
 * foam's own surface (PLAN 47b-12; the surface is wgsl/foamSurface.ts's).
 *
 * What was reported, and what failed before. The owner's macro film of soap
 * foam (2026-11-28) against Foam Cells (dye in the cells) and Foam Light
 * (dye-free cells under dark field): both judged bad, "a cartoon vs. a
 * photograph". Both shaded a profile across each border by its distance to
 * the outline. The film is not shaded; it is lit, and every surface in it is
 * a lens or a mirror:
 *
 *   The cells are bubble caps: films a micrometre thick, domed by the gas's
 *   Laplace pressure, too thin to bend the light through them, so they look
 *   clear: the lamp's azure ground straight through (GROUND_RADIANCE) and
 *   what they mirror. A cap is a convex mirror, and the macro photographer's ring light round the lens
 *   comes back off it as a circle of dots (the film's concentric dotted
 *   rings), the glowing borders round it come back as bent streaks, and the
 *   film's thickness tints what it reflects by interference.
 *
 *   The borders are liquid. Where cells meet, the liquid's surface is a
 *   concave meniscus: an arc of the Plateau radius standing up to each
 *   bubble's wall, and none under the cap, which is the bubble's gas
 *   behind a film (a first build let the liquid climb inside each outline,
 *   and its bent light drew a broad neon band round every cell, the very
 *   tube the owner called a cartoon). Light coming up through that liquid
 *   leaves its tilted top bent by Snell's law, and under dark field only a bend that lands in the
 *   ring reaches the lens: a steep face past the critical angle sends nothing
 *   up (total internal reflection), the flat core bends too little, and
 *   between them each face lights two lines, the Rheinberg gels' two colours
 *   by how far it bends. The same liquid's top mirrors the ring as a hard
 *   white line where its slope is right.
 *
 * So, per pixel: the surface's signed distance s to the rounded outline and
 * its bubble's radius R (a B-spline through the grid, so the slope and the
 * curvature are smooth, with no corner at a grid line for a reflection to
 * show); from them the top's height and the liquid's thickness by the laws
 * above; then (1) the transmitted dark-field light through the liquid,
 * darkLight at the Snell bend (plateDarkField.ts, the same ring and gels as
 * Dark Field); (2) the reflection of a ring of RING_LEDS LEDs RING_POLAR off
 * the lens's axis, each LED a disc LED_RADIUS across, spread by how much the
 * surface's lean changes across the pixel (so a dot smaller than a pixel
 * keeps its energy and does not alias); (3) the lit foam round a cap,
 * mirrored by it: the transmitted light read where the reflected ray, walked
 * across the plate, meets the borders; and (4) the reflectance: a cap's
 * film's Airy reflectance at its thickness (the soap film's own table,
 * soapLut, linear light), draining from FILM_EDGE_NM at its foot to
 * FILM_APEX_NM at its top, and plain water's Fresnel (Schlick) on the
 * liquid.
 *
 * In linear light, without a clamp: the ring's reflection is far brighter
 * than the lamp's white, as it is in the film, and a float target (the lens
 * pass's scene) keeps it for the lens's bloom. Mixed with the plate drawn
 * under it by Foam Optics: 0 takes no branch and changes no pixel.
 *
 * Shortcuts, named. The reflected ray is walked once, a fixed reach for its
 * angle and the cap's height, not traced (screen-space reflection); the
 * camera looks straight down (a macro lens's field is a few degrees); the
 * film's thickness falls with height on the cap by a fixed law, where a real
 * film drains by its own flow and marginal regeneration (PLAN 47b-13 asks
 * for the film's thickness as a carried field).
 */
import { CAP_RISE, FOAM_HEADER, FOAM_MAGIC, FOAM_STRIDE } from './foamSurface';
import { SOAP_LUT_MAX_NM, SOAP_LUT_STEP_NM } from '../../lib/soapFilm';

/** The ring light: its LEDs' angle off the lens's axis seen from the foam (a ring 12 cm across at 15 cm), how many, and each LED's angular radius. */
export const RING_POLAR = 0.38;
export const RING_LEDS = 48;
export const LED_RADIUS = 0.012;
/** The ring's radiance against the lamp ground's white: water's 2% reflection of it is about once the white. */
export const RING_RADIANCE = 25;
/** The share of the ring's light its diffuser spreads evenly round it; the rest is in the LEDs' own spots. */
export const RING_DIFFUSE = 0.25;
/** The room's glow round the dish, lit by the dark-field ring's inner gel (the one nearest the lens's axis), as a grazing reflection sees it. */
export const WASH_RADIANCE = 0.35;
/** A cap's film thickness at its foot and at its top, nm (pale higher orders, as thick fresh films are). */
export const FILM_EDGE_NM = 1900;
export const FILM_APEX_NM = 1100;
/**
 * The macro lens's aperture as an angle on the foam's side (its numerical
 * aperture). A bubble film is shot at about 1:1 with a lens stopped to f/4 or
 * so, and at 1:1 the lens stands two focal lengths from the foam, not one: the
 * cone it takes from a point of the foam is half what its f-number says at
 * infinity (the bellows factor, working f-number N (1 + m) = f/8 at m = 1), a
 * half-angle of 1 / (2 N (1 + m)) = 1/16 rad. The first build (PLAN 47b-12)
 * took 0.12, the cone of f/4 focused far away, and that doubled cone caught
 * the ring's light from a band of the meniscus twice as wide: on the Mac's
 * film the walls drew as broad rose tubes where the owner's film has thin
 * azure lines (PLAN 47b-16). The dark-field ring sits just outside the cone,
 * so liquid bent by less than it is dark, a little more lights it from the
 * gels, and the steep wall past the gels' outer edge goes black again: the
 * border's thin double line, near its level middle, where DROP_NA (the
 * projector's wide lens close over a dish) draws a broad soft band.
 */
export const FOAM_NA = 0.0625;
/**
 * The lamp's ground seen straight through clear film: the inner gel's colour,
 * dim. A pure dark field (Dark Field's own) leaves unbent light black, and the
 * film is not black: its cells are clear azure glass, the photographer's
 * coloured back light seen through films too thin to bend it (the film's
 * structure read finds its cell interiors azure, hue 210, 63% of their
 * colour; structure-reads/ref-foam.json). So the
 * aperture's centre carries the inner gel at this radiance, against the
 * lamp's white, falling to nothing as the bend leaves it for the ring.
 *
 * How dim is measured, not chosen (PLAN 53-21, "darker cells"; the owner's
 * judging note 165 named it as still missing). Three frames of the owner's
 * film, in linear light: its cells are the dark 58% of the frame (the
 * structure read's border share is 0.42), so their middle is the frame's 29th
 * percentile, and that sits at 0.023, 0.034 and 0.009 of white, 0.022 on
 * average, under highlights at 0.85. Foam Light on the foam the app lays
 * (384² grid, the lab's picture, whose cells are nine tenths of the frame, so
 * their middle is its median) read 0.10 with this number at 0.22: four and a
 * half times the film's, a lit blue pane where the film has dark glass, and
 * the borders and the ring's reflections had that much less to stand against.
 * At 0.07 it reads 0.036, at 0.05 it reads 0.027, at 0.04 it reads 0.023. It
 * does not fall to nothing with the number, because the domes still bend a
 * little of the ring's light into the lens.
 *
 * 0.04 is the film's mean and is not what ships. At it the middle of a cell
 * draws at an 8-bit luma of 38, and `npm run foamoptics` counts a cell as lit
 * azure glass from 40 up: 21.6% of the frame counted against that check's bar
 * of 40%. That bar says the cells must still read as lit glass and not as
 * holes, and it is not this change's to move. At 0.05 the middle of a cell
 * draws at 42 and 66.6% of the frame counts; that is the darkest step measured
 * that keeps it, inside the film's own range and a fifth over its mean. Going
 * to the film's mean needs the owner's answer on that bar (PLAN 53-21c).
 *
 * The same check's lone bubble does not move with this number: the centre of
 * its dark wall sits 3.2 px from the plate's at 0.22 and 3.1 px at 0.05 on a
 * cloud session's software GPU (the line's bar is 3, and it is red there at
 * either value; PLAN 53-21d).
 */
export const GROUND_RADIANCE = 0.05;
/** Water's index, and its reflectance face on. */
export const N_FOAM = 1.333;
export const F0_WATER = 0.02;

const f = (v: number) => (Number.isInteger(v) ? `${v}.0` : `${v}`);

/**
 * CPU twin, the check's known answer: where the ring's reflection sits on a
 * round bubble, as a share of the bubble's radius from its centre. The cap is
 * Laplace's surface, a paraboloid on a disc, h = CAP_RISE (R^2 - r^2) / R
 * (wgsl/foamSurface.ts solves the same law on any outline), so its slope is
 * 2 CAP_RISE r / R; the ring at RING_POLAR off the axis is mirrored where the
 * normal leans half that, slope tan(RING_POLAR / 2).
 */
export function ringAt(): number {
  return Math.tan(RING_POLAR / 2) / (2 * CAP_RISE);
}

/* Built into the display after soapH and soapLut (plateThinFilm.ts), and before coversOver. */
export const FOAM_OPTICS_WGSL = /* wgsl */ `
const FOAM_MAGIC: f32 = ${f(FOAM_MAGIC)};
const FOAM_HEADER: u32 = ${FOAM_HEADER}u;
const FOAM_STRIDE: u32 = ${FOAM_STRIDE}u;
const CAP_RISE: f32 = ${f(CAP_RISE)};
const RING_POLAR: f32 = ${f(RING_POLAR)};
const RING_LEDS: f32 = ${f(RING_LEDS)};
const LED_RADIUS: f32 = ${f(LED_RADIUS)};
const RING_RADIANCE: f32 = ${f(RING_RADIANCE)};
const RING_DIFFUSE: f32 = ${f(RING_DIFFUSE)};
const WASH_RADIANCE: f32 = ${f(WASH_RADIANCE)};
const FILM_EDGE_NM: f32 = ${f(FILM_EDGE_NM)};
const FILM_APEX_NM: f32 = ${f(FILM_APEX_NM)};
const N_FOAM: f32 = ${f(N_FOAM)};
const F0_WATER: f32 = ${f(F0_WATER)};
const FOAM_NA: f32 = ${f(FOAM_NA)};
const GROUND_RADIANCE: f32 = ${f(GROUND_RADIANCE)};

fn foamOn() -> bool { return arrayLength(&soapH) > FOAM_HEADER && soapH[0] == FOAM_MAGIC; }
fn foamN() -> i32 { return i32(soapH[1]); }
fn foamCell(i: i32, j: i32, n: i32) -> vec3f {
  let k = FOAM_HEADER + FOAM_STRIDE * u32(clamp(j, 0, n - 1) * n + clamp(i, 0, n - 1));
  return vec3f(soapH[k], soapH[k + 1u], soapH[k + 2u]);
}

/* The surface at a point: s and its gradient; the cap's height, its gradient and its curvature's size (all in cells); the bubble's radius. */
struct FoamAt { s: f32, g: vec2f, h: f32, hg: vec2f, hk: f32, r: f32 };
fn foamWeights(t: f32) -> mat4x4f {
  let u = 1.0 - t;
  return mat4x4f(
    vec4f(u * u * u, 4.0 - 6.0 * t * t + 3.0 * t * t * t, 1.0 + 3.0 * t + 3.0 * t * t - 3.0 * t * t * t, t * t * t) / 6.0,
    vec4f(-u * u, 3.0 * t * t - 4.0 * t, -3.0 * t * t + 2.0 * t + 1.0, t * t) * 0.5,
    vec4f(u, 3.0 * t - 2.0, 1.0 - 3.0 * t, t),
    vec4f(0.0));
}
fn foamAt(fuv: vec2f, n: i32) -> FoamAt {
  let p = fuv * f32(n) - 0.5;
  let b = vec2i(floor(p));
  let wx = foamWeights(p.x - floor(p.x));
  let wy = foamWeights(p.y - floor(p.y));
  var s = 0.0; var g = vec2f(0.0); var h = 0.0; var hg = vec2f(0.0); var hxx = 0.0; var hyy = 0.0; var hxy = 0.0; var r = 0.0;
  for (var y = 0; y < 4; y++) {
    for (var x = 0; x < 4; x++) {
      let c = foamCell(b.x - 1 + x, b.y - 1 + y, n);
      let w0 = wx[0][x] * wy[0][y];
      let wdx = wx[1][x] * wy[0][y];
      let wdy = wx[0][x] * wy[1][y];
      s += w0 * c.x;
      g += vec2f(wdx, wdy) * c.x;
      h += w0 * c.z;
      hg += vec2f(wdx, wdy) * c.z;
      hxx += wx[2][x] * wy[0][y] * c.z;
      hyy += wx[0][x] * wy[2][y] * c.z;
      hxy += wx[1][x] * wy[1][y] * c.z;
      if (x >= 1 && x <= 2 && y >= 1 && y <= 2) { r = max(r, c.y); }
    }
  }
  return FoamAt(s, g, h, hg, sqrt(hxx * hxx + hyy * hyy + 2.0 * hxy * hxy), r);
}

/*
  A concave arc of radius l standing h high at x = 0 and level at x = l:
  height h (1 - sqrt(1 - w^2)), w = 1 - x / l; its slope (rising toward x = 0)
  and its slope's change along x.
*/
fn foamArc(x: f32, l: f32, h: f32) -> vec3f {
  let w = clamp(1.0 - x / max(l, 1e-3), 0.0, 1.0);
  let q = max(1.0 - w * w, 1e-3);
  let sq = sqrt(q);
  return vec3f(h * (1.0 - sq), h * w / (l * sq), h / (l * l * q * sq));
}

/* The liquid's thickness and its slope's size (cells per cell) at a surface point. */
fn foamLiquid(a: FoamAt, rv: f32) -> vec2f {
  let gs = length(a.g);
  if (a.s < 0.0) {
    let m = foamArc(-a.s, rv, rv);
    return vec2f(m.x, m.y * gs);
  }
  return vec2f(0.0);
}

/* Light up through the liquid, under the dark-field ring: the bend leaving its tilted top by Snell's law; past the critical angle none leaves. */
fn foamThrough(a: FoamAt, rv: f32) -> vec3f {
  let sl = foamLiquid(a, rv).y;
  let th = atan(sl);
  let sn = N_FOAM * sin(th);
  if (sn >= 1.0) { return vec3f(0.0); }
  let b = (asin(sn) - th) / FOAM_NA;
  return darkLight(b) + GROUND_RADIANCE * U.ringInner * (1.0 - smoothstep(0.5, 1.1, b));
}

fn foamLinear(c: vec3f) -> vec3f {
  let v = max(c, vec3f(0.0));
  return select(pow((v + 0.055) / 1.055, vec3f(2.4)), v / 12.92, v <= vec3f(0.04045));
}
fn foamEncode(c: vec3f) -> vec3f {
  let v = max(c, vec3f(0.0));
  return select(1.055 * pow(v, vec3f(1.0 / 2.4)) - 0.055, 12.92 * v, v <= vec3f(0.0031308));
}

/*
  The ring's LEDs seen along a reflected ray at polar angle rho and azimuth
  phi, each a disc of LED_RADIUS, the ray's direction spread by sp over the
  pixel: the three nearest LEDs, each blurred by the spread with its energy
  kept.
*/
fn foamRing(rho: f32, phi: f32, sp: f32) -> f32 {
  let e2 = LED_RADIUS * LED_RADIUS + sp * sp;
  let dp = rho - RING_POLAR;
  let step = 6.28318530718 / RING_LEDS;
  let k = round(phi / step);
  var sum = 0.0;
  for (var m = -1.0; m <= 1.0; m += 1.0) {
    let da = (phi - (k + m) * step) * sin(RING_POLAR);
    sum += exp(-(dp * dp + da * da) / (2.0 * e2));
  }
  let spots = sum * LED_RADIUS * LED_RADIUS / e2;
  // The diffuser's even glow: the LEDs' light spread round the ring, as wide as an LED and as bright on average as the spots.
  let even = exp(-dp * dp / (2.0 * e2)) * LED_RADIUS * sqrt(6.28318530718) / (step * sin(RING_POLAR)) * LED_RADIUS / sqrt(e2);
  return RING_RADIANCE * mix(spots, even, RING_DIFFUSE);
}

fn foamOver(c: vec3f, fuv: vec2f, pxUv: f32) -> vec3f {
  if (!foamOn()) { return c; }
  let n = foamN();
  let rv = soapH[2];
  let pxc = pxUv * f32(n);
  let a = foamAt(fuv, n);
  let gs = max(length(a.g), 1e-4);
  let dir = a.g / gs;

  // The top: the cap over a bubble (its own relaxed height, foamSurface.ts), the border's meniscus over the liquid.
  var z = 0.0; var zg = vec2f(0.0); var curv = 0.0;
  var film = 0.0;
  if (a.s > 0.0 && a.r > 0.0) {
    z = rv + a.h;
    zg = a.hg;
    curv = a.hk;
    film = mix(FILM_EDGE_NM, FILM_APEX_NM, pow(clamp(a.h / (CAP_RISE * max(a.r, 1.0)), 0.0, 1.0), 0.7));
  } else {
    let m = foamArc(-a.s, rv, rv);
    z = m.x;
    zg = dir * m.y;
    curv = m.z;
  }
  let lean = min(length(zg), 12.0);
  let thN = atan(lean);
  let cosI = cos(thN);
  let rho = 2.0 * thN;
  // The normal leans down the slope: its azimuth is against the height's gradient.
  let phi = atan2(-zg.y, -zg.x);
  let spread = 2.0 * curv * pxc / (1.0 + lean * lean);

  // What the surface mirrors: the ring, the room's gel glow at grazing angles, and the lit foam round it.
  let ringEnv = vec3f(foamRing(rho, phi, spread));
  var env = WASH_RADIANCE * U.ringInner * smoothstep(0.7, 1.5, rho);
  let reach = min(tan(min(rho, 1.45)), 4.0) * z;
  let q = fuv + vec2f(cos(phi), sin(phi)) * reach / f32(n);
  env += foamThrough(foamAt(q, n), rv);
  if (SPEC_OUT <= 0.5) { env += ringEnv; }

  // How much of it: the cap's film by its thickness, or bare water.
  var refl = vec3f(F0_WATER + (1.0 - F0_WATER) * pow(1.0 - cosI, 5.0));
  if (film > 0.0) {
    let count = ${Math.round(SOAP_LUT_MAX_NM / SOAP_LUT_STEP_NM) + 1}u;
    let cosT = sqrt(max(0.0, 1.0 - (1.0 - cosI * cosI) / (N_FOAM * N_FOAM)));
    let pos = min(film * cosT / SOAP_LUT_STEP, f32(count - 1u));
    let k = u32(pos);
    refl = mix(soapLut[k].rgb, soapLut[min(k + 1u, count - 1u)].rgb, pos - f32(k));
  }
  let lin = refl * env + (vec3f(1.0) - refl) * foamThrough(a, rv);
  let wFoam = clamp(U.foamOptics, 0.0, 1.0);
  if (SPEC_OUT > 0.5) {
    specAdd(refl * ringEnv * wFoam * U.mixLevel.y, 1.0);
  }
  return foamEncode(mix(foamLinear(c), lin, wFoam));
}
`;
