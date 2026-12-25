/**
 * How a pocket's outline rounds, with the liquid's inertia in it (PLAN 38h-16al).
 *
 * What was here before was the creeping law alone: the rim's tension pulls
 * the outline round, the film between the glasses drags on the liquid it has
 * to move, and the stretch dies away as exp(−t/τ₂) (Paterson 1981). That is
 * the limit in which the liquid weighs nothing. It does weigh something: the
 * liquid a merged pair pushes out of its way at the ends and draws in at its
 * waist is still moving when the outline gets to round, so it goes past,
 * stretches the other way, and comes back. A pair of bubbles joining in a
 * dish rings like a struck bell for a tenth of a second. It is the only part
 * of a merge that moves the plate, because the pair and the bubble they make
 * hold the same air.
 *
 * The law is the lowest shape mode of a hole in a liquid layer, n = 2, the
 * one that makes a circle an ellipse:
 *
 *   k·s̈ + B·ṡ + W·(s − target) = 0
 *   W = 6σ/(ρR³)                   the rim's pull, over the liquid moved
 *   B = 12μ/(ρb²) + 24μ/(ρR²)      the glasses' drag, and the liquid's own
 *
 * W is n(n²−1)σ/(ρR³). The first part of B is the drag of a layer b thick
 * between two plates; the second, 4n(n+1)μ/(ρR²), is what the stretching
 * itself costs in viscosity, and it only counts for a bubble no wider than
 * the gap is deep. B/W with the first part alone is 2μR³/(b²σ): τ₂, exactly
 * the old law, so nothing about the slow end is new.
 *
 * k is how much of its own weight the liquid is felt to have: 1 is nature,
 * 0 is the old weightless law, and the Bubble Wobble dial goes past 1. A
 * heavier liquid rings slower and for longer. That is the end worth having:
 * a 3 mm bubble in nature swings fourteen times a second, which on a wall is
 * a flicker, and more tension would only make it quicker.
 *
 * Each step takes the oscillator's exact solution over dt rather than a
 * difference of it: a 0.5 mm bubble swings some two hundred times a second,
 * and any explicit step at sixty frames blows up on it.
 *
 * The outline is carried as the pair (q·cos 2θ, q·sin 2θ), q = ln(1 + s),
 * and not as the stretch along its axis. An ellipse has no front: turned half
 * way round it is itself, so its angle counts double. And an ellipse long by
 * q along x IS one long by −q along y. In this pair a bubble that swings
 * through round comes out stretched across, which is what the real one does;
 * along a fixed axis it would need a negative length.
 */
import type { Bubble } from './bubbles';

/** The most a ringing outline may stretch: `ln(1 + s)` at the merge's own limit (`MAX_STRETCH`, D = 0.95). */
const MOST_Q = 0.5 * Math.log(1.95 / 0.05);

/** The rim's pull on the n = 2 shape, 1/s². */
export function ringPull(R: number, sigma: number, rho: number): number {
  return (6 * sigma) / (rho * R * R * R);
}

/** The drag on it, 1/s: the glasses', and the liquid's own. */
export function ringDrag(R: number, gap: number, mu: number, rho: number): number {
  return (12 * mu) / (rho * gap * gap) + (24 * mu) / (rho * R * R);
}

/**
 * Move every pocket's outline on by `dt`, with the liquid's weight `k` times
 * its own. `stepBubbleMotions` has already written what the flow is asking of
 * each (`ringX`, `ringY`: the stretch the strain would hold it at) and its
 * liquid's pull and drag. It is a pass of its own because that loop sits
 * against V8's budget for inlining (see its head) and this needs none of its
 * flow samples.
 */
export function stepBubbleRings(bs: readonly Bubble[], dt: number, k: number): void {
  for (let i = 0; i < bs.length; i++) {
    const b = bs[i];
    const W = b.ringPull, B = b.ringDrag;
    // A pocket that has not been through the motions yet (just born, or on the straw) has no liquid to ring in.
    if (!(W > 0)) continue;

    // The outline and what the flow asks of it, as doubled-angle pairs.
    const s2 = b.sx * b.sx + b.sy * b.sy;
    let qx = 0, qy = 0;
    if (s2 > 1e-18) {
      const s = Math.sqrt(s2), g = Math.log(1 + s) / s2;
      qx = (b.sx * b.sx - b.sy * b.sy) * g; qy = 2 * b.sx * b.sy * g;
    }
    const t2 = b.ringX * b.ringX + b.ringY * b.ringY;
    let tx = 0, ty = 0;
    if (t2 > 1e-18) {
      const t = Math.sqrt(t2), g = Math.log(1 + t) / t2;
      tx = (b.ringX * b.ringX - b.ringY * b.ringY) * g; ty = 2 * b.ringX * b.ringY * g;
    }

    // Two numbers of the exact solution, the same for both of the pair: how
    // much of an offset is left after dt (`oo`) and how much a speed adds (`ov`).
    let oo = 0, ov = 0, vo = 0, vv = 0;
    if (k < 1e-6) {
      oo = Math.exp(-(W / B) * dt);
    } else {
      const w2 = W / k, half = (0.5 * B) / k, disc = half * half - w2;
      const root = Math.sqrt(Math.abs(disc));
      let c = 0, sn = 0;
      if (root * dt < 1e-6) {
        c = Math.exp(-half * dt); sn = c * dt;
      } else if (disc < 0) {
        const e = Math.exp(-half * dt);
        c = e * Math.cos(root * dt); sn = (e * Math.sin(root * dt)) / root;
      } else {
        // half − root, written so that a thick liquid's slow rate keeps its figures.
        const slow = Math.exp(-(w2 / (half + root)) * dt), fast = Math.exp(-(half + root) * dt);
        c = 0.5 * (slow + fast); sn = (slow - fast) / (2 * root);
      }
      oo = c + half * sn; ov = sn;
      vo = -w2 * sn; vv = c - half * sn;
    }
    const ox = qx - tx, oy = qy - ty;
    let nx = tx + ox * oo + b.ringVX * ov, ny = ty + oy * oo + b.ringVY * ov;
    b.ringVX = ox * vo + b.ringVX * vv;
    b.ringVY = oy * vo + b.ringVY * vv;

    let q = Math.sqrt(nx * nx + ny * ny);
    if (q > MOST_Q) {
      // At the longest an outline may be: held there, and stopped.
      nx *= MOST_Q / q; ny *= MOST_Q / q; q = MOST_Q;
      b.ringVX = 0; b.ringVY = 0;
    }
    if (q < 1e-9) { b.sx = 0; b.sy = 0; continue; }
    // Back to a stretch along an axis: half the angle, on the side it was on.
    const s = Math.exp(q) - 1;
    let ax = Math.sqrt(Math.max(0, 0.5 * (1 + nx / q)));
    let ay = Math.sqrt(Math.max(0, 0.5 * (1 - nx / q)));
    if (ny < 0) ay = -ay;
    if (ax * b.sx + ay * b.sy < 0) { ax = -ax; ay = -ay; }
    b.sx = ax * s; b.sy = ay * s;
  }
}
