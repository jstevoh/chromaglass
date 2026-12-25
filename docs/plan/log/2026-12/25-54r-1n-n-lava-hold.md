# 54r-1n-n: Lava Lamp on hold, out of every place a show can reach

Ships: 54r-1n-n

The leak hunt (54r-1n) found the native app's page growing by 18 to 36 MB every time a show
switched into or out of Lava Lamp, on the MacBook Pro, never handed back; the bar for a show is
50 MB an hour. This PR's two earlier fixes (54r-1n-i, the liquid ring's keep objects; 54r-1n-l,
its read bytes) took it from 36 to 24.5 to 17.8 MB a look, not under the bar. The owner then
wrote: "If lava lamp is such a problem - just drop it and we can come back to it later. It's not
that compelling anyway". So the look goes on hold, behind one switch, and the hunt is parked.

`src/lib/lavaHold.ts` holds `LAVA_ON_HOLD` and its table: Lava Lamp, and the two looks made from
it (Zoom Tunnel, laid `from` Lava Lamp; Lava Lamp over Moiré Star), each with a stand-in (Oil and
Water; Moiré Star, Moiré Star). `holdLooks` runs last in `layLooks`, so every pass reads the look
as before, and moves them out of PRESETS into HELD_PRESETS: no list, picker, random pick, phone,
remote, set list editor or the native app offers them. `livePresetId` gives a saved reference
(set list, MIDI pad, sequencer step, `?look=`) the stand-in, as a retired look plays its
replacement, so a show saved with Lava Lamp still plays. The calm bucket the auto-evolve walks
skips them. The lab still opens a held look by name (`look()` in lab-entry.ts finds it in
HELD_PRESETS) and the solver seeds it as itself (`ownPreset`, not findPreset, for its dye
budget), so the Lava Lamp checks still measure Lava Lamp. A page opened with `?hold=0` lays them
as before; nothing in the app writes the word, a worker and Node keep the hold. `false` in the
file brings the look back everywhere.

The soaks (soak.mjs, nativesoak.mjs) cycle five looks by default and stop on a held look asked
by name, reading the held ids from the file's own table. jitter, halfhour and framecost drop it
from their defaults (halfhour keeps it in LAUNCH_LOOKS so every other look keeps its seed).
tippad case 2, the only look whose dish stands up, opens `lava-lamp&hold=0`. `npm run plate`
gains 5a: the held looks are out of the list, kept aside and play their stand-ins.
tippad's read of the resting dot now waits for the dot's 300 ms slide to end: on the held
look, opened through `hold=0`, it caught the dot mid-slide at (0, 1) with the settings and the
pad's own text already at 150°. soundpatch, backplate and panelRandomLooks read the held looks
beside the shelf, so a look that comes back still hears, stacks and rolls as it did; oillaid and
gridmove open Lava Lamp through `hold=0`.

## Found

- **54r-1n-n** (S, shipped here): Lava Lamp on hold. Bring it back with `LAVA_ON_HOLD = false`
  after 54r-1n-m, and put it back in the soak and jitter defaults.
- **54r-1n-m** (open) where the hunt stands, for whoever brings it back: ten minutes of Lava Lamp
  alone stayed flat (134 to 137 MB) and a Classic page reading 4 MB back every 2 s stayed flat
  (211 reads), so the growth is per switch, not per frame and not the readback path. In the
  cloud only the first visit makes pipelines and textures; a revisit makes views and bind groups
  (golook24), and about 1 MB of ArrayBuffers a round trip stay alive at grid 128, about 16 MB at
  the MacBook Pro's grid, held by something not found (golook25). Every MacBook Pro arm ran the
  look before its rework (#2056 c36e37d, #2085 deb70f6): the first step back is the 12-minute
  Classic and Lava Lamp arm on current main and on these fixes plus main
  (docs/plan/needs/54r-1n-i-keep-mbp.md). Other open Lava Lamp PRs: 2131, 2140.
- **54r-1n-n** the soak's show without Lava Lamp, then the 3 h stream-off soak: docs/plan/needs/54r-1n-n-nolava-mbp.md.

## Notes

- **54r-1n-n** not held, on purpose: the site's films and TV loops (recorded media of the look) and a look a
  person saved from Lava Lamp in Your presets (their own copy of its settings).
