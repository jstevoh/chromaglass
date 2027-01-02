/**
 * Remembers that the lead plate was wiped clean by hand (Clear) and has not
 * been poured on since (PLAN 37x-12p, 37x-12p-1; `npm run clearoil`).
 *
 * Two parts of the frame put liquid back on a dish that was just cleared:
 * `stepPlateBeads` lays a fresh carpet of oil beads within half a second when
 * the look's Beads dial is up, and housekeeping (`makeHouse`,
 * `src/engine/frame/house.ts`) drops a 5.0 dose of dye in the middle of the
 * lead plate about every five seconds while it reads empty so a show never
 * opens on black. At a show the dish is cleared before a logo is poured, so
 * both wait until this hold ends. Wiped clean, the glass stays bare until
 * dye is seen on it again.
 *
 * Any dye seen on the plate ends the hold, whoever poured it (a hand, music,
 * Evolve, the logo). The hold releases only after `WET_FRAMES` (30) wet frames
 * running, not on the first one: the GPU's readback of the old liquid can
 * land for a dozen frames after Clear, which would release a one-frame hold
 * before the cleared plate was ever read back (the check's `stale` line). A
 * dry frame resets the count to zero. Half a second at 60 fps outlasts the
 * late readback while bringing the look's oil back within a second and a half
 * of a real pour, even one made two frames after the press where the dish is
 * never read dry.
 *
 * `FluidSimulation.clearAll()` calls `release()`, so every look that is laid
 * (through `clearAll()`, `src/engine/lay.ts`) and every finished Drain start
 * unheld and keep their oil and empty-dish safety dose. `makeDrain` calls
 * `hold()` after `clearAll()` on a Clear of layer 0 only; clearing an upper
 * layer holds nothing, and an empty dish nobody has cleared is never held.
 *
 * Because release watches dye alone, a pour of ferrofluid by itself lays no
 * dye and would not end a hold (no look with beads carries ferrofluid today,
 * PLAN 37x-12p-2).
 */
export const WET_FRAMES = 30;

export class Bare {
  private wet = -1;

  get held(): boolean { return this.wet >= 0; }
  hold(): void { this.wet = 0; }
  release(): void { this.wet = -1; }

  see(wet: boolean): void {
    if (this.wet < 0) return;
    if (wet) {
      this.wet++;
      if (this.wet >= WET_FRAMES) this.wet = -1;
    } else {
      this.wet = 0;
    }
  }
}
