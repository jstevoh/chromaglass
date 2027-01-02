# 57-93: hear the backbeat's pace, a level kick, and every strike

Ships: 57-93

`Groove.listen` now fills `feel`, `floor` and `strikes` through a new companion module, `src/lib/grooveFeel.ts` (`GrooveFeelEar`), keeping `src/lib/groove.ts` at 25.5 KB (under the 40 KB warning). The groups `feel`, `floor` and `strikes` are removed from `--owed=` in `scripts/checks.json` and its `why` line is updated.

- `feel` ('half', 'even', 'double', or null): linear amplitude rise of the snare band (`reading.db[3]`, 1–5 kHz) across the four quarters of each beat over the last 24 beats, compared at lags 1, 2 and 4 with a pooled zero-mean autocorrelation (gain-invariant, unaffected by early-lock noise) and peak-to-mean sharpness of the folded profile. Bars of 3, 5 or 7 and snareless rides (`swing`) stay null; `half-time` counted at 70 bpm answers `'even'`, `half-time-84` answers `'half'`, and `two-beat` answers `'double'`.
- `floor` (true, false, or null): per-beat kick-band rise folded modulo `beats` (`3`, `4`, `5` or `7`), dividing each fading sum by its own fading count to remove recency skew. True at least-to-most ratio >= 0.75 (0.65 to stay), false at <= 0.60 (0.70 to stay) with paired t >= 2.2 (1.5 to stay) once 8 beats are folded, null while unsure.
- `strikes` (beats from the one, heaviest first, or null): quarter-beat kick-band rise normalised by the fading peak (so a sparse one-drop is not clamped relative to lighter bass notes). A circular local peak over 0.50 of the heaviest (0.42 to stay) and at least 3× the bar's median floor counts; steady eighth- or quarter-note bass lines stay out. A 4-beat bar that is not `floor` and repeats both its active low-end strikes and its single-beat chroma change every two beats (`half-time` at 70 bpm) folds onto two beats using `grid.now.half`, returning `[0, 1.25]`. Where the one is known and is itself a strike, another strike takes the lead only when it outweighs the one by at least 10 % (6 % to stay), matching `barGrid.ts`'s `findHeavy`. One array is kept and mutated only when the answer changes, with no per-frame allocation.

Measured before (`f7e21109a`) and after on `npm run groove`:
- Before (`--owed=five-fast,split,swing,feel,floor,strikes,phrase`): `all 161 passed, 82 owed`; `Still owed: five-fast 2 of 5 lines, split 14 of 28 lines, swing 15 of 30 lines, feel 10 of 20 lines, floor 17 of 34 lines, strikes 13 of 26 lines, phrase 11 of 22 lines`.
- After (`--owed=five-fast,split,swing,phrase`): `all 201 passed, 42 owed`; `Still owed: five-fast 2 of 5 lines, split 14 of 28 lines, swing 15 of 30 lines, phrase 11 of 22 lines`.
- Unchanged: `barweight` `204/277 checks passed`, `downbeat` `91/91 checks passed`, `rockbeat` `rockbeat: all ok`, `accentlooks` `81/81 checks passed`.
- Multi-seed stress check (seeds 1–3, 18 songs, plus 8 songs at −20 dB and an 8 s silence dropback): all `feel`, `floor` and `strikes` checks met >= 70 % right and <= 5 % wrong; −20 dB matched 0 dB; `house` dropped back to `{feel:null,floor:null,strikes:null}` after silence; `swing` and odd/3-beat bars kept `feel` null 100 % of the time; `strikes` kept a single array reference.

Domains: `src/lib`, `scripts` (`scripts/checks.json` `--owed=` and `why` only). Nothing is wired into the engine or any look and `BarNow` keeps counting 3 or 4, so nothing seen or heard changes and there is no phone part.

## Found

- **57-93** (fixed here): `Groove.trackBeats` had no recovery when its initial beat anchor locked at a tempo over 4 % away from the settled grid (`tresillo` and `waltz` stayed stuck at `anchorIndex = 2` for the entire song because `beatLikeCount` never dropped). Re-anchoring after disagreement persists past `max(3.0, 4 * period)` recovers both without disturbing `twelve-eight`'s brief mid-song slip.

## Notes

- **57-93**: on `free` seed 3 (outside the default seed 1 run), `groove.now.beats` was briefly non-null for 195 frames while `feel`, `floor` and `strikes` remained null on every frame.
- **57-93**: `twelve-eight`'s `floor` sits at 71 % (right over 70 %) because `groove.now.beats` is 4 for 73 % of the song due to the grid's mid-song slip.
