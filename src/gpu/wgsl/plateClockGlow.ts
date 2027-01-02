/**
 * Chemiluminescence of the Belousov–Zhabotinsky reaction on the plate
 * (PLAN 62-5, Night Rings).
 *
 * Chemical Clock draws the reaction under a white lamp from the oxidised
 * catalyst (`view.bz`), which stays up in a broad band behind each wave
 * (about half of white across the dish, six times as wide as the wave). With
 * luminol in the gel and the lamp out, the only light comes from where luminol
 * is being oxidised, and that is where the activator (bromous acid, `view.bzu`)
 * is: in the wave front itself, a few cells wide.
 *
 * Laid just before the black light (plate/display.ts), over everything the
 * lamp made: Clock Glow 0 to 1 crossfades the lamp down to zero and adds
 * luminol's blue in proportion to the unpacked activator (`view.bzu`, decoded
 * from its sqrt-packed 8-bit slot in `plate/view.ts`). At 0 the guarded caller
 * does not run, so the plate is unchanged to the byte.
 *
 * Shortcut named (62-5e): luminol's emission (~425 nm) is represented as a
 * fixed linear RGB triplet (`LUMINOL_RGB`) rather than integrated from its
 * emission spectrum across bands.
 *
 * Brighter-than-white peaks are held below white by their brightest channel on
 * the same soft shoulder above 0.7 that the black light and the fire use, so
 * the blue keeps its hue rather than clipping toward cyan or white.
 */

/** Fixed linear sRGB stand-in for luminol chemiluminescence (~425 nm; PLAN 62-5e). */
export const LUMINOL_R = 0.02;
export const LUMINOL_G = 0.2;
export const LUMINOL_B = 1.0;

/**
 * Linear gain on `view.bzu` (wave crest ~0.76). Kept low enough that the soft
 * shoulder above 0.7 barely flattens the crest, so the light's half-height
 * width tracks the activator's own band while three rings average 3–10% of
 * white.
 */
export const CLOCK_GLOW_GAIN = 1.1;

export const CLOCK_GLOW_WGSL = /* wgsl */ `
fn clockGlowOver(c: vec3f, bzu: f32) -> vec3f {
  let g = clamp(U.clockGlow, 0.0, 1.0);
  let lamp = soapDecode(clamp(c, vec3f(0.0), vec3f(1.0)));
  let emission = vec3f(${LUMINOL_R.toFixed(4)}, ${LUMINOL_G.toFixed(4)}, ${LUMINOL_B.toFixed(4)}) * (${CLOCK_GLOW_GAIN.toFixed(4)} * max(bzu, 0.0) * g);
  let lit = lamp * (1.0 - g) + emission;
  let top = max(lit.r, max(lit.g, lit.b));
  let held = select(top, 0.7 + 0.3 * (1.0 - exp(-(top - 0.7) / 0.3)), top > 0.7);
  return soapEncode(lit * (held / max(top, 1e-5)));
}
`;
