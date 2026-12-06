/**
 * The desk's tool list as the `panel` check reads it, kept beside it because
 * `panel.mjs` is held at its size ceiling (`npm run sizes`).
 *
 * The list is read from the source, wherever it lives: a desk's own
 * `TOOLS = [...]`, or the shared one both desks take theirs from
 * (`DESK_TOOLS`, written since PLAN 56-1k as `ALL_TOOLS` with the held tools
 * filtered out of it).
 *
 * Held tools. While Vortex Rings is on hold (src/lib/vortexHold.ts, PLAN
 * 56-1k) the Rings tool is not on the desk and the engine lays nothing for
 * it (sim/ringsLay.ts), though `performGesture` keeps its case for when it
 * returns. So `held` is what the questions about "every tool" leave out:
 * read from vortexHold.ts, so it follows the app's state, and only once
 * tools.ts is seen to filter that same tool out, so a desk that still showed
 * Rings while it holds is still caught (by `heldOffDesk`).
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

export function deskTools(root) {
  const shared = readFileSync(join(root, 'src/components/desk/tools.ts'), 'utf8');
  const ringsHeld = /export const VORTEX_ON_HOLD = true;/.test(readFileSync(join(root, 'src/lib/vortexHold.ts'), 'utf8'));
  const filtersRings = /DESK_TOOLS = VORTEX_ON_HOLD \? ALL_TOOLS\.filter\(t => t\[0\] !== 'rings'\)/.test(shared);
  const held = new Set(ringsHeld && filtersRings ? ['rings'] : []);
  const toolsOf = (src) => {
    const m = src.match(/const (?:DESK_|ALL_)?TOOLS = \[([\s\S]*?)\] as const;/);
    if (m) return [...m[1].matchAll(/\['([a-z]+)'/g)].map(x => x[1]).filter(t => !held.has(t));
    return /const TOOLS = DESK_TOOLS;/.test(src) ? toolsOf(shared) : [];
  };
  /** While Rings holds: tools.ts filters it off the desk, so no desk offers it. */
  const heldOffDesk = !ringsHeld || filtersRings;
  return { shared, held, toolsOf, heldOffDesk };
}
