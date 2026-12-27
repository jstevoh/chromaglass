/**
 * Lava Lamp on hold (PLAN 54r-1n-n).
 *
 * What was asked. On 2026-12-24 the native app's page grew its memory by
 * about 18 to 36 MB every time a show switched into or out of Lava Lamp, on
 * the MacBook Pro, and never gave it back (PLAN 54r-1n, the leak hunt). The
 * bar for a show is 50 MB an hour. Two fixes for what the hunt found (the
 * liquid ring's keep objects, 54r-1n-i, and its read bytes, 54r-1n-l) took
 * the growth from 36 to 17.8 MB a look, but not under the bar. The owner
 * then wrote: "If lava lamp is such a problem - just drop it and we can come
 * back to it later. It's not that compelling anyway". So the look leaves
 * every place a show can reach it, and the hunt is parked where it stands.
 *
 * Where the hunt stands, for whoever brings the look back. Ten minutes of
 * Lava Lamp alone with no switches stayed flat (134 to 137 MB), and a
 * Classic page reading 4 MB back from the GPU every 2 s stayed flat too, so
 * the growth is per switch into or out of the look, not per frame and not
 * the readback path. In the cloud only the first visit makes pipelines and
 * textures; a revisit makes views and bind groups, and about 1 MB of
 * ArrayBuffers a round trip stay alive at grid 128 (about 16 MB at the
 * MacBook Pro's grid), held by something not yet found (54r-1n-m). Every
 * one of those readings ran the look as it was before its rework (#2056,
 * #2085), so the first step back is to rerun the 12-minute Classic and Lava
 * Lamp arm on the reworked look before hunting further.
 *
 * Why a switch and not a removal. The look is finished, judged work the
 * owner kept ("Lava Lamp kept" in an earlier review) and wants to come back to, and
 * the owner's rule is that no work is thrown away. Its tables (dyes, tools,
 * liquids in presetPlate.ts, its beat in presetsBeat.ts, its light in
 * presetsRetune.ts) and its seed (sim/fluidSimulation.ts) all stay, so the
 * lab and the album still draw the real look, and `false` here puts it
 * back everywhere in one word, as lib/vortexHold.ts does for Vortex Rings.
 *
 * Where it is read, each the only door to the look from there:
 *  - presetsLay.ts: after every look is laid, `holdLooks` takes the held
 *    ones out of PRESETS into HELD_PRESETS, so no list, picker, random
 *    pick, phone, remote, set list editor or the native app offers them;
 *  - presets.ts `livePresetId`: a saved reference to a held look (a set
 *    list, a MIDI pad, a sequencer step, `?look=`, a remote's cue) plays its
 *    stand-in, exactly as a retired look plays its replacement, so a show
 *    saved with Lava Lamp in it never stops on a missing look;
 *  - lib/evolution.ts: the calm bucket the auto-evolve walks skips them.
 * The soak scripts (scripts/soak.mjs, scripts/nativesoak.mjs) cycle the
 * show's looks without Lava Lamp by default, so a soak reads the show that
 * will play.
 *
 * The derived looks go with it: Zoom Tunnel (moire-tunnel) is laid `from`
 * Lava Lamp and carries its wax and liquids, and Lava Lamp over Moiré
 * Star (stack-lava-star) runs Lava Lamp on its front plate, so either would
 * bring the switch back. Their stand-ins keep what a show placed them for:
 * Oil and Water is the other slow two-liquid look, and Moiré Star keeps the
 * fringes.
 *
 * Not held, on purpose: the site's films and TV loops (lib/siteFilms.ts,
 * lib/tvLoops.ts, lib/landingMedia.ts) are recorded media of the look, not
 * the look running in a show. A look a person saved from Lava Lamp in Your
 * presets keeps its own copy of the settings and still plays; that is their
 * own look, and the owner's ask was about the built-in one.
 */
import type { Preset } from '../presets';
import { REMADE_LOOKS } from './remadeLooks';

/**
 * `true` holds the looks; `false` brings them back everywhere. One door stays open while
 * they are held: a page opened with `?hold=0` lays them as before, so a check of the app
 * that is about Lava Lamp itself (tippad's dish that stands up, the only look with
 * plateUpright 1) can still open it. Only a page reads it: a worker, Node and the lab
 * keep the hold, and nothing in the app writes the word, so no show reaches it.
 */
const PAGE_OPENS_HELD = typeof window !== 'undefined' && typeof location !== 'undefined'
  && new URLSearchParams(location.search).get('hold') === '0';
export const LAVA_ON_HOLD = !PAGE_OPENS_HELD;

/** Each held look's id, and the look a saved reference to it plays while it is held. */
export const LAVA_HELD: Readonly<Record<string, string>> = {
  'lava-lamp': 'oil-and-water',
  'moire-tunnel': 'moire-star',
  'stack-lava-star': 'moire-star',
};

/** The held looks, and a look made again under another id (lib/remadeLooks.ts), taken out of PRESETS by holdLooks; the lab still finds them here. */
export const HELD_PRESETS: Preset[] = [];

/** Takes the held looks out of the laid list, once, after every pass has run. */
export function holdLooks(presets: Preset[]): void {
  for (let i = presets.length - 1; i >= 0; i--) {
    if (heldStandIn(presets[i].id) === presets[i].id) continue;
    HELD_PRESETS.unshift(presets[i]);
    presets.splice(i, 1);
  }
}

/** The id a reference to a held look plays while it is held; any other id unchanged. */
export function heldStandIn(id: string): string {
  return REMADE_LOOKS[id] ?? (LAVA_ON_HOLD ? (LAVA_HELD[id] ?? id) : id);
}
