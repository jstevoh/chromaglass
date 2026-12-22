# 53-5b-5a: the frame reserve's edge at 120 Hz on the native Metal path
Need: mac
Mac: mbp
Item: 53-5b-5a
Run: on the XDR at 120 Hz, the native app drawing through the Dawn helper, Lava Lamp pinned at 768² and Chemical Clock pinned at 1024², sixty steps, 60 s each after a 60 s settle; then the same two in the browser (`npm run framecost -- --seconds 60 --settle 60 --no-record`) as the control
Waits: missed refreshes a minute and the median and p90 of the GPU's lag and the governor's work figure for each; whether the governor (unpinned, same looks) still settles on 768² and 1024²
Added: 2026-12-19

`FRAME_RESERVE_MS` stays 2 ms (53-5b-5): the browser at 120.5 Hz missed nothing there and the
replays in `npm run rungs` hold only from 2.0 to 2.05. A Metal run that misses at these rungs
where the browser did not is what would raise it.

Reading 2026-12-21 at `394b352` (screen locked, so a smoke test only; plan log `docs/plan/log/2026-12/21-mbp-readings.md`): browser half only: Lava Lamp held 512² (0 missed), Chemical Clock settled at 768² (93.8 missed a minute). Native half has no driver.

Reading 2026-12-22 at `4506f10` (screen on and display awake all night, checked before each run; plan log `docs/plan/log/2026-12/22-mbp-readings.md`): browser half again, screen on: Lava Lamp held 512² (768² asked "16.24 of 11 ms"); Chemical Clock held 768² (1024² "14.09 of 11 ms"). Native half still has no driver.
