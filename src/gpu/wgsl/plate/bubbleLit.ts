/**
 * The bubbles' landed light as the plate draws it (PLAN 38h-16al).
 *
 * gpu/bubbleCaustic.ts lands the lamp's light, bent by each bubble's rim, on
 * the plane the lens is focused on, and keeps it as a texture over the plate:
 * red the light as a share of the lamp's, green that light times the share of
 * the layer's dye it crossed. bubblesDrops.ts reads it in two places. Inside a
 * bubble it is the bulb's light (bubbleLanded, wgsl/bubbleOptics.ts). Outside,
 * it falls on top of what the plate already shows, which is what a caustic is:
 * light that belongs to the rim, landed beside it.
 *
 * How much of the way to take it (landedShare). At no throw at all the light
 * has gone nowhere and the picture is the one in focus, which bubbleLight
 * draws exactly from the angles and a texture could only draw as finely as its
 * texels. So the two are blended over the first 0.3 mm, where the light has
 * moved less than a texel or two.
 */
const f = (x: number) => x.toFixed(6);
/** The throw over which the drawn picture hands over to the landed light, metres. */
export const LANDED_FROM = 0.00005;
export const LANDED_WHOLE = 0.0003;

export const BUBBLE_LIT_WGSL = /* wgsl */ `
@group(0) @binding(29) var bubbleLit: texture_2d<f32>;
/** How much of the bubbles' light to take where it lands, 0 to 1: nothing in focus, or where no bubble was thrown (one blank texel). */
fn landedShare() -> f32 {
  if (textureDimensions(bubbleLit).x < 2u) { return 0.0; }
  return smoothstep(${f(LANDED_FROM)}, ${f(LANDED_WHOLE)}, abs(U.bubbleThrow));
}
/** The landed light at a point of the plate: its share of the lamp's, and the share of the layer's dye it crossed. */
fn landedAt(at: vec2f) -> vec2f {
  let l = textureSampleLevel(bubbleLit, samp, at, 0.0).rg;
  return vec2f(l.r, clamp(l.g / max(l.r, 1e-5), 0.0, 1.0));
}
`;
