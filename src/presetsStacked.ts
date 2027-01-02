import type { Preset } from './presets';
import type { VisualizerSettings } from './types';
import { lookOrigin } from './lib/lookOrigin';
import { stirForDials } from './lib/stir';

/**
 * Stacked looks: two house looks on the two plates of the dish at once, one
 * look on the front plate and another on the back.
 *
 * The owner asked for them on 2026-12-19, after a reference whose picture
 * reads as two themes laid one over the other. The two plates and a back
 * plate with a look of its own were already there (PLAN §16a #231, the §51
 * Mixer): what was missing was a look that sets both in one Go. Six pairings
 * were filmed on the Mac that day, each a Go of one look and a Go to Back
 * Plate of another, two plates, Two Projectors on (each plate's light adds,
 * as two lamps on one wall do) and the palette lock off. These two were the
 * best of the six: Ferro Paint's black channels and beads over Quasicrystal
 * Garden's milk, which reads as a ferrofluid floating over a lit dish, and
 * Lava Lamp's wax over Moiré Star's rings. The weakest (Macro Bead over
 * Cyberpunk Neon) blew out pink-white, two bright looks adding, so a pairing
 * here is a dark-ground look over a lighter one, never two bright ones.
 *
 * What one is. A front look, copied whole as the look list has it once every
 * other pass has laid it (so its cords, its pace and its Light are the house
 * look's own, and retuning Ferro Paint retunes its stack), with the dish's
 * structure on top: two plates and Two Projectors. `back` names the look the
 * back plate takes, which a Go sends there in the same fade
 * (app/useLookFades.ts `sendLook`), exactly as a Go to Back Plate of that look
 * would: the back takes its own solver settings and its own dyes, nothing of
 * the front's. Every table that looks a look up by id (its dyes, its pours,
 * its areas, its liquid) reads the front look's entry (`STACK_BASE`), as the
 * moiré pack's looks read their house look's: the front plate is that look.
 *
 * A module beside presets.ts because that one is at the 100 KB line, laid
 * last by presetsLay.ts so it copies its front look as finished.
 */
export const STACKED_LOOKS: readonly {
  id: string; name: string; description: string; front: string; back: string; settings: Partial<VisualizerSettings>;
}[] = [
  {
    id: 'stack-ferro-garden',
    name: 'Ferro Paint over Quasicrystal Garden',
    description: 'Two plates at once: Ferro Paint\'s black ferrofluid channels and beads on the front glass, Quasicrystal Garden\'s milk and colour lit on the back, the two lamps adding on one wall.',
    front: 'ferro-paint',
    back: 'moire-garden',
    settings: { layerCount: 2, blendMode: 'multiply', twoProjectors: 1 },
  },
  {
    id: 'stack-lava-star',
    name: 'Lava Lamp over Moiré Star',
    description: 'Two plates at once: Lava Lamp\'s wax rising and sinking on the front glass, over Moiré Star\'s rings of dye on the back, the two lamps adding on one wall.',
    front: 'lava-lamp',
    back: 'moire-star',
    settings: { layerCount: 2, blendMode: 'multiply', twoProjectors: 1 },
  },
];

/** A stacked look's front look, the one every per-look table reads for it. */
export const STACK_BASE: ReadonlyMap<string, string> = new Map(STACKED_LOOKS.map(s => [s.id, s.front]));

/** The look a Go of `id` sends to the back plate, if `id` is a stacked look. */
export const stackBackOf = (id: string): string | undefined => STACKED_LOOKS.find(s => s.id === id)?.back;

/**
 * The same for any look, a saved one included (PLAN 59-53): a saved copy of a
 * stack sends its origin's back look while it still has two plates, and one
 * whose second plate was taken off before saving sends none.
 */
export const stackBackFor = (id: string, settings: Partial<VisualizerSettings>): string | undefined =>
  lookOrigin(id) === id || (settings.layerCount ?? 1) >= 2 ? stackBackOf(lookOrigin(id)) : undefined;

/** Lay the stacked looks, each after its front look, from that look as laid. */
export function layStackedLooks(looks: Preset[]): void {
  for (const s of STACKED_LOOKS) {
    if (looks.some(p => p.id === s.id)) continue;
    const at = looks.findIndex(p => p.id === s.front);
    const back = looks.find(p => p.id === s.back);
    if (at < 0 || !back) continue;
    const front = looks[at];
    // A pack look on either plate makes the stack that pack's, so a pack that
    // is locked (lib/packs) stays locked behind a stack of it.
    const pack = front.pack ?? back.pack;
    // The front look's stir cord was sized for the front look's dials; a stack that names its own Turbulence or Sound Drive owes its own depth (lib/stir.ts `stirForDials`, PLAN 50l-4g).
    const settings = { ...front.settings, ...s.settings };
    looks.splice(at + 1, 0, { id: s.id, name: s.name, description: s.description, ...(pack ? { pack } : {}), settings: { ...settings, sceneMappings: stirForDials(settings.sceneMappings, settings) } });
  }
}
