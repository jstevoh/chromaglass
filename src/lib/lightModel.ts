/**
 * Light: which path the picture takes from the plate to the screen, and on
 * the Physical one how much of the screen is kept for highlights (PLAN 52-2).
 *
 * 0, Classic, is the picture every look was made with: display values from
 * end to end, clamped at the lamp's white where the display pass ends.
 * Anything above 0 is Physical: unclipped light handed from pass to pass in
 * half floats and turned into a picture once, in the finish
 * (gpu/wgsl/physicalLight.ts has the why and the curve).
 *
 * On a screen that is not HDR, light brighter than the lamp can only be
 * shown by putting the lamp's own white under the screen's: that is what a
 * photograph's exposure is, and how far under is a matter of taste that the
 * owner judges by eye. So the dial is that choice. Just above 0 the lamp's
 * white stays at the top of the screen and a highlight past it only keeps
 * its hue as it clips; at 1 the curve's knee is at half the lamp, the lamp's
 * white is shown at 224 of 255 and the 31 levels above hold everything up to
 * eight lamps. The body of a look, under the knee, is the same picture at
 * every setting (`npm run hdr`).
 *
 * The two paths are different programs, so there is a step at 0; it is a
 * small one (just above 0 only the pixels Classic clamped differ), which is
 * why a fade between a Classic look and a Physical one runs through the
 * dial like any other number.
 */
export const LIGHT_CLASSIC = 0;
export const LIGHT_PHYSICAL = 1;

/** The dial, 0 to 1: 0 Classic, above it Physical with that much room for highlights. */
export function lightAmount(s: { lightModel?: number }): number {
  const v = s.lightModel ?? LIGHT_CLASSIC;
  return Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : 0;
}

/** Whether these settings ask for the Physical path. */
export function physicalLight(s: { lightModel?: number }): boolean {
  return lightAmount(s) > 0.001;
}

/*
  Two decisions the painter makes for the Physical path, here and not in the
  painter so that the lab (scripts/lab-entry.ts, which `npm run hdr` draws
  through) makes them with the same code: a copy of them in the lab would
  leave the check green on the day the painter's own went wrong.
*/

/**
 * Whether the camera alone asks for the post chain. On Classic it does not:
 * the camera lays the finished frame itself. On Physical its picture is
 * light, and only the chain's finish turns light into a picture.
 */
export function cameraNeedsChain(physical: boolean, camera: number): boolean {
  return physical && camera > 0.001;
}

/**
 * The format the display draws into. Under the camera on Classic that is the
 * stage's 8 bits, the scene the camera has always read; otherwise the chain's
 * half floats when there is a chain (`picture`), and so under the camera on
 * Physical, where 8 bits would cut the light at the lamp before the bloom
 * saw it. With no chain it is the stage's.
 */
export function sceneFormat<F>(physical: boolean, camera: boolean, stage: F, picture: F | undefined): F {
  return camera && !physical ? stage : picture ?? stage;
}
