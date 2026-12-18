# 54i-3c: the ear's hop cost on an Apple core, after the kept-order thresholds
Need: mac
Mac: any
Item: 54i-3c, 54i-3e
Run: npm run onsettime
Run: npm run onsettime # 54i-3e branch: cloud node median 81 us @ 48 kHz (1.5%), 80 us @ 44.1 kHz (1.4%)
Waits: nothing held (the cloud's node read decided it); the Apple row of 54i-3c and 54i-3e, the nearest to a phone's core until `onsettime -- --app` has a WebKit half (54i-3b)
Added: 2026-12-17

The cloud read 213 µs a hop at 48 kHz before (4.0% of the 5.33 ms hop) and about 172 after
(3.2%); the seventeen detectors alone went from about 87 µs a hop to about 5. After `54i-3e`,
the cloud median dropped from 135 µs (main at 31fca00d) to 81 µs at 48 kHz (1.5%) and 80 µs
at 44.1 kHz (1.4%). Wanted: the two "a hop costs the audio thread" lines from a Mac, and the
same once a phone can be read.
