# 54i-3e: tighten onsettime hop-cost bar after single-pass ear bins
Need: check
Item: 54i-3e
Waits: check line owed: onsettime hop bar 200 us (0.04 of hop, currently 0.1 in scripts/onsettime.mjs)
Added: 2026-12-17

`54i-3e` reduced `AudioFeatures.update` in `npm run onsettime` to ~81 µs at 48 kHz (1.5% of the 5.33 ms hop) and ~80 µs at 44.1 kHz (1.4% of the 5.80 ms hop), down from ~135 µs on `main` (`31fca00d`). `scripts/onsettime.mjs` currently fails only above `0.1` of a hop (~533 µs at 48 kHz). Tighten the hop bar to 200 µs (or 0.04 of a hop) once the Mac reading in `docs/plan/needs/54i-3c-onsettime-mac.md` confirms the Apple margin.
