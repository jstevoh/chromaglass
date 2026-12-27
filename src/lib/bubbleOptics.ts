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
 *    same trapping). Under the lamp it finds no lamp, only the lamp light the
 *    dye round the pocket has scattered into the layer (layerLight, PLAN
 *    38h-16l): the dark band, black in clear liquid and faintly the dye's
 *    colour in a dyed one.
 *    Not trapped, it leaves the stack, and which way depends on the wall's
 *    tilt. Under 45° the reflected ray still heads up: it leaves into the dark
 *    room (sin 2φ < 1/n, tilts under 24.3° in water). Past 45° it heads DOWN
 *    and outward, and once it is steep enough to pass the bottom glass (tilts
 *    over 65.7° in water, s past 0.912) the wall is a mirror that shows the
 *    lens the lamp, at sine n·sin 2φ in the air below: the thin bright thread
 *    at a bubble's very outline. (Until 38h-16l this line said the steep part
 *    left upward into the room; the ray is (sin 2φ, cos 2φ), up positive, and
 *    cos 2φ is negative past 45°.)
 *
 * So, as the projector throws it, a bubble is not two levels:
 *
 * - **On the lamp** (Lamp Ground 1): a clear window the colour of the lamp
 *   (no dye in air), a band that darkens smoothly as the bend walks the
 *   bulb's image off the aperture, every channel at its own index (water's
 *   1.331 at 656 nm, 1.337 at 486), the trapped band lit only by what the
 *   layer carries (black in clear liquid, faintly the dye's colour in a dyed
 *   one), and a bright thread at the outline where the wall mirrors the lamp.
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
 *   real one fades toward its edge. The satellites' splat and the plate's
 *   edge pass ask the same lampPass (PLAN 38h-16m); the slope loss the live
 *   projector path draws (oplPupilLoss) is still a painted ramp, not this
 *   overlap (PLAN 38h-16u).
 * - What the dish's outer face takes back before its critical angle
 *   (faceLeaves, PLAN 19ak-59) is counted as trapped whole, though a ray
 *   that steep loses a little again at each later face; and only the ray
 *   that crosses the pocket is asked, the wall's mirrored one still taking a
 *   yes or no at that angle (PLAN 19ak-59's log, Found).
 * - The layer's carried light is a filled, uniform guide: the dye at the
 *   pocket stands for the dye all round it, its scatter goes equally every
 *   way, and one pigment model serves every colourant (layerLight, PLAN
 *   38h-16l, 38h-16n: dissolved dyes and fluorescence wait for 53-19b).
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

/**
 * The share of a ray inside the liquid that leaves through the dish's outer
 * face, at the sine `sinAir` it would have in the air outside, against the
 * share a ray going straight out leaves (the level plate's own loss, which
 * lampPass's whole already holds). 1 straight on, 0 at sine 1 and past it,
 * Fresnel's curve between: what does not leave is reflected back into the
 * layer. The dish is taken as one index with the liquid (glass 1.52 against
 * water 1.33 or oil 1.47 reflects under one per cent between them).
 */
export function faceLeaves(sinAir: number, n: number): number {
  if (sinAir >= 1) return 0;
  return Math.min(1, (1 - fresnelOut(sinAir / n, n)) / (1 - fresnelOut(0, n)));
}

export interface MeniscusRay {
  /** The share of the ray that crosses the pocket and leaves the dish downward, toward the lamp. */
  lamp: number;
  /** The sine of its angle in the air under the dish (0 straight down). */
  sinOut: number;
  /** The share trapped in the liquid layer, which sees the liquid edge-on. */
  guided: number;
  /** The share reflected out of the dish: up into the room or, past 45° of tilt, down toward the lamp. */
  escaped: number;
  /** The part of `escaped` that leaves downward through the bottom glass: the wall as a mirror showing the lamp. */
  down: number;
  /** The sine of that mirrored ray's angle in the air under the dish, n·sin 2φ (0 where none leaves). */
  sinDown: number;
  /** Its path through liquid, in gaps: the wedge over the wall, then down and outward to the bottom glass. */
  downPath: number;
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
  const sin2 = 2 * ss * ci;
  // A shortcut left here (PLAN 19ak-59): the outer face takes back a share of this ray too before that angle, as
  // faceLeaves says for the ray that crosses the pocket below. The laws of `npm run bubbleoptics` (3, 16) hold it to
  // the yes or no, which leaves two steps: a small one where the trapping starts (s 0.41 in water, 0.37 in oil: 0.02 to
  // 0.04 of the light) and a whole one just inside the outline (0.91, 0.93), the rim's own outer thread.
  const trapped = sin2 >= 1 / n;
  let lamp = 0, sinOut = 0, guided = trapped ? R : 0;
  const escaped = trapped ? 0 : R;
  /*
    Past 45° of tilt (ss > ci) the reflected ray heads down and outward, so
    what escapes of it leaves through the bottom glass, back toward the lamp,
    at sine n·sin 2φ in the air. Its way there through liquid: the wedge
    between the top glass and the wall (half of `share`, the wall being a
    half-circle), then from the wall's height, the rest of the gap, down to
    the bottom glass along a line whose cosine to the vertical is |cos 2φ| =
    2s² − 1.
  */
  const down = !trapped && ss > ci ? R : 0;
  const sinDown = down > 0 ? n * sin2 : 0;
  const downPath = down > 0 ? 0.5 * (share + (2 - share) / Math.max(2 * ss * ss - 1, 1e-3)) : 0;
  if (n * ss < 1) {
    const T = (1 - R) * (1 - R);
    const delta = 2 * (Math.asin(n * ss) - Math.asin(ss));
    sinOut = n * Math.sin(delta);
    const leaves = faceLeaves(sinOut, n);
    lamp = T * leaves;
    guided += T * (1 - leaves);
  }
  return { lamp, sinOut, guided, escaped, down, sinDown, downPath, share };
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
  Light carried in the layer (the dye's scatter of the lamp's beam) lights
  that part since PLAN 38h-16l: layerLight, below.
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

/*
  The light the liquid layer carries (PLAN 38h-16l).

  Reported: after 38h-16j the films still showed a bubble's ring pure black
  on the lamp, where footage of a real plate shows it dark but not empty.
  Measured in the lab (zoom 4, a pocket of 10 cells in red dye, lamp
  ground): 0.0 of 255 in every channel from s = 0.72 to 0.88, the band whose
  ray is turned back by the wall and cannot leave the glass. The obvious
  thing, a floor under the band, would be a painted stand-in. What is really
  there is light already inside the layer.

  Where it comes from. The lamp's beam crosses the liquid once, bottom to
  top. Whatever the colourant takes out of that beam it either turns to heat
  or sends on in another direction; the second share is its single
  scattering albedo. A light sent sideways inside a slab of index n between
  two faces in air cannot leave if it runs flatter than the critical angle:
  of light sent equally every way the share √(1 − 1/n²) is caught (0.66 in
  water, 0.73 in oil; the figure a luminescent solar concentrator is designed
  round), and it then runs along the layer, glass face to glass face, until
  the dye absorbs it, scatters it again (the same share staying caught) or it
  meets another surface. That carried light is what a ray traced back from
  the lens along the layer finds.

  How much, in steady state, for a layer the same all round the pocket.
  With X the beam's loss across one gap (its optical depth, dye and haze
  together), S the part of X that is scatter, and E the chance per gap of
  path of meeting another surface (1/GUIDE_GAPS, the same choice the
  dye-as-light ground makes for how far such a ray looks: counting those
  meetings as pure loss keeps this on the dark side), the caught radiance
  settles where what the beam feeds in equals what is lost:

    L = (S · Ē / 4π) / (X + E − S·√(1 − 1/n²)),   Ē = E₀ · (1 − e^−X) / X

  Ē being the beam's mean strength through the depth of the layer. The lens
  takes from it what its aperture's cone takes, π·NA² of projected solid
  angle, of a radiance that falls by n² on leaving to air; and the level
  plate the shader calls 1 is that same aperture's take of the lamp, whose
  whole light at the plate is E₀ = LAMP_WHOLE of it (the glow's disc being
  wider than the aperture). The bulb's fill and π drop out:

    layerLight = LAMP_WHOLE · NA² / (4n²) · ω / (1 − ω·√(1 − 1/n²)) · (1 − e^−X) / X,
    ω = S / (X + E)

  a share of the lamp's light, like lampPass. It is small because the
  aperture is: NA²/4n² is 0.0088 in water. Clear liquid has nothing to
  scatter with (S = 0) and its ring stays black, as an air bubble's border
  in clean water does under any bright-field microscope.

  DYE_ALBEDO, the one number this needs that the app does not hold: the
  share of what a colourant takes from the beam that it scatters rather
  than absorbs. 0.16 is India ink's, a carbon pigment in water, measured at
  632.8 nm by three laboratories for use as a reference absorber (Di Ninni,
  Martelli and Zaccanti, Optics Express 18, 2010: 0.161 there, about 0.115
  at 751 and 833 nm). On a coloured pigment, particle scatter is broadly flat
  across visible wavelengths while absorption varies by band, so the pigment
  half of PLAN 38h-16n takes the mean extinction across the three lamp lines
  (1/3 each) as its proxy for pigment amount and scales it by DYE_ALBEDO,
  clamped per channel to the channel's own extinction (factor 1: energy
  conservation, single-scattering albedo <= 1, since a channel cannot scatter
  more light than it removes from the beam). A grey dye keeps DYE_ALBEDO * x
  identically; a magenta pigment scatters more in its green pass band and
  less in its absorbed red and blue. Dissolved dyes (albedo near 0.001 to
  0.01) and fluorescence (wavelength shift between channels) need to know
  which ink is in the plate and wait for PLAN 53-19b. Left out, each its own
  plan item: lamp light other menisci and drop edges turn into the layer,
  milk's haze at the pocket (the `haze` argument, 0 from the shader until
  the pocket reads it), and the projector's own veiling glare, which lifts
  every black on a real screen and is likely most of why real footage never
  shows a pure black ring.
*/
/** The lamp's whole light at the plate, per unit of what the aperture takes of it on a level plate. */
export const LAMP_WHOLE = LAMP_BULB_W + LAMP_STRAY_W;
/** The share of what a colourant takes from the beam that it scatters on rather than absorbs (see above). */
export const DYE_ALBEDO = 0.16;

/**
 * Per-channel scattering optical depth across one gap for a pigment dye with
 * extinction optical depths `x` (R, G, B at `BUBBLE_LINES_NM`; PLAN 38h-16n,
 * pigment half only). A suspended pigment's particle scatter is broadband
 * across visible wavelengths while its absorption sets the hue, so the mean
 * extinction over the three lamp lines (1/3 each) proxies pigment amount at
 * carbon's measured `DYE_ALBEDO` (0.16, Di Ninni et al. 2010), clamped to the
 * channel's own extinction (<= 1.0, conservation of energy). Reduces to
 * `DYE_ALBEDO * x` on any grey dye.
 */
export function dyeScatter(x: readonly [number, number, number]): [number, number, number] {
  const dr = Math.max(x[0], 0), dg = Math.max(x[1], 0), db = Math.max(x[2], 0);
  const s = DYE_ALBEDO * (dr + dg + db) / 3;
  return [Math.min(s, dr), Math.min(s, dg), Math.min(s, db)];
}

/**
 * The lamp light the liquid layer carries, as a ray trapped in it sees it:
 * a share of the lamp's light (1 on a level, clear plate), for one channel
 * of index n whose beam the dye dims by e^−x across one gap. `haze` is any
 * colourless scatter's optical depth across the gap (milk), all of it sent on.
 * Optional `scatter` is the dye's own scattering optical depth for this
 * channel (from `dyeScatter` across all three lines); omitted, it uses the
 * neutral grey law `DYE_ALBEDO * x`.
 */
export function layerLight(x: number, n: number, haze = 0, scatter?: number): number {
  const dye = Math.max(x, 0), fog = Math.max(haze, 0);
  const X = dye + fog;
  if (X <= 0) return 0;
  const s = scatter === undefined ? DYE_ALBEDO * dye : Math.min(Math.max(scatter, 0), dye);
  const w = (s + fog) / (X + 1 / GUIDE_GAPS);
  const kept = Math.sqrt(1 - 1 / (n * n));
  // The beam's mean strength through the layer; its series where X is too small to divide by.
  const mean = X < 1e-3 ? 1 - 0.5 * X : (1 - Math.exp(-X)) / X;
  return LAMP_WHOLE * BUBBLE_NA * BUBBLE_NA / (4 * n * n) * w / (1 - w * kept) * mean;
}

/**
 * The dark-field ring's whole irradiance at the plate, per unit of what the
 * aperture takes from the level bright-field bulb (PLAN 38h-16r). The ring
 * carries the bulb's radiance (`plateDarkField.ts`), so each zone adds its
 * area over the bulb's disc, weighted by that zone's colour.
 */
export function darkRingWhole(rIn: number, rMid: number, rOut: number, bulbFill = BUBBLE_BULB_FILL, inner = 1, outer = 1): number {
  const b2 = bulbFill * bulbFill;
  return ((rMid * rMid - rIn * rIn) * inner + (rOut * rOut - rMid * rMid) * outer) / b2;
}

/**
 * The dye's own scattered light seen directly by the lens, as a faint veil
 * over dyed liquid (PLAN 38h-16s, 38h-16n): a share of the lamp's light (1 on
 * a level, clear plate), for one channel of index n and dye optical depth `x`
 * across one gap. With scattering optical depth `s` (`dyeScatter` for a
 * pigment, or `DYE_ALBEDO * x` when `scatter` is omitted), single scatter from
 * depth z in [0, 1] is `s * e^(-x z)` and exits to the top glass through
 * `e^(-x (1 - z))`, giving `s * e^(-x)` integrated across the gap; trapped
 * light from `layerLight` scattered once more into the lens cone adds
 * `(s / x) * sqrt(1 - 1/n^2) * (1 - e^(-x)) * layerLight(x, n, 0, s)`.
 * Clear liquid (`x = 0`) scatters nothing and returns 0.
 */
export function dyeVeil(x: number, n: number, scatter?: number): number {
  const dye = Math.max(x, 0);
  if (dye <= 0) return 0;
  const s = scatter === undefined ? DYE_ALBEDO * dye : Math.min(Math.max(scatter, 0), dye);
  const t = Math.exp(-dye);
  const kept = Math.sqrt(1 - 1 / (n * n));
  const mean = dye < 1e-3 ? 1 - 0.5 * dye : (1 - t) / dye;
  const single = LAMP_WHOLE * BUBBLE_NA * BUBBLE_NA / (4 * n * n) * s * t;
  const fromGuide = s * mean * kept * layerLight(dye, n, 0, s);
  return single + fromGuide;
}

/**
 * The lamp's light at `s` on the lamp ground, in the three ways it reaches
 * the lens, each a share of the lamp's light for one channel of index n
 * whose beam the dye dims by e^−x across one gap: `through` the pocket (the
 * window and its band), off the wall as a `mirror` (the outline's thread),
 * and from the `layer` (the trapped band). Optional `scatter` forwards the
 * channel's scattering optical depth to `layerLight` (omitted = grey law).
 * The shader's lampT, in light.
 */
export function meniscusLamp(s: number, n: number, x: number, ball = 1, haze = 0, scatter?: number): { through: number; mirror: number; layer: number } {
  const ray = meniscusRay(s, n, ball);
  const dye = Math.max(x, 0);
  return {
    through: Math.exp(-dye * ray.share) * ray.lamp * lampPass(ray.sinOut / BUBBLE_NA),
    mirror: Math.exp(-dye * ray.downPath) * ray.down * lampPass(ray.sinDown / BUBBLE_NA),
    // The trapped ray reaches the wall through the wedge of liquid over it, half of `share`.
    layer: Math.exp(-dye * 0.5 * ray.share) * ray.guided * layerLight(dye, n, haze, scatter),
  };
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
 * not a white dot.
 *
 * Where the view ends (PLAN 38h-16db). The line has turned δ = 2(θa − θ) from
 * straight down, and it only gets out of the dish while n sin δ < 1. Past that
 * the bottom glass's outer face throws it back and it runs on along the layer,
 * trapped (meniscusRay's `guided`): it images no point under the ball. Until
 * 2026-12-27 the line was held only where the ball's own wall turns it away
 * (n s = 1), so every line past that, the outer quarter of the ball, landed
 * where δ is steepest: for a ball of 0.7 ρ 7 radii out in water, 21 in a liquid
 * half oil, and past n = √2 (58% oil), where δ is over a right angle and the
 * tangent has gone through infinity, on the far side of the plate. Neighbouring
 * pixels of the rim showed dye from places cells apart: a ring of coloured
 * confetti round every small bubble, which is what the owner saw as pixels. So
 * the line is held at the last one that leaves, sin δ = 1/n: with φ = δ/2,
 * n sin θ = sin(θ + φ) gives s = sin φ / √(n² − 2 n cos φ + 1), 0.70 in water
 * and 0.56 in oil, the same places bubbleLight's lamp ends and its trapped ring
 * begins. The same ball then sees 2.1 radii out in water and 1.7 in oil.
 *
 * What a trapped ray really gathers is the dye's light all along its way, some
 * GUIDE_GAPS gaps of it; it is given the dye where the last free ray lands,
 * one point on that way (a shortcut: PLAN 38h-16dc). A chord that would leave
 * through the ball's upper half is held at the equator, where it leaves
 * sideways into the liquid round the ball.
 */
export function ballSeen(s: number, n: number, ball: number): number {
  const flat = 0.5 * Math.asin(1 / n);
  const last = Math.sin(flat) / Math.sqrt(n * n - 2 * n * Math.cos(flat) + 1);
  const ss = Math.min(Math.max(s, 0), last);
  const th = Math.asin(ss);
  const ta = Math.asin(n * ss);
  const e = Math.min(2 * ta - th, Math.PI / 2);
  const below = Math.max(0, 2 / Math.max(ball, 1e-3) - 1 - Math.cos(e));
  return Math.sin(e) + 0.5 * below * Math.tan(2 * (ta - th));
}
