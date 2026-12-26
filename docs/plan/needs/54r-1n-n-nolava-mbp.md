# 54r-1n-n: which kind of memory climbs in the native app's page over three hours?
Need: mac
Mac: mbp
Item: 54r-1n-n, 54r-1n, 13-native-11
Run: npm run nativesoak -- --show --minutes 180
Waits: the page's whole `footprint` table (every category, not totals) saved once a minute beside the run, to name what the late steps are made of; the bar is footprint and WebKit Malloc each under 50 MB an hour
Added: 2026-12-25

Under the film lock with `--timeout 12600`, and no heap, vmmap or leaks during it. `footprint` is safe.

Read twice so far, both over the bar on footprint. 12-24, 60 minutes at `ba8e22293`, stream on:
WebKit Malloc +38 MB an hour, footprint about +100. 12-25, 180 minutes at `1b152166c`, `--show`: the
soak itself passed; Malloc +46.5, footprint +84.8, most of it in a step of 79 MB (Malloc) at minute
120 and one of 171 MB (not Malloc) at minute 162. Only totals were kept, so neither step has a name
(plan log `docs/plan/log/2026-12/26-native-show-soak-growth.md`).
