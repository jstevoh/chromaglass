# 53-5b-5: the frame reserve, set from the two Macs' readings (kept at 2 ms)

Ships: 53-5b-5

53-5b-5 asked to set `FRAME_RESERVE_MS` (`src/lib/governor.ts`, 2 ms) from the 120 Hz Mac's
53-5b-4 reading, where the GPU's lag behind submit less the governor's work figure was 2.2 to
2.7 ms. Read against the code and the replays, the reading supports the 2 ms that is there:

- **The 60 Hz Air cannot set it.** The average's line is `(11 + reserve) × R / 16.7 − reserve`,
  11 ms at 60 Hz whatever the reserve is; only screens off 60 Hz feel it, and 120.5 Hz is the
  only one read.
- **The reading is an upper bound, not the cost.** Lag includes the time a frame waits behind the
  one before it, which the work figure leaves out, and that run missed no refresh at 2 ms in any
  of its six looks and screens. Nothing in it shows 2 ms dropping frames.
- **The replays pin the reserve to 2.0 to 2.05 ms.** `npm run rungs` swept in steps of 0.05
  (baseline 202/202): 1.0 → 198, 1.5 → 199, 1.8/1.9/1.95 → 201 (46e-4: mid takes 120 steps at
  120 Hz), 2.0 and 2.05 → 202, 2.1 → 201 (47p-7c-2r: Lava's quiet 512² stops climbing to the 768²
  the Mac held with no misses), 2.15 and 2.2 → 200 (plus 46e-3: Classic at 90 and 165 Hz ends
  lower than at 60), 2.4/2.45/2.5 → 197 (plus 46e-4 at 120 Hz and both 47p-7c-2s lines),
  2.7 and 3 → 194. Raising it to the reading would trade outcomes measured on the Mac at 2 ms for
  a margin no reading asked for.
- **No reserve per refresh rate:** one off-60 screen read, one number.

So the constant stays 2 and the governor's comment now says why, with the sweep and the lines
that hold each side of it.

## Found
- **53-5b-5a** *(Claude Code; S, mac: mbp)* read the reserve's edge on the native Metal path:
  at 120.5 Hz, the rung the line lets in last for Lava Lamp (768²) and Chemical Clock (1024²),
  count misses with the show drawing through the Dawn helper. A miss there where the browser held
  is the first reading that would move `FRAME_RESERVE_MS` (need filed).

## Notes
- **53-5b-4**: its lag − work of 2.2 to 2.7 ms is read in 53-5b-5 as an upper bound on the
  per-refresh cost (it holds queue wait), consistent with the 2 ms fit.
