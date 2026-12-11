/**
 * Satellite bubbles: the specks of air a foam holds in its borders (PLAN 47b-8).
 *
 * What was asked. The owner's macro films of soap foam (Cosmodernism's,
 * 2026-11-28, "ours look like sad illustrated versions") hold, besides the
 * cells, hundreds of tiny bubbles: on the reelreader structure read, 396
 * satellites a frame (specks under a fifth of a cell across, most 0.25% to
 * 1% of the frame, two to eight hundredths of a cell), sitting in the
 * Plateau borders and at the junctions, each lit as a small lens; and 82
 * small white highlights a frame. Ours had none and two.
 *
 * Why not oil. The first try (47b-6's thread) laid 150 tiny oil drops in
 * Foam Light's films: the phase field's double well dissolves a drop under
 * its critical size, a few cells, and they were gone in three seconds. A
 * bubble a twentieth of a cell across cannot live on the solver's grid at
 * all. So these are a population of their own, carried on the frame by the
 * solver's flow beside the glitter (gpu/glint.ts runs both), each a sphere
 * of air with its own radius, and this file is their physics in numbers,
 * nothing GPU in it; `gpu/wgsl/satellites.ts` computes the same laws per
 * speck and per pixel and `npm run satellites` holds the two together.
 *
 * **Where a speck sits.** A bubble of a few hundred micrometres in water is
 * buoyant: it rises at Stokes's speed (2/9 Δρ g a² / μ, the rigid-surface
 * drag a soapy bubble has) through the 2 mm gap in a tenth of a second or
 * less and rests against the top glass. There it does not ride the flow at
 * the depth-averaged speed the solver solves for: the gap's flow is
 * Poiseuille's, shearing at 6 ū / H against the glass, and a sphere touching
 * a wall in shear rolls at about 0.48 of the shear times its radius
 * (Goldman, Cox and Brenner 1967, at a gap a hundredth of its radius), so it
 * moves at 2.9 a / H of the liquid's mean: about a quarter for the
 * smallest, all of it for the largest (which fill most of the gap). The
 * small ones lag, as microbubbles stuck under a cover glass do.
 *
 * **Pinned to the borders.** In this foam the cells are oil and the borders
 * water (Foam Cells' lay, 47z-5), and a speck is air in the water. Where its
 * sphere meets an oil cell it has to push the interface in, at the cost of
 * surface energy, σ times the area it displaces; the force is that energy's
 * gradient, about 2π σ a² |∇φ| for an oil share φ that changes by |∇φ| per
 * metre across it, and the drag that answers it is Stokes's, 6π μ a v. So a
 * speck is pushed out of the oil at v = σ a |∇φ| / (3 μ), a metre a second
 * across an interface a millimetre and a half wide: faster than any frame,
 * so on the screen it is simply never inside a cell, and an oil front
 * sweeping toward it pushes it ahead. It stops where there is no oil left to
 * push against, which in a pressed foam is the borders and the nodes where
 * they meet. That is where the owner's films have them.
 *
 * **Slow coarsening.** A bubble's air is at its Laplace pressure, 2σ/a over
 * the room's, and dissolves into the water by it. Free in the liquid, the
 * Epstein–Plesset law (1950) with the liquid saturated: a² da/dt =
 * −D L (2σ / p₀), D air's diffusivity in water, L its Ostwald solubility; at
 * these sizes days. Pressed against a cell through a film h
 * thick, the air crosses the film to the cell at the lower pressure, which
 * is Ostwald ripening, the way a foam coarsens: over the contact (a share f
 * of the speck's surface) the volume falls at D L (2σ/a p₀) f 4π a² / h, so
 * d(a²)/dt = −2 D L σ f / (p₀ h): the smallest go in about eleven minutes
 * and the big ones twelve times longer. A speck the cell has swept over
 * (the oil past COALESCE at its centre: the film between them broke) is
 * the cell's now.
 *
 * **A pocket of air takes it too** (PLAN 38h-19). The owner's Mac film of
 * Foam Light (2026-12-10) showed specks drawn on the black window of a
 * straw-blown bubble, which is a speck of air inside a pocket of air: no
 * such thing. Two bodies of gas in water that touch drain the film between
 * them and become one (in soapy water the film can hold for a while, but
 * only between two bubbles side by side; a speck the pocket has swept over
 * is inside it). So a speck whose centre the pocket's air reaches (its
 * coverage past AIR_TAKES, wgsl/air.ts) gives its gas to the pocket and is
 * born again elsewhere, as one the cell swallowed is, and no speck is born
 * inside a pocket. Its volume, a few picolitres against a pocket's tens of
 * microlitres, is not added to the pocket: the pocket's radius would move
 * by a part in a million.
 *
 * Shortcut, named (PLAN 47b-8b): a speck that dissolved or was swallowed is
 * born again in the water somewhere else, fading in over a second and a
 * half, standing in for the new satellites a foam sheds as films break
 * (Foam Light's films hold, so it sheds none of its own).
 *
 * **The light.** A sphere of air in water, seen from the lens straight
 * above, on the projector's light from below (the plate's own model, PLAN
 * 18e-2 and 47b). A ray at impact parameter s (a share of the radius) meets
 * the surface at φ = asin s. Below the critical angle (n s < 1) it crosses:
 * into the air at φ' = asin(n s) and out again, a diverging lens that turns
 * it by D = 2 (φ' − φ). Past it (s > 1/n = 0.75) the water-to-air face turns
 * the light back whole (total internal reflection), and the ray the lens
 * sees left the lamp at π − 2φ from the axis. Each is judged by the plate's
 * pupil as everything else is: bright field keeps the share of the bulb's
 * disc the aperture still catches at that bend, dark field the share of the
 * ring (plateDarkField.ts's darkLight). The ring's inner edge sits only a
 * tenth of an aperture radius outside the pupil, so every ray bent more than
 * 0.025 rad catches some of it: under Dark Field a speck is lit nearly to its
 * middle (only the middle twenty-fifth of its radius stays dark, under a
 * pixel at these sizes), brightest near half its radius where the bend lands
 * on the ring's middle (the inner gel inside the outer), dark in a band at
 * three quarters, where the bend has carried the ray past the ring and
 * before the critical angle turns it back, and lit again in a thin rim at
 * full reflectance; in bright field, a bright middle and a black ring, as a
 * microscope shows a bubble.
 * The rim and the annulus are brighter than the borders' light, and a lens
 * exposed for the dark ground clips them toward white: the films' small
 * white highlights.
 */

/**
 * How many satellites the dial at 1 holds in the whole plate. The owner's
 * film holds about fifteen to a cell (396 a frame over some 25 cells), and
 * Foam Light lays a few hundred cells in the dish: 4096 at its 0.5. The
 * first Mac take, at a quarter of that, read 38 a frame against the film's
 * 396.
 */
export const SATELLITE_MAX = 8192;
/**
 * A speck's radius when it is born, metres: log-uniform between these, 0.4
 * to 1.4 mm across. Most of the owner's film's satellites are 0.25% to 1% of
 * the frame; the first take, at 0.5 to 1.8 mm, read a third of its specks at
 * 1% to 2%, too big. The smallest is held where it still outlives a day free
 * in the water (Epstein–Plesset goes as a³: 150 µm would last 13 hours). The largest is held to a sphere that still fits the
 * 2 mm gap (a bigger bubble is a pancake, the `bubbles` setting's).
 */
export const SAT_RADIUS = [200e-6, 700e-6] as const;
/** Under this radius, metres, a speck has dissolved. */
export const SAT_GONE = 20e-6;
/** Oil past this share at a speck's centre: the film between it and the cell broke, and the cell took it. */
export const COALESCE = 0.85;
/** A pocket's air coverage past this at a speck's centre: the speck is inside it, and its gas the pocket's. Over the ramp the field's rim is softened across, the first trace of air. */
export const AIR_TAKES = 0.02;
/** The dish's rim, plate uv from its centre (the solver's OPEN_RIM): specks are born inside it and held at it. */
export const DISH_RIM = 0.495;
/** A reborn speck fades in over this, seconds (the named shortcut above). */
export const SAT_FADE = 1.5;

/** Soapy water's surface tension, N/m (a foam's water is a surfactant's). */
export const SIGMA = 0.03;
export const WATER_VISCOSITY = 1.0e-3;
export const WATER_DENSITY = 1000;
export const G = 9.81;
/** Air's diffusivity in water, m²/s, and its Ostwald solubility (dissolved over gas concentration) at room temperature. */
export const AIR_DIFFUSIVITY = 2.0e-9;
export const AIR_SOLUBILITY = 0.02;
/** The room's pressure, Pa. */
export const P_ROOM = 1.013e5;
/** The film between a speck and the cell it is pressed against, metres (a common soap film; black films are a third of this). */
export const CONTACT_FILM = 1.0e-7;
/** The share of a pressed speck's surface the film covers. */
export const CONTACT_SHARE = 0.25;
/** A sphere touching a wall in shear moves at this times the shear times its radius (Goldman, Cox and Brenner 1967). */
export const WALL_ROLL = 0.48;
/** The gap between the glasses, metres, and the plate's width (lib/glint's, lib/turntable's). */
export const GAP_METRES = 0.002;
export const PLATE_METRES = 0.2;
export const N_WATER = 1.333;
/** The projector's pupil, radians of bend per aperture radius (plateTransmit.ts's DROP_NA). */
export const DROP_NA = 0.25;

/** At or under this the dial holds none: lib/glint glintWanted's threshold, so a speck is never stepped where the pass would not draw it. */
export const SAT_DIAL_MIN = 0.001;

/** How many satellites the dial suspends. */
export function satelliteCount(dial: number): number {
  const d = Number.isFinite(dial) ? Math.min(1, Math.max(0, dial)) : 0;
  return d <= SAT_DIAL_MIN ? 0 : Math.round(d * SATELLITE_MAX);
}

/** A speck's rise through the water, m/s (Stokes, rigid surface: a soapy bubble's). */
export function riseSpeed(a: number): number {
  return (2 / 9) * WATER_DENSITY * G * a * a / WATER_VISCOSITY;
}

/**
 * Its speed against the liquid's depth-averaged speed, resting against the
 * top glass: 6 · WALL_ROLL · a / H, at most 1 (a sphere filling most of the
 * gap is carried with the liquid; Goldman's law is for a sphere small
 * against the gap, and the clamp stands in for confinement's own drag).
 */
export function rollShare(a: number): number {
  return Math.min(1, 6 * WALL_ROLL * a / GAP_METRES);
}

/** How fast surface energy pushes it out of oil whose share changes by `grad` per metre across it, m/s. */
export function pushSpeed(a: number, grad: number): number {
  return SIGMA * a * Math.abs(grad) / (3 * WATER_VISCOSITY);
}

/** d(a²)/dt free in the liquid, m²/s (Epstein–Plesset, saturated, quasi-static): −2 D L (2σ/p₀) / a. */
export function freeShrink(a: number): number {
  return -2 * AIR_DIFFUSIVITY * AIR_SOLUBILITY * (2 * SIGMA / P_ROOM) / Math.max(a, 1e-7);
}

/** d(a²)/dt pressed against a cell through the contact film, m²/s, at a contact from 0 to 1. */
export function contactShrink(contact: number): number {
  return -2 * AIR_DIFFUSIVITY * AIR_SOLUBILITY * SIGMA * CONTACT_SHARE * Math.min(1, Math.max(0, contact)) / (P_ROOM * CONTACT_FILM);
}

/** Seconds a speck of radius a lives, free (contact 0) or pressed (contact 1), integrating both laws. */
export function lifetime(a: number, contact: number): number {
  let r = a, t = 0;
  const dt = 0.5;
  while (r > SAT_GONE && t < 1e6) {
    const d2 = (freeShrink(r) + contactShrink(contact)) * dt;
    r = Math.sqrt(Math.max(0, r * r + d2));
    t += dt;
  }
  return t;
}

/**
 * The light at impact parameter s (0 the middle, 1 the outline): which way it
 * went and how much of it. `bend` is in aperture radii, as the plate's pupil
 * reads it; `share` the light left on that path (Fresnel's loss at the two
 * faces crossing, 1 turned back whole). `crossed` is false past the
 * critical angle, where the ray is the face's mirror image.
 */
export function speckRay(s: number): { bend: number; share: number; crossed: boolean } {
  const c = Math.min(0.999999, Math.max(0, s));
  const phi = Math.asin(c);
  if (N_WATER * c < 1) {
    const inner = Math.asin(N_WATER * c);
    // Schlick's reflectance at each face, unpolarised, from the side the light meets it.
    const r0 = ((N_WATER - 1) / (N_WATER + 1)) ** 2;
    const rIn = r0 + (1 - r0) * (1 - Math.cos(phi)) ** 5;
    const rOut = r0 + (1 - r0) * (1 - Math.cos(inner)) ** 5;
    return { bend: (2 * (inner - phi)) / DROP_NA, share: (1 - rIn) * (1 - rOut), crossed: true };
  }
  return { bend: (Math.PI - 2 * phi) / DROP_NA, share: 1, crossed: false };
}
