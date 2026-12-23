/**
 * How an air pocket between the dish's glasses sends light to the projector's
 * lens (PLAN 38h-18): the physics the plate's bubble is drawn from
 * (`src/gpu/wgsl/bubbleOptics.ts` is its WGSL twin, line for line), kept here
 * pure so a node check can hold the shader's numbers to it
 * (`npm run bubbleoptics`).
 *
 * ── What was reported ──
 *
 * The owner, 2026-12-10: "our bubbles still look like shit. They're just like
 * 2 color gray white things that are pixelated and weird ... They've never
 * been good." In the lab (Oil & Water's plate, forty bubbles from one to
 * twenty cells, 384 grid) every bubble was a black disc with a pale, soft
 * halo. Two reasons, both measured:
 *
 * - The bubble was painted at the Bubbles dial's strength, 0.51 in the app at
 *   the looks' 0.2 (LiquidVisualizer: 0.35 + 0.8 × amount), so half of every
 *   bubble was what lay under it: the solver's hole in the dye, cut cell by
 *   cell (a polygon a grid cell to a facet) and edged in the white glow the
 *   plate's relief and caustics draw where dye stops. With the bubble drawn
 *   off, that hole and its glow are exactly the "grey, white, pixelated"
 *   thing; with it drawn on, they showed through at half strength.
 * - What the bubble itself drew was two levels: the plate under it, and 0.1
 *   of that past a fixed point (AIR_CORE) of the meniscus. On the dye-as-light
 *   ground every look but a few is drawn on, the plate under an air pocket is
 *   the black ground (air holds no dye), so the bubble was a black disc in a
 *   black band: nothing of it was light.
 *
 * ── What is really there ──
 *
 * A pocket wider than the gap is a pancake of air pressed between the
 * glasses; its edge is a meniscus, a half-round wall of liquid half the gap
 * across (the liquid wets the glass, so it fills the corners above and
 * below). A pocket narrower than the gap is a ball. In both, a vertical line
 * through the pocket at a distance `s` (in units of that circle's radius)
 * from its centre meets the air–liquid surface tilted asin(s) from level,
 * and by the circle's symmetry meets the far side at the same tilt. Follow
 * the ray the projector's lens takes back down through the plate:
 *
 * 1. **Refracted** (n·s < 1): into the air and out again, bent twice the same
 *    way, by δ = 2(asin(n s) − asin s) in the liquid, n sin δ in the air under
 *    the dish. Fresnel's transmission at both faces, unpolarised. It reaches
 *    the lamp if the bulb's disc, slid off the aperture by that bend, still
 *    overlaps it (pupilPass, the same law every slope on the plate is lit by,
 *    PLAN 18e-2), or the dark-field ring if Dark Field is up (PLAN 47b). It
 *    crosses the liquid in the corners only: the share 1 − √(1 − s²) of the
 *    gap (a ball's: 1 − (R/ρ)√(1 − s²)), through which the dye filters the
 *    lamp, or glows on the dye-as-light ground.
 * 2. **Reflected** (Fresnel's share, and all of it past the critical angle,
 *    n·s ≥ 1, total internal reflection): turned 2·asin(s) from straight
 *    down. If its new direction is flatter than the glass's own critical
 *    angle (sin 2φ ≥ 1/n) it can never leave the stack: it runs along the
 *    liquid layer, trapped between the glasses' outer faces, the way light
 *    runs inside a fibre. Traced back, that ray looks along the liquid layer
 *    sideways, through far more dye than the gap holds: on the dye-as-light
 *    ground (a dye that scatters or glows, as a fluorescent dye under a black
 *    light does) it sees the liquid's own light over GUIDE_GAPS gaps, which is
 *    why the menisci of bubbles in a glowing liquid shine (a luminescent
 *    sheet's light is carried to and comes out at its edges and holes by the
 *    same trapping). Under the lamp it finds no lamp: the dark band.
 *    Steeper than that, it leaves upward into the room: dark either way.
 *
 * So, as the projector throws it, a bubble is not two levels:
 *
 * - **On the lamp** (Lamp Ground 1): a clear window the colour of the lamp
 *   (no dye in air), a band that darkens smoothly as the bend walks the
 *   bulb's image off the aperture, every channel at its own index (water's
 *   1.331 at 656 nm, 1.337 at 486), and black where the light is trapped.
 * - **On the dye-as-light ground** (Lamp Ground 0): the lamp's window (since
 *   38h-19d; black before, no dye to glow, which read as a hole beside every
 *   real show filmed, where a pocket in black dye is the lamp: a show's
 *   black is a dense dye in bright field, and air holds none), the
 *   corners' thin dye rising toward the rim, and a bright ring in
 *   the liquid's own colour where the meniscus is tilted between the
 *   critical angle and the angle that lets the reflected ray escape: for
 *   water from s = 0.750 to s = 0.911 of the meniscus, the liquid seen
 *   edge-on. No light is made: the ring is at most the dye at full depth.
 * - **Dark Field**: the band lit where the bend lands in the ring (as
 *   darkWall drew it), now at the bend this trace gives.
 *
 * ── Shortcuts, named ──
 *
 * - GUIDE_GAPS: a trapped ray's path through liquid, in gaps, before it
 *   leaves the dye around a pocket or meets another surface: about 3 (a ray
 *   at 60° from vertical crossing 2 cm of a stack whose glass is three times
 *   the liquid's thickness crosses ~6 mm of liquid). A choice, not measured;
 *   PLAN 38h-18c traces it through the solver's dye.
 * - One ray per point at the bend's centre, the bulb's spread handled by the
 *   pupil overlap (as every slope on the plate is), and the condenser's
 *   stray glow as a uniform disc round it (lampPass, PLAN 38h-16j), where a
 *   real one fades toward its edge. The plate's own slopes and the
 *   satellites still see the bulb alone: PLAN 38h-16m.
 * - The ray from the far face re-reflected inside the pocket (Fresnel's
 *   (1 − R)·R) is dropped: at most 4% at the band's inner edge.
 * - The liquid was water only until PLAN 38h-18b: `bubbleIndexRgb(oil)` mixes
 *   `N_WATER_RGB` and `N_OIL_RGB` (`CAUCHY_WATER` / `CAUCHY_OIL`) by the oil
 *   share at the bubble's rim (`viewAt(liqAt).oil` on the GPU). Shortcut:
 *   miscible poured liquids in `species` (e.g. glycerine) are not bound in
 *   the display pass (WebGPU's 16-texture ceiling) and still read water's
 *   index there.
 */
import { CAUCHY_OIL, CAUCHY_WATER, cauchy } from './optics';

/** The plate's red, green and blue as the lamp's three lines, nm (lampField's 656, 546, 486). */
export const BUBBLE_LINES_NM = [656, 546, 486] as const;
/** Water's index at each line (Cauchy's fit, lib/optics). */
export const N_WATER_RGB = BUBBLE_LINES_NM.map((nm) => cauchy(CAUCHY_WATER.a, CAUCHY_WATER.b, nm)) as [number, number, number];
/** Mineral oil's index at each line (Cauchy's fit, lib/optics: ~1.47 at 589 nm). */
export const N_OIL_RGB = BUBBLE_LINES_NM.map((nm) => cauchy(CAUCHY_OIL.a, CAUCHY_OIL.b, nm)) as [number, number, number];

/** Refractive index at each line for a liquid column with oil share `oil` (0..1). */
export function bubbleIndexRgb(oil: number): [number, number, number] {
  const t = Math.min(Math.max(oil, 0), 1);
  return [
    N_WATER_RGB[0] + (N_OIL_RGB[0] - N_WATER_RGB[0]) * t,
    N_WATER_RGB[1] + (N_OIL_RGB[1] - N_WATER_RGB[1]) * t,
    N_WATER_RGB[2] + (N_OIL_RGB[2] - N_WATER_RGB[2]) * t,
  ];
}
/** A trapped ray's path through liquid, in gaps (see above). */
export const GUIDE_GAPS = 3;
/**
 * How much of the dark-field ring a pocket's wall catches on the dye-as-light
 * ground, where the lamp is read as outside the lens's cone (the only optics
 * in which clear liquid is black and dye is light): 1, all of it. 0 is the
 * other reading, a dye that glows of itself, where the window and the band
 * are dark and only the trapped ring shines.
 */
export const AIR_RING_ON_DYE = 1;
/** The projector's effective aperture and the bulb's fill of it: plateTransmit's DROP_NA, lampField's BULB_FILL. */
export const BUBBLE_NA = 0.25;
export const BUBBLE_BULB_FILL = 0.9;

/** Unpolarised Fresnel reflectance from index n into air at incidence sin i; 1 past the critical angle. */
export function fresnelOut(sinI: number, n: number): number {
  const st = n * sinI;
  if (st >= 1) return 1;
  const ci = Math.sqrt(Math.max(0, 1 - sinI * sinI));
  const ct = Math.sqrt(1 - st * st);
  const rs = (n * ci - ct) / (n * ci + ct);
  const rp = (ci - n * ct) / (ci + n * ct);
  return 0.5 * (rs * rs + rp * rp);
}

export interface MeniscusRay {
  /** The share of the ray that crosses the pocket and leaves the dish downward, toward the lamp. */
  lamp: number;
  /** The sine of its angle in the air under the dish (0 straight down). */
  sinOut: number;
  /** The share trapped in the liquid layer, which sees the liquid edge-on. */
  guided: number;
  /** The share reflected up and out into the room. */
  escaped: number;
  /** The liquid's share of the gap along this line. */
  share: number;
}

/**
 * The ray traced back from the lens at `s` (sine of the meniscus's tilt, 0 at
 * the flat middle, 1 at the outline) through a pocket of index-1 air in
 * liquid of index n. `ball` is R/ρ for a pocket narrower than the gap (1 for
 * a pancake): how much of the gap the pocket fills on its axis.
 */
export function meniscusRay(s: number, n: number, ball = 1): MeniscusRay {
  const ss = Math.min(Math.max(s, 0), 1);
  const ci = Math.sqrt(1 - ss * ss);
  const share = Math.min(Math.max(1 - Math.min(ball, 1) * ci, 0), 1);
  const R = fresnelOut(ss, n);
  // The reflected ray turned 2φ from straight down: trapped if flatter than the critical angle.
  const trapped = 2 * ss * ci >= 1 / n;
  let lamp = 0, sinOut = 0, guided = trapped ? R : 0, escaped = trapped ? 0 : R;
  if (n * ss < 1) {
    const T = (1 - R) * (1 - R);
    const delta = 2 * (Math.asin(n * ss) - Math.asin(ss));
    sinOut = n * Math.sin(delta);
    if (sinOut < 1) lamp = T; else guided += T;
  }
  return { lamp, sinOut, guided, escaped, share };
}

/**
 * The share of a bulb's disc (radius `fill` apertures) still inside the
 * aperture when slid `d` apertures off it: lampField's pupilPass, for the
 * check. 1 when the bulb sits wholly inside, 0 when wholly out.
 */
export function pupilPass(d: number, fill: number): number {
  if (d + fill <= 1) return 1;
  if (d >= fill + 1) return 0;
  const dd = Math.max(d, 1e-5), r = fill;
  const a1 = r * r * Math.acos(Math.min(1, Math.max(-1, (dd * dd + r * r - 1) / (2 * dd * r))));
  const a2 = Math.acos(Math.min(1, Math.max(-1, (dd * dd + 1 - r * r) / (2 * dd))));
  const k = 0.5 * Math.sqrt(Math.max(0, (r + 1 - dd) * (dd + r - 1) * (dd - r + 1) * (dd + r + 1)));
  if (d <= r - 1) return 1 / (r * r);
  return Math.min(1, Math.max(0, (a1 + a2 - k) / (Math.PI * r * r)));
}

/*
  The lamp's real angular size (PLAN 38h-16j). What was reported (the owner,
  2026-12-23): bubbles "still suck", and the ring round each one is a thick
  black outline. Measured: at zoom 1 the ring is about 13 px, half the
  bubble's radius, and every pixel of it was exactly 0 on the lamp ground,
  because the bulb's image was the only light a stage point was lit from: a
  uniform disc 0.9 of the aperture across, so a ray bent past 1.9 apertures
  found nothing at all. Drops on the same plate keep 0.15 of the plate in
  their band (bubblesDrops.ts, matched to photographs), and two kinds of
  pocket under one lamp cannot disagree about what is behind the lens.

  What is really under a stage point: the condenser is a Fresnel lens, a
  plate of concentric prisms. Each prism's slope bends the bulb's light up
  toward the head; its riser (the draft facet) and its rounded tip send
  part of that light the wrong way, by reflection off the riser (often total)
  and by scatter off the groove's roughness. Published for such lenses: the
  draft facets alone send up to 8% of the light astray (Opt. Rev. 2019,
  s10043-019-00530-6), and an overhead projector's condenser is the classic
  case, named in its patents as the light it loses to scatter. That light
  leaves the stage across the cone the bulb fills on the condenser, which
  for a stage 285 mm across over a bulb a couple of hundred millimetres
  below reaches 35° to 45° at the corners. So a stage point is lit from two
  things: the bulb's image, bright and small (the disc in the aperture), and
  a dim glow filling a cone several apertures wide. A ray bent off the bulb
  finds the glow, as a ray in the drops' band does, and the ring is grey.

  As numbers: LAMP_STRAY of the light in the glow, uniform over LAMP_STRAY_FILL
  aperture radii (in the sine of the angle, as the aperture is: 2.36 × 0.25,
  36° half-angle, inside the condenser's cone). The share is the published
  figure; the width is set so the glow's own level (what the aperture
  passes while it lies wholly inside the glow) is the drops' photographed
  0.15 of the plate as displayed (0.0154 of its light, 0.15 being a value on
  the screen's curve), and that it lands inside the cone the geometry allows
  is the check that the two agree (bubbleoptics law 15). Past that level the
  aperture slides out of the glow as it slid out of the bulb, so the ring
  greys from about 0.15 at its inner edge down to nothing.
  Normalised so a level plate passes exactly what it did: the ground is 1.

  Applied as light, not as a displayed value. pupilPass's share was
  multiplied on the displayed colour before, which drew a band passing half
  the lamp's light at half the screen's level (0.22 of the light): darker
  than the lens sees it, and a floor of 0.015 of the light drawn as 0.015 on
  the screen is black. The shader turns this share into the screen's curve
  before it multiplies (bubbleLight).

  What it leaves dark, and why that is real: a ray bent so far that the
  head lens's pupil, slid off with it, no longer touches the glow (sinOut
  past (2.36 + 1) × 0.25 = 0.84, for water s past about 0.62 of the
  meniscus), and the trapped ring, whose ray
  traced back runs along the liquid layer and never meets the lamp at all.
  Light carried in the layer (lamp light coupled in by every other
  meniscus and the dye's scatter) would light that part: PLAN 38h-16l.
*/
/** The share of the lamp's light that leaves the condenser astray, a dim glow round the bulb's image. */
export const LAMP_STRAY = 0.08;
/** The glow's half-width, in the head lens's aperture radii (sine of the angle over BUBBLE_NA). */
export const LAMP_STRAY_FILL = 2.36;
const LAMP_GROUND = 1 - LAMP_STRAY + LAMP_STRAY / (LAMP_STRAY_FILL * LAMP_STRAY_FILL);
/** The bulb's weight in lampPass. */
export const LAMP_BULB_W = (1 - LAMP_STRAY) / LAMP_GROUND;
/** The glow's weight in lampPass. */
export const LAMP_STRAY_W = LAMP_STRAY / LAMP_GROUND;
/** The glow's own level, what the aperture passes lying wholly inside it, as a share of the level plate's; the drops' floor. */
export const LAMP_STRAY_FLOOR = LAMP_STRAY_W / (LAMP_STRAY_FILL * LAMP_STRAY_FILL);

/**
 * The share of the lamp's light a ray bent `d` aperture radii off the axis
 * brings to the lens: the bulb's disc and the condenser's glow, each by the
 * pupil overlap, 1 on a level plate.
 */
export function lampPass(d: number): number {
  return LAMP_BULB_W * pupilPass(d, BUBBLE_BULB_FILL) + LAMP_STRAY_W * pupilPass(d, LAMP_STRAY_FILL);
}

/**
 * The light at `s` on each ground, for one channel of index n: `lamp` the
 * bright field's share of the lamp (before the dye's filter), `glow` the
 * dye-as-light ground's share of the dye's full-depth light, given the
 * column's own glow `a` (0..1, the decode's opacity for one gap).
 */
export function meniscusLight(s: number, n: number, a: number, ball = 1): { lamp: number; glow: number } {
  const ray = meniscusRay(s, n, ball);
  const lamp = ray.lamp * lampPass(ray.sinOut / BUBBLE_NA);
  const thin = 1 - Math.pow(1 - a, ray.share);
  const deep = 1 - Math.pow(1 - a, GUIDE_GAPS);
  const glow = thin * (1 - ray.guided) + deep * ray.guided;
  return { lamp, glow };
}

/**
 * Where a ball shows the liquid beneath it (PLAN 38h-16c, the owner's
 * question of 2026-12-23: "why the bubbles don't show what's underneath
 * through like a distorted lens"). Returned as a distance from the ball's
 * axis in ball radii, for the line at `s` (its distance from the axis, in
 * radii, which is also the sine of the sphere's tilt there), in liquid of
 * index n, for a ball `ball` = R/ρ of the half gap.
 *
 * A ball narrower than the gap floats: the air is lighter than the liquid, so
 * it rises against the upper glass and the rest of the gap, 2ρ − 2R on its
 * axis, is liquid beneath it. Traced back from the lens, a line comes down
 * through the upper glass, through the thin wedge of liquid round the top of
 * the sphere, into the air at incidence θ = asin s, where it bends away from
 * the normal to θa = asin(n s); it crosses the sphere on a chord that turns
 * it π − 2θa round the centre, so it leaves at the angle 2θa − θ from the
 * bottom, out of the axis by R sin(2θa − θ), and bends away again into the
 * liquid. It has turned 2(θa − θ) outward in all (the same bend meniscusRay
 * gives the lamp), and runs on through the liquid beneath to the lower glass.
 * The dye there is a column, mixed through its depth, so the line sees it
 * along its whole path under the sphere: read at the middle of that path,
 * half the depth below the exit at the bend's tangent.
 *
 * So a ball is a diverging lens and what it shows is the liquid under and
 * around it, upright and squeezed toward the middle: at water's index the
 * line half way out lands about twice as far out (s 0.5 → 1.1 radii on the
 * 3 mm middle of the dish for a ball of 0.7 ρ). This is why a real bubble
 * is a little window onto the dye with the dye's own patterns shrunk in it,
 * not a white dot. Past the critical angle (n s ≥ 1) nothing gets through
 * (meniscusRay gives no lamp there): the line is held at its last crossing,
 * and a chord that would leave through the upper half is held at the
 * equator, where it leaves sideways into the liquid round the ball.
 */
export function ballSeen(s: number, n: number, ball: number): number {
  const ss = Math.min(Math.max(s, 0), (1 - 1e-4) / n);
  const th = Math.asin(ss);
  const ta = Math.asin(n * ss);
  const e = Math.min(2 * ta - th, Math.PI / 2);
  const below = Math.max(0, 2 / Math.max(ball, 1e-3) - 1 - Math.cos(e));
  return Math.sin(e) + 0.5 * below * Math.tan(2 * (ta - th));
}
