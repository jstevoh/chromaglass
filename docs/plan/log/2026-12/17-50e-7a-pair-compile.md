# 53-12d-2 and 50e-7: the plate pass split, and does a pair of displays compile at once

Ships: 53-12d-2

53-12d-2 still read "open in PR #1206": that PR (the plate shader split into 13 modules under
`src/gpu/wgsl/plate/`, byte-identical on all 80 variants) merged 2026-12-06, and per-look
compilation of the display shipped as 50e-2 (#1450), 50e-3's strip (#1602) and 50e-6b's wider mask
(#1646). Both halves of the row are done; what stays open of the display's speed is 50e-5 to 50e-7.

The split that remains is 50e-7's, the display in two passes so the halves compile side by side.
Its first gate is a line in `npm run wgsl -- --time`: each round now builds two salted copies of
Classic's stripped lean display at once and times them to the later one, against the one built
alone in the same round. On the cloud's software WebGPU (four cores) the pair took 2078, 2864,
2668 and 2715 ms against 1384, 1483, 1369 and 1423 ms alone: ratio 1.50, 1.93, 1.95, 1.91,
median 1.92. There the builds queue one behind the other, so two halves would cost about 0.96 of
the one, far over the 0.6 bar. The Macs decide: a needs file asks the Air for the line, and the
MacBook Pro's 50e-4b run prints it too.

## Found
- **50e-7a** (S, open, Mac): the pair-over-one ratio on the Air and the MacBook Pro
  (`docs/plan/needs/50e-7a-pair-compile-mac.md`). Under 1.2 there, write the halves and time them;
  near 2, close 50e-7 as "no parallel compile" unless a half compiles in under half the time.

## Notes
- **50e-7** The plan row's "Dawn builds async pipelines on worker threads" does not hold on the
  cloud's SwiftShader: two builds at once took 1.92 of one. Whether it holds on Metal is 50e-7a.
- **53-12d-4** The ≤52 pipelines bar is 53-12d-4's, untouched here: the display is one pipeline
  whichever way it compiles.
