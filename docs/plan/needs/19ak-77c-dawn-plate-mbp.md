# 19ak-77c: the Dawn-plate three on the MacBook Pro
Need: mac
Mac: mbp
Item: 19ak-77c
Run: npm run enginehop
Waits: the fix for enginehelper, helperfilm and enginehop, red on the MacBook Pro's shards only since deploy 2108
Added: 2026-12-24

The three checks are green on the Air on every deploy and red on the MacBook Pro whenever the
fifth shard lands there. The lead, not confirmed: the helper's frame clock
(`scripts/dawnplate-clock.mjs`) hands the engine frame times about 8.3 ms apart on the MacBook
Pro, so the draw gate (`src/lib/drawGate.ts`, `onceAnImage`) reads a 120 Hz screen and holds
offers the checks then wait on. Read enginehop under maclock at main with the gaps between frame
times printed, then enginehelper and helperfilm, before any fix; the Air's reading beside it is
the control.
