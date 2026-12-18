# 55-25: check blackout-chip inside desk-preview and ride-dimmer value kept greyed
Need: check
Item: 55-25
Waits: check move owed (`scripts/rowfade.mjs:596`) and check line owed for `blackout-chip` placement inside `desk-preview` and `ride-dimmer` keeping its value greyed under Blackout
Added: 2026-12-18

`55-25` moves `blackout-chip` into the plate's own frame (`preview.frame`, stacked under `macro-zoom` if zoomed) and decouples Blackout from `settings.dimmer` so `ride-dimmer` (and Settings → Master's Dimmer) stays at its set percentage, greyed (`data-muted="true"`).

- `check move owed`: `scripts/rowfade.mjs:596` (`'the blackout and its fade, every tick'`) pins the removed `const fadeDimmer = ... dimmer: from + (to - from) * e })); laterWrites.mark(['dimmer'], showNow())` pattern from when Blackout wrote `settings.dimmer` directly. With `55-25`, Blackout uses independent `blackoutGain` multiplied in `effectiveSettings` without touching `settings.dimmer`, so a Back cannot overwrite Blackout and `fadeDimmer` no longer exists.
- `check line owed`: add a line in `scripts/layout.mjs` that toggles Blackout on Perform (1440×900 and 1280×800), verifies `[data-testid="blackout-chip"]` sits wholly inside `[data-testid="desk-preview"]` with 0 px overlap on `[data-testid="desk-tabs"]` (and 0 px overlap on `[data-testid="macro-zoom"]` when zoomed), and verifies `[data-testid="ride-dimmer"]` keeps its pre-blackout percentage and `data-muted="true"`.
