# 50c-2j: framecost says how long the engine waited to start

Ships: 50c-2j

`untilRunning` has always handed back how long it waited and the longest stretch with no beat,
and `framecost` kept only pass or fail, so 50c-2f's Mac need could say a film under
`engine=worker` started inside 45 s and not when. Each look's summary now opens with a `start:`
line, and `framecost.json` carries `{ ok, waited, gap, why }` as `looks[].running`.

Run in the cloud (`npm run framecost -- --headless --no-record --looks classic --seconds 3`),
where software WebGPU never beats: `start: NEVER steady after 45.1 s of waiting …, longest gap
with no beat 45.08 s`, beside the problem line that was all there was before. A healthy start
has not been read; the next `framecost` run on a Mac prints it.

## Found
- **50c-2l** (S, open): `scripts/tvloops.mjs` is 40.1 KB, just past the 40 KB warn line of `npm run sizes`; its judge half can move to a module beside it. It was filed in the worker-films entry under 50c-2j, an id the framecost item already had, so the plan never gave it a row.

## Notes
- **50c-2f**: `waited` is not the engine's start time. It counts from `framecost`'s call, 9 s after the screen is filled, and cannot read under `untilRunning`'s 11 s settle unless a 3 s gap with no beat was seen first. It separates a late or stalled start from a healthy one, and nothing finer.
