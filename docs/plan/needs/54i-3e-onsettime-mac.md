# 54i-3e: the ear's hop cost on an Apple core after single-pass bins and 15-frame median
Need: mac
Mac: any
Item: 54i-3e
Run: npm run onsettime
Waits: nothing held (cloud node and eargc decided it); the Apple row of 54i-3e after `54i-3c` read 75 µs at 48 kHz (1.4%) and 76 µs at 44.1 kHz (1.3%) on the Air; still nearest to a phone's core until `onsettime -- --app` has a WebKit half (54i-3b)
Added: 2026-12-18

`54i-3c` (`docs/plan/log/2026-12/18-air-readings-batch.md`) measured 75 µs at 48 kHz (1.4% of the 5.33 ms hop) and 76 µs at 44.1 kHz (1.3% of the 5.80 ms hop) on the Air before `54i-3e`. In cloud node, `54i-3e` cut the hop cost from 135 µs (`main` at `31fca00d`) to 81 / 80 µs median on a noisy runner and 50 / 49 µs on a quiet runner. Wanted: the two "a hop costs the audio thread" lines from a Mac after `54i-3e`, and check whether `docs/plan/needs/54i-3e-onsettime-bar.md` can tighten the hop-cost bar.
