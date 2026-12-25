# 50e-7: the display cut into two real halves, drawn the same and timed

Ships: 50e-7b

50e-7 asked for a timing line first and the split only if it paid. The line (#1653) and the Air's
reading (50e-7a, pair over one 1.13) said a pair of displays does build side by side on Metal, so
the next step was the one the row names: write the real halves and time them. This PR writes them,
proves they draw the one display's picture, and times them. The plate's own draw is not switched
to them; what the timing says about that is under Found.

`src/gpu/displaySplit.ts` cuts the display's fragment function between two of its top-level
statements, mechanically, for any display text (the whole one or a look's lean one). The first
half runs the statements before the cut and writes every value the rest still reads into colour
targets, four f32 to a target. The second half replays the pure statements it needs, loads the
carried values with `textureLoad` from one array texture (the display already binds 16 sampled
textures, the cap, so the carry has to be one binding), restores the locals and module privates,
and runs the rest. `displayCuts` lists what each cut would carry and `chooseCut` takes the most
even cut a device can carry.

A new check, `npm run halves`, holds it (`scripts/wgsl-split.ts`). The whole display and all 73
lean displays are cut and both halves built as pipelines. One lean display for each distinct list
of carried values (16 today: the names, the types and how many statements the second half replays)
is drawn in one pass and in two over the same noise, four seeds, and compared value for value:
786,432 values, 0 differ. Then every carried float those pictures hold (441) is turned alone and
sent through an echo, the second half's loads and restores followed by the first half's writes
with no display between, and must come back as sent with only that float turned. The pictures
alone could not say that: on made-up inputs covers, the film mix, bubbles and milk are shut, so 13
of Classic's 29 carried floats are never read by the second half, and a restore that crossed two
of them drew the same picture. Two controls: a second half over a carry nobody wrote must draw
another picture (34% of the values change, against a bar of 10%), and an echo whose restore reads
two channels the wrong way round must be caught (2,048 values wrong).

It is a check of its own because of what it costs. Written first as a part of `npm run wgsl`, it
took that check from 4 min 13 s to 10 min 23 s on the cloud's software WebGPU, in a nightly part
that already runs 19 to 25 of the 35 minutes its job is given, and the Mac shard's copy of the
same command would have asked Metal for a float-for-float picture nobody has read there. So
`npm run wgsl` is as it was (4 min 13 s, two controls), `npm run halves` takes 6 min 37 s in a
cloud session and is a nightly part of its own (`lab49`: no lab part had nine minutes to spare),
and the Macs read it by hand first (50e-7d).

Measured (`npm run wgsl -- --time`, software WebGPU, Classic's lean display, 94.5 KB):

| Cut | Carries | First / second half | Larger half over the one | Both at once over the one |
|---|---|---|---|---|
| The best a device can carry (statement 89 of 100) | 26 floats, 7 targets, 112 B a pixel | 88.0 / 21.9 KB | 0.86, 0.98, 0.91 (three runs) | 0.94, 0.94, 1.03 |
| The most even (statement 75), timing only | 60 floats, which need 15 targets | 56.8 / 66.4 KB | 0.45, 0.42, 0.53 | 0.73, 0.69, 0.71 |

## Found
- **50e-7b** (M, shipped here): the real halves, their check (`npm run halves`) and their timing.
- **50e-7c** (S, open, idea): ways to carry less that this PR did not try: replay the cheap
  texture reads in the second half instead of carrying their results; two first halves built side
  by side, each writing eight targets; a storage buffer for the carry (it loses the derivatives the
  display takes); half floats (changes the picture, so the same-picture check would have to become
  a tolerance, which is a different claim). Worth a look only if 50e-7d's Metal numbers say a half
  under 0.6 would matter there.
- **50e-7d** (S, open, Mac): the same two lines on Metal, where the compile is the real one
  (`docs/plan/needs/50e-7d-halves-compile-mac.md`): `npm run wgsl -- --time` on the Air and the
  MacBook Pro for the `display halves:` medians, and `npm run halves` for the sixteen pictures and
  the 441 carried floats on Metal, where two separately compiled halves may differ from the one in
  a last bit (the needs file says what to quote if they do). `npm run framecost` is owed only if a carriable cut passes 0.6 there.
- **50e-7e** (S, open, bug in the rig, not the app): on the cloud's software WebGPU a one-pass
  draw of the WHOLE stripped display over made-up inputs ends the GPU process about 13 s in
  (exit code 11), even over all-zero inputs and a 2×2 scissor; a 0×0 scissor survives. No lean
  display does it, and the lab draws the app's displays daily, so it is this rig's inputs meeting
  some gate nothing in the app opens together. Cause not found. The whole display's halves are
  therefore compiled and built here but not drawn; the sixteen pictures are lean displays.
- **50e-7f** (S, open, check): made-up inputs that open what the sixteen pictures leave shut. The
  third output, wall share, is one value in every picture (it is set only where the wall is drawn,
  which these inputs never reach), and covers, the film mix (`U.mixPos.z` at the film's index),
  the bubble arrays and the milk scatter are shut, so the statements behind them run in neither
  the one pass nor the two. The echo proves every value the splitter chose to carry arrives; it
  cannot prove the list is complete on a path no picture takes (a value a shut branch reads that
  the splitter failed to carry). The splitter carries by name, whichever branch reads it, so no
  such miss is known. `OUTPUTS_VARY_MIN` in `scripts/wgsl-split.ts` goes from 2 to 3 with this.
- **50e-7g** (S, open, idea): the lean second half is handed values it never uses (13 of
  Classic's 29 floats on these inputs are read only inside branches a look could strip). A carry
  cut by the look's mask would be smaller, and might let a more even cut fit 32 floats. It would
  not rescue the 0.6 bar by itself: the first half keeps the helpers (88.0 of 94.5 KB).

## Notes
- **50e-7** Closes as measured unless 50e-7c finds a cheaper carry: the cut a device can carry
  fails the row's 0.6 bar (0.86 to 0.98), because the first half keeps nearly every helper the
  display has (88.0 of 94.5 KB); the cut that passes by halves (0.42 to 0.53) must carry 56 to 60
  floats, and no WebGPU device carries more than 32 (eight rgba32float targets at 128 bytes a
  pixel; a device that asks for nothing gets 32 bytes, 8 floats). The whole display is the same
  shape: its legal cut is statement 102 of 117, 154.9 / 45.2 KB, and its even cuts need 65 floats.
- **50e-7** A cut's targets must be even-sized: the display takes derivatives, which a 2×2 quad computes,
  and the two halves must share one vertex stage and one size or the carried values land on other
  pixels.
- **50e-7** Measured rather than predicted now. #1653 predicted 0.96 for halves on the cloud from
  the pair ratio; the real halves read 0.94 to 1.03 both at once, and the larger half alone 0.86 to 0.98. Both
  at once is what this adapter pays, since it queues its builds; the larger half alone is what a
  compiler that builds side by side would pay, which is why the Macs' reading (50e-7d) decides.
- **50e-7a** The MacBook Pro's pair ratio is still unread; 50e-7d's run prints it on the same line.
- **50e-5** Untouched here. Its check (the opening time of a look the warm-up built against one it
  did not, on the Air) waits in `docs/plan/needs/50e-5-warm-opening-air.md`; with 50e-7 failing its
  bar, the warm-up is the cheaper road for a show Mac, as the row says.
