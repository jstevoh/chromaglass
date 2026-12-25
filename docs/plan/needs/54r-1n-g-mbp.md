# 54r-1n-g: does the native app hold its memory with the stream off?
Need: mac
Mac: mbp
Item: 54r-1n-g
Run: at this PR's merge commit or later (with 54r-1n-f in), under maclock, `npm run nativesoak -- --no-stream --minutes 20 --look-minutes 1`, then the 3 h soak `npm run nativesoak -- --no-stream`; WebContent footprint and WebKit Malloc every 2 min (`footprint`, never `heap` or `vmmap` during a run) into ~/cg-scratch/leak-looks/fix-nostream/ and the soak's own folder
Waits: WebKit Malloc grows under 1 MB a look over the 20-minute arm, and the 3 h soak passes its memory mark with the stream marks printed as not judged
Added: 2026-12-24

The show runs live on a projector, with no stream or recording. What grows here is show-critical;
what grows only in the stream-on arm (54r-1n-f's needs file) waits until after the show.

Reading 2026-12-25 on the MacBook Pro at `0ea4fc01d` (plan log `docs/plan/log/2026-12/25-mbp-readings-third.md`), 20-minute stream-off arm: exit 1 on the look-on-the-glass mark only, which cannot pass at `--look-minutes 1` (54r-1n-g3). WebKit Malloc +2.8 MB a look over the arm (mark: under 1), 0.6 over minutes 10 to 20. 3 h soak still owed.
