/**
 * A film's end by chance (PLAN 47z-7), for `filmDrainStep`.
 *
 * Until this, a film ended when its clock ran out (u reaches 0.92) and not a
 * moment before, so two films of one size laid together ended together. A real
 * film does not count down. Two close faces drain as the cube of the gap
 * between them (Reynolds), so a film thins fast at first and then ever more
 * slowly, and by that law alone it never quite ends. What ends it is a ripple
 * that opens a hole, the likelier the thinner the film is, and nobody can say
 * when. So films of one size go at different moments, and a film that stops
 * thinning (its faces held at a small gap by attraction, Sticky Films) does not
 * last for ever, it waits.
 *
 * With the dial up, then, u is the share of its thickness a film has lost, and
 * it slows as (1 - u) cubed; the 0.92 end is still there and is hardly ever
 * reached. `POP_THIN` sets the pace so that the middling film lives about as
 * long as the old clock gave it, or the first notch of the dial would have made
 * films last longer.
 *
 * Each film cell rolls once a step. Its chance is a rate times the share of the
 * drainage time that passed, so it does not depend on the frame rate, and the
 * rate climbs as the film thins: a hole costs energy that falls with the
 * thickness, which puts it in an exponential (`POP_BARRIER` / u). It is a rate
 * for each piece of film, so a wide film has more places to break than a narrow
 * one. The roll is a hash of the cell and the clock: no state, and the same
 * plate stepped the same way breaks the same way.
 *
 * A hole runs through its own film and stops at the film's edge. Where three
 * drops meet, the water between them is a channel many times thicker than the
 * film (a Plateau border), and a hole cannot cross it. Without that, one pop ran
 * through the junctions into every film past half drained: seven drops at the
 * middle of the dial were one drop inside a second. `filmBorder` finds those
 * channels, and there the clock runs back instead of on.
 *
 * With the dial at 0 none of this runs and the clock is the one it was.
 */
import { FILM_REACH } from './capillary';

/** Where a film held by full glue stops thinning, as a share of its drainage: past the point holes are likely, short of the 0.92 where the clock ends it anyway. */
export const STICK_FILM_U = 0.85;
/** How much faster than the plain clock a film starts to thin with the dial up; the cube law then slows it. */
export const POP_THIN = 4;
/** No hole before the film has lost this much: a thick film's ripples close again. */
export const POP_FLOOR_U = 0.3;
/** How steeply the chance climbs as a film thins: e^−3 of the full rate at half its thickness, 0.6 at STICK_FILM_U. */
export const POP_BARRIER = 3;
/** Holes per drainage time in a cubic metre of (film radius)² × film length, for a film drained to nothing. Set from the lifetimes it gives, not from a table: no reading of our liquids' films exists (PLAN 47z-7a). */
export const POP_HOLES = 3e6;
/** A third drop nearer than this many times the film's own farther wall, and a cell, makes the place a border. */
export const BORDER_WIDE = 1.5;

export const FILM_POP_WGSL = /* wgsl */ `
fn popHash(p: vec2i, t: u32) -> f32 {
  var h = (u32(p.x) * 73856093u) ^ (u32(p.y) * 19349663u) ^ (t * 83492791u);
  h = (h ^ (h >> 16u)) * 2246822519u;
  h = (h ^ (h >> 13u)) * 3266489917u;
  return f32((h ^ (h >> 16u)) >> 8u) / 16777216.0;
}
// How much of its drainage rate a film has left: attraction between its faces holds it at a thin gap instead of letting it run to nothing, and with popping on it thins as the cube of what is left.
fn filmSettle(u: f32) -> f32 {
  let held = max(0.0, 1.0 - A.a.y * u / ${STICK_FILM_U});
  let h = clamp(1.0 - u, 0.0, 1.0);
  return select(held, held * ${POP_THIN.toFixed(1)} * h * h * h, A.b.x > 0.0);
}
// Does a hole open in this cell of film this step? wind: the share of its drainage time that passed; rM: the film's radius, metres.
fn filmHole(p: vec2i, u: f32, wind: f32, rM: f32) -> bool {
  if (A.b.x <= 0.0 || u < ${POP_FLOOR_U}) { return false; }
  let holes = ${(POP_HOLES * POP_THIN).toFixed(1)} * (S.dish / S.n) * rM * rM * wind * exp(-${POP_BARRIER.toFixed(1)} * (1.0 / u - 1.0));
  return popHash(p, bitcast<u32>(S.time)) < holes;
}
// Is this water a border, where three drops or more meet, and not a film between two? Eight rays go out to the oil. Two neighbouring rays that hit the same drop have oil between their hits; two that hit different drops have the water of a film there. So the hits round the ring fall into one group a drop, and the third nearest group says how far the third drop is.
fn filmBorder(p: vec2i, n: f32) -> bool {
  let ring = array<vec2i, 8>(vec2i(1, 0), vec2i(1, 1), vec2i(0, 1), vec2i(-1, 1), vec2i(-1, 0), vec2i(-1, -1), vec2i(0, -1), vec2i(1, -1));
  var far = array<f32, 8>();
  var hit = array<vec2f, 8>();
  for (var i = 0; i < 8; i++) {
    far[i] = 99.0;
    let len = length(vec2f(ring[i]));
    for (var k = 1; k <= ${FILM_REACH + 1}; k++) {
      if (f32(k) * len > f32(${FILM_REACH + 1})) { break; }
      if (cc(p + ring[i] * k, n) >= 0.5) { far[i] = f32(k) * len; hit[i] = vec2f(p + ring[i] * k); break; }
    }
  }
  // The ring is walked from a place where one drop ends, so that no drop is counted twice.
  var start = -1;
  for (var i = 0; i < 8; i++) {
    let j = (i + 7) % 8;
    if (far[i] < 99.0 && (far[j] >= 99.0 || cc(vec2i(round(0.5 * (hit[i] + hit[j]))), n) < 0.5)) { start = i; break; }
  }
  if (start < 0) { return false; }
  var near = vec3f(99.0);
  var best = 99.0;
  for (var k = 0; k < 8; k++) {
    let i = (start + k) % 8;
    if (far[i] < 99.0) { best = min(best, far[i]); }
    let j = (i + 1) % 8;
    if (best < 99.0 && (k == 7 || far[j] >= 99.0 || far[i] >= 99.0 || cc(vec2i(round(0.5 * (hit[i] + hit[j]))), n) < 0.5)) {
      if (best < near.x) { near = vec3f(best, near.x, near.y); }
      else if (best < near.y) { near = vec3f(near.x, best, near.y); }
      else if (best < near.z) { near.z = best; }
      best = 99.0;
    }
  }
  return near.z < 99.0 && near.z < ${BORDER_WIDE.toFixed(1)} * near.y + 1.0;
}
`;
