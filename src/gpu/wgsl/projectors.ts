/**
 * The projector bank on the wall (PLAN 51a): each projector's lamp and
 * shutter, and the light of two adding, for the plate shader.
 *
 * The laws are on the CPU (lib/projectorBank.ts: the lamp's flux as v^3.4
 * and colour as v^0.42, the vane's circular segment, the crossfade linear in
 * light); the shader is handed each projector's gain as a display multiplier
 * in `U.projA` and `U.projB` (rgb; `projA.w` 1 when the two plates are two
 * projectors on a lamp ground), and does two things with them:
 *
 * - `projectorLamps()`, where the lamp ground is set: the back projector's
 *   lamp is the lamp times B's gain, and with two projectors the front's
 *   (`lampBg`, what the front plate and everything drawn on it filters) is
 *   the lamp times A's. This is where the old fixed halving of both lamps
 *   was: the crossfade at its centre is that halving, now in linear light.
 * - `wallAdd(a, b)`: two projectors' pictures added on the wall in linear
 *   light, a and b in the plate's display values. They were added in display
 *   values (`outColor + lampScreen * filt1`), which is right only where one
 *   of them is black or both are white: a dark red under one beam and a clear
 *   patch under the other read 0.5 where the light is 0.73 (0.5 of each
 *   lamp, added, is the lamp's half, 0.5^(1/2.2) in display values). No
 *   shipped look had Two Projectors on (2026-11-27), so no saved look moves.
 *
 * - `wallB` and `onWall(c)`: B's light at this pixel, once the back plate has
 *   laid it, and a picture of the front projector's (anything lit by `lampBg`
 *   through `onGround` or `groundOf`) with it added. A bubble on the front
 *   plate is drawn after the back plate and replaces the wall under it; lit
 *   by A's lamp alone it was a black disc over B's picture with the crossfade
 *   at B (the pre-push review). B's beam never meets the front plate, so
 *   whatever the front plate draws there, B's light is still added.
 *
 * Built into SAMPLING beside `lampBg`, so every shader that has `onGround`
 * has these.
 *
 * - `wallShare`: B's share of the light, channel by channel, linear, kept by
 *   `wallAdd` where the two are added (the back plate's, then the front
 *   plate's over it through `onWall`), the display's third output. The
 *   focus pass (gpu/focus.ts, PLAN 51b) splits the finished picture by it,
 *   so each projector's light is blurred by its own lens. What multiplies
 *   the wall after the add (the lamp's hot-spot, the dish's rims, a bubble's
 *   shadow, the grades) multiplies both lights and leaves the share; the
 *   mixer's rows laid over both plates are shared out by it too. Taken later,
 *   against the finished wall (the first build), a corner the hot-spot dims
 *   to 0.6 read B's share 3.1 times too big (the pre-push review).
 *
 * - `backFilt`: the back dish's filter at this pixel when two dishes share
 *   one lamp (PLAN 38h-16cg), set by `plate/layer1.ts` from the `filt1` it
 *   has already worked out. A bubble on the front plate is drawn after the
 *   back plate and rebuilds its window from `lampBg`, so without this the
 *   window came out bare white over a dyed back dish. It stays `vec3f(1.0)`
 *   with one layer, under Two Projectors (where the beams add through
 *   `wallB` rather than multiplying), on paper, with a mixer blend row, or
 *   on the black ground.
 *
 * With one projector its gain is laid on the finished plates before the film
 * projector's row (the film is its own projector), as `outColor * U.projA.rgb`
 * in the display pass; at the default it is 1, 1, 1 and multiplies nothing.
 */
export const PROJECTOR_WGSL = /* wgsl */ `
var<private> wallB: vec3f = vec3f(0.0);
var<private> wallShare: vec3f = vec3f(0.0);
var<private> backFilt: vec3f = vec3f(1.0);

fn projectorLamps() -> vec3f {
  let back = lampBg * U.projB.rgb;
  if (U.projA.w > 0.5) { lampBg *= U.projA.rgb; }
  return back;
}

fn wallAdd(a: vec3f, b: vec3f) -> vec3f {
  let la = pow(max(a, vec3f(0.0)), vec3f(2.2));
  let lb = pow(max(b, vec3f(0.0)), vec3f(2.2));
  wallShare = lb / max(la + lb, vec3f(1e-6));
  return pow(la + lb, vec3f(1.0 / 2.2));
}

fn onWall(c: vec3f) -> vec3f {
  if (U.projA.w < 0.5 && U.backRing < 0.5) { return c; }
  return wallAdd(c, wallB);
}
`;
