import type { Rng } from '../lib/rng';
import type { seedDyes } from '../lib/pinnedDyes';
import { splat } from './openingPicture';

type Dyes = ReturnType<typeof seedDyes>;

/**
 * Galaxy's opening picture. Moved here whole, draw for draw, from the plate's
 * own file (fluidSimulation.ts), which is over its size budget and may not
 * grow: Windblown's wind and brush needed the room.
 */
export function layGalaxy(
  plate: Parameters<typeof splat>[0] & { readonly rng: Rng; addVelocity(x: number, y: number, vx: number, vy: number): void },
  S: number, k: number, col: Dyes['col'], named: Dyes['named'],
): void {
  const { rng } = plate, cx = S / 2, cy = S / 2;
  // Gold core (28i-7) + two-arm spiral so the outer cosmos stays dark (PLAN 28i-2).
  splat(plate, cx, cy, 4.2, 3.8, ...named(1.0, 0.8, 0.45, 0));
  splat(plate, cx, cy, 8.5, 1.8, ...named(0.5, 0.25, 0.85, 1));
  // Two logarithmic spiral arms
  for (let arm = 0; arm < 2; arm++) {
    const offset = arm * Math.PI;
    const c = col(arm);
    for (let t = 0.3; t < 4.6; t += 0.09) {
      const r = (2.5 + t * 6.8) * k;
      const theta = t * 1.3 + offset;
      const x = cx + r * Math.cos(theta), y = cy + r * Math.sin(theta);
      const bright = Math.max(0.12, 1.0 - t / 5.2);
      splat(plate, x, y, 1.4 + bright * 1.9, bright * 2.1, c.r, c.g, c.b);
    }
  }
  // Scattered stars
  for (let i = 0; i < 36; i++) {
    const a = rng.angle(), d = (3 + rng.float() * 40) * k;
    const c = rng.float() < 0.25 ? { r: 1, g: 1, b: 1 } : col(rng.int(4));
    splat(plate, cx + Math.cos(a) * d, cy + Math.sin(a) * d,
      0.5 + rng.float() * 0.7, 0.35 + rng.float() * 0.85, c.r, c.g, c.b);
  }
  // Angular velocity for swirl
  for (let j = 2; j < S - 2; j += 2) {
    for (let i = 2; i < S - 2; i += 2) {
      const dx = i - cx, dy = j - cy;
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (dist < 2 * k || dist > 55 * k) continue;
      const spd = 0.14 / (1 + (dist / k) * 0.025);
      plate.addVelocity(i, j, -dy / dist * spd, dx / dist * spd);
    }
  }
}
