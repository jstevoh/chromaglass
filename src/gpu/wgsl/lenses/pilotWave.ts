/**
 * Physics Lens 6, Pilot Wave, rebuilt on real walking droplets (PLAN 34a-22-pilotwave).
 *
 * What it was. `pilot-wave` in wgsl/physicsCartridges.ts (kept there, out of
 * use) drew its droplets in the shader: a handful of points sent round by
 * `sin` of the clock, each with a Bessel-like ring of ripples painted about
 * it, lit by a light that rose with the bass. Nothing bounced, nothing rode
 * anything, and the liquid under it never knew.
 *
 * What it is now. Couder and Fort's experiment (2005): a dish of silicone
 * oil shaken just too weakly to stand up in waves of its own. A drop of the
 * same oil laid on it does not merge; it bounces on a film of air, each
 * landing leaves a standing wave that takes a while to die, and the drop is
 * pushed by the slope of the waves it left before. It walks, riding its own
 * past. The wave and the drops are simulated (gpu/faraday.ts,
 * gpu/walkers.ts, and the numbers in lib/walkers.ts). This file only draws
 * them, from the surface and the drops' places.
 *
 * How it is lit. The waves are about a twentieth of a millimetre high and
 * ten across, slopes of one or two in a hundred, which no lamp at the side
 * would show. The laboratories that photograph walkers look straight down
 * and light straight down too, through a half-silvered mirror, so that the
 * surface itself is the mirror: a slope s turns the reflected ray by 2 s,
 * and a lamp a few hundredths of a radian off the axis shows exactly the
 * slopes that face it. Three such lamps in a ring, each behind a gel of its
 * own colour, give every wave a side of each colour. That is how the
 * published colour photographs of walkers are made, and it is what this
 * lens computes: the ray straight down, mirrored in the real slope, and the
 * lamp it then points at, by Fresnel's law for the oil (3% at index 1.40).
 *
 *   The lamps are soft: a core PILOT_LAMP_SOFT radians wide with a faint
 *   skirt far wider, which is the light the gel and the mirror scatter, and
 *   is why a level surface is dim rather than black.
 *
 *   The body is the dye. The dish's floor is black, so that the 3% shows,
 *   and the dye is a pigment hanging in clear oil over it: by the first
 *   order of a scattering layer, what comes back is S / (K + S) of the
 *   light that the layer stops, 1 - exp(-2 (K + S)), with K what the dye
 *   absorbs in each band and S what it scatters. No dye, no light back.
 *
 *   A drop is a clear ball resting on the surface, and its light is traced:
 *   into the ball and out by Snell's law, down to the liquid below, back off
 *   the liquid's real slope there, and through the ball again if it lies in
 *   the way. The ball is a strong lens, so the waves and colours under it
 *   come out turned over, and toward its rim Fresnel turns the light away
 *   and the ball closes in a dark line. Nothing of it is painted.
 *
 * What it does not read, on purpose: the clock, the sound, its own last
 * frame, or noise (`npm run lensreal` holds that). With no drops this frame
 * (the Shaker off, or the pass still building) the surface is drawn alone.
 *
 * The dial. Parameter 0 lifts the waves' slopes this many times their real
 * size. Lens Detail scales it; its middle is the liquid as it is.
 *
 * Shortcuts, each in the plan to be replaced: the ball is drawn at the
 * height it rests at and not through its bounce (34a-22-pilotwave-a), it is
 * a perfect sphere (a landing flattens a real one by a few hundredths), and
 * it casts no focused spot of lamplight on the pigment under it
 * (34a-22-pilotwave-b).
 */
import type { BuiltInPhysicsCartridge } from '../physicsCartridges';
import { LENS_SURFACE_WGSL } from '../lensSurface';
import { WALKER_INDEX } from '../../../lib/walkers';

const f = (v: number) => {
  const s = v.toPrecision(9);
  return /[.e]/.test(s) ? s : `${s}.0`;
};

/** How far off the straight-down axis each lamp stands, in radians: a wave's slope of half this shows the lamp whole. */
export const PILOT_LAMP_TILT = 0.06;
/** The softness of a lamp's core, in radians (the spread of a Gaussian). */
export const PILOT_LAMP_SOFT = 0.018;
/** The skirt's spread, in radians, and its radiance as a share of the core's. */
export const PILOT_SKIRT = { soft: 0.5, share: 0.006 };
/** The bearings of the three lamps in the room (radians, from the right round toward the bottom of the picture) and their gels. */
export const PILOT_LAMPS = [
  { bearing: -Math.PI / 2, gel: [1, 0.5, 0.1] },
  { bearing: Math.PI / 6, gel: [0.95, 0.1, 0.55] },
  { bearing: 5 * Math.PI / 6, gel: [0.06, 0.42, 1] },
] as const;
/** What a drop or a wave that mirrors a lamp's middle sends back, where white paper under the same lamps is 1. */
export const PILOT_GLINT = 0.95;
/**
 * The dye as a pigment: what it scatters for each unit of its density, and how many times more it absorbs than the same
 * dye does on the plain plate, where the lamp comes up through it. Seen by what it sends back, a dye has to stop most of
 * a band in one layer to have a colour: at the plate's own strength teal came back three parts white, at this one a seventh.
 */
export const PILOT_PIGMENT_SCATTER = 0.3;
export const PILOT_PIGMENT_ABSORB = 3;
/** The light falling on the pigment, where white paper in it is 1. The lamps light it as evenly as the whole dish. */
export const PILOT_BODY_LIGHT = 0.6;

const F0 = ((WALKER_INDEX - 1) / (WALKER_INDEX + 1)) ** 2;

/** The lens's own source, without the modules it is built on: what `npm run lensreal` searches for a clock or a sound. */
export const PILOT_WAVE_BODY_WGSL = /* wgsl */ `
const PILOT_INDEX: f32 = ${f(WALKER_INDEX)};
const PILOT_RADIANCE: f32 = ${f(PILOT_GLINT / F0)};
const PILOT_LAMP_SOFT: f32 = ${f(PILOT_LAMP_SOFT)};
const PILOT_SKIRT_SOFT: f32 = ${f(PILOT_SKIRT.soft)};
const PILOT_SKIRT_SHARE: f32 = ${f(PILOT_SKIRT.share)};
const PILOT_SCATTER: f32 = ${f(PILOT_PIGMENT_SCATTER)};
const PILOT_ABSORB: f32 = ${f(PILOT_PIGMENT_ABSORB)};
const PILOT_BODY_LIGHT: f32 = ${f(PILOT_BODY_LIGHT)};
// Each lamp's place on the ring (radians off the axis, in the room: x right, y down the picture), and its gel.
const PILOT_AT = array<vec2f, 3>(${PILOT_LAMPS.map((l) => `vec2f(${f(PILOT_LAMP_TILT * Math.cos(l.bearing))}, ${f(PILOT_LAMP_TILT * Math.sin(l.bearing))})`).join(', ')});
const PILOT_GEL = array<vec3f, 3>(${PILOT_LAMPS.map((l) => `vec3f(${l.gel.map(f).join(', ')})`).join(', ')});

/*
  The light a ray finds that leaves the dish in the direction d (the plate's frame, z up). 'turn' is how far, in radians,
  that direction swings across one pixel: a pixel takes the mean over its swing, which widens a Gaussian lamp and dims it
  by as much as it widens.
*/
fn pilotLamps(d: vec3f, turn: f32) -> vec3f {
  if (d.z <= 0.0) { return vec3f(0.0); }
  let t = lensRoom(d.xy);
  let core = PILOT_LAMP_SOFT * PILOT_LAMP_SOFT;
  let skirt = PILOT_SKIRT_SOFT * PILOT_SKIRT_SOFT;
  let swing = turn * turn / 12.0;
  var sum = vec3f(0.0);
  for (var i = 0; i < 3; i++) {
    let o = t - PILOT_AT[i];
    let q = dot(o, o);
    sum += PILOT_GEL[i] * (core / (core + swing) * exp(-0.5 * q / (core + swing)) + PILOT_SKIRT_SHARE * exp(-0.5 * q / (skirt + swing)));
  }
  return sum * PILOT_RADIANCE;
}

// The dye as a pigment hanging in clear oil over a black floor: the light the layer stops, and the share of it that is scattered.
fn pilotBody(fuv: vec2f, c: LensCell) -> vec3f {
  let deep = LENS_DYE_NAT * max(c.liquid, 0.0) / LENS_REST_M;
  let dye = lensDye(fuv);
  let s = PILOT_SCATTER * max(dye.a, 0.0) * deep;
  let k = PILOT_ABSORB * max(dye.rgb, vec3f(0.0)) * deep;
  return PILOT_BODY_LIGHT * s / max(k + s, vec3f(1e-6)) * (1.0 - exp(-2.0 * (k + s)));
}

// Into a clear ball of radius 1 about the origin at e, across it and out: where it leaves, which way, and how much is left.
struct PilotRay { at: vec3f, dir: vec3f, left: f32 }
fn pilotBall(e: vec3f, d: vec3f) -> PilotRay {
  let into = optRefract(d, e, 1.0, PILOT_INDEX).xyz;
  let out = e - 2.0 * dot(e, into) * into;
  let once = 1.0 - optFresnel(-dot(d, e), 1.0, PILOT_INDEX);
  // The way out meets the ball at the angle the way in left it, so it loses the same share (Stokes), and never turns back whole.
  return PilotRay(out, optRefract(into, out, PILOT_INDEX, 1.0).xyz, once * once);
}

// What the eye sees looking straight down on a drop, 'o' from its middle in radii ('right' is a plate uv for one radius).
fn pilotDrop(o: vec2f, middle: vec2f, right: f32, lift: f32, pixel: f32) -> vec3f {
  let e = vec3f(o, sqrt(max(1.0 - dot(o, o), 1e-6)));
  let down = vec3f(0.0, 0.0, -1.0);
  // Its own gloss: a ball of this size turns the mirror by 2 pixel / (R cos) across a pixel.
  let gloss = optFresnel(e.z, 1.0, PILOT_INDEX) * pilotLamps(reflect(down, e), 2.0 * pixel / e.z);
  let through = pilotBall(e, down);
  // The liquid's top is one radius under the ball's middle.
  if (through.dir.z > -1e-3) { return gloss; }
  let h = through.at + through.dir * ((-1.0 - through.at.z) / through.dir.z);
  let fuv = middle + h.xy * right;
  let cell = lensSurfaceAt(fuv);
  let n = normalize(vec3f(-cell.slope * lift, 1.0));
  let mirror = optFresnel(-dot(through.dir, n), 1.0, PILOT_INDEX);
  var dir = reflect(through.dir, n);
  var left = 1.0;
  // Back up, and through the ball again where it stands in the way.
  let b = dot(h, dir);
  let disc = b * b - dot(h, h) + 1.0;
  if (b < 0.0 && disc > 0.0) {
    let again = pilotBall(h - dir * (b + sqrt(disc)), dir);
    dir = again.dir;
    left = again.left;
  }
  return gloss + through.left * (mirror * left * pilotLamps(dir, 4.0 * pixel) + (1.0 - mirror) * pilotBody(fuv, cell));
}

fn cartridge(uv: vec2f) -> vec4f {
  let plateCol = textureSampleLevel(plateTex, samp, uv, 0.0).rgb;
  let fuv = lensPlateUv(uv);
  let cell = lensSurfaceAt(fuv);
  if (!lensOn(cell, fuv)) { return vec4f(plateCol, 1.0); }
  let lift = max(param(0u), 0.0);
  let pixelM = LENS_DISH_M / (max(max(U.res.x, U.res.y), 64.0) * 1.5 * max(U.plateView.z, 1e-3));

  // The open surface: the ray straight down, mirrored in the real slope.
  let n = normalize(vec3f(-cell.slope * lift, 1.0));
  // faradayEta is the drops here: this lens's own field stands in that place while it is drawn (ownField), four floats each.
  let drops = (u32(U.flags) & 128u) != 0u && arrayLength(&faradayEta) >= 8u && faradayEta[3] > 0.5;
  let index = select(cell.ior, PILOT_INDEX, drops);
  let mirror = optFresnel(n.z, 1.0, index);
  var shade = mirror * pilotLamps(reflect(vec3f(0.0, 0.0, -1.0), n), 2.0 * lift * abs(cell.kappa) * pixelM) + (1.0 - mirror) * pilotBody(fuv, cell);

  if (drops) {
    let radius = faradayEta[0];
    let dish = faradayEta[2];
    let here = fuv * dish;
    let count = min(u32(faradayEta[1]), arrayLength(&faradayEta) / 4u - 1u);
    for (var i = 1u; i <= count; i++) {
      let at = vec2f(faradayEta[4u * i], faradayEta[4u * i + 1u]);
      let o = here - at;
      let r = length(o);
      // The share of this pixel the ball covers, from an edge one pixel wide.
      let cover = clamp(0.5 + (radius - r) / pixelM, 0.0, 1.0);
      if (cover > 0.0) {
        shade = mix(shade, pilotDrop(o / max(radius, r), at / dish, radius / dish, lift, pixelM / radius), cover);
      }
    }
  }
  return lensOver(plateCol, shade);
}
`;

export const PILOT_WAVE_LENS: BuiltInPhysicsCartridge = {
  id: 'pilot-wave',
  name: 'Walking Droplets',
  description: 'Drops of silicone oil bouncing on a shaken dish, each pushed by the waves its own landings left, seen straight down under three coloured lamps mirrored in the real surface.',
  usesFeedback: false,
  defaultParams: [1],
  ownField: 'walkers',
  palette: ['#ff9a1f', '#f21b8c', '#1b6cff'],
  wgsl: `${LENS_SURFACE_WGSL}\n${PILOT_WAVE_BODY_WGSL}`,
};
