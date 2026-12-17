# 47p-7c-2t-b, 50e-4b and 19ak-64c: the MacBook Pro's readings of 2026-12-17

Ships: 47p-7c-2t-b, 47p-7c-2t-f, 50e-4b

Three needs the MacBook Pro (Apple M5 Max, Metal 3) alone could answer, taken in one held session
under maclock at `main` `edde3b3`, plugged in, the screen awake and unlocked at every check. Their
need files are deleted here.

**47p-7c-2t-b, the grid move 512² ⇄ 768² at 120 Hz.** Headed (`--headed`; headless Chromium paces
at 60 Hz on this screen, 16.6 ms, so a headless run cannot answer the question), refresh read
7.6 to 8.2 ms, the GPU at 0% before and after, nobody at the keyboard. The shipped move (built
beside, carried across) meets the bar, no gap over 2 refreshes at the move, at all four moves:
lava-lamp → 768² 1.09 refreshes (8.9 ms), → 512² 1.21; chemical-clock → 768² 1.19, → 512² 1.18;
nothing built on the frame; the new grid up in 125.5 to 130.3 ms; 25/25 ok. The old in-place move
(`--query swap=0`, 21/23, its two FAILs the control's own "nothing built on the frame" at both
climbs to 768², 11 pipelines built there) reads 2.2 refreshes (16.7 ms) at lava-lamp → 768² and
1.99 at chemical-clock → 768², 1.12 to 1.18 going down, new grid up in 20.6 to 25.5 ms. So here
the build beside saves about one dropped frame on the climb. The 724 ms stall did not come back
under the old move today: the log shows the same 11 pipelines built about 6 s before each climb
in that run, so Metal's cache was likely warm (the Air's read of 2t found the stall is the
cold-cache case); untested. Gaps before each move and once settled were 1.13 to 1.24 refreshes in
both runs, so the Mac was not too busy to judge. Each build ran once.

**47p-7c-2t-f.** Plugged in, lava-lamp held 768² once settled at 1.15 refreshes (bar 2.5),
against 4.59 on battery on 2026-12-11: the grid holds there, and the governor's climb was right.

**50e-4b, the lean display's compile times** (`npm run wgsl -- --time`, one run of four rounds,
medians; another app kept the GPU near 21% during it). Whole display 383.3 KB:
pipeline 1991 ms (2025, 1985, 1996, 1986), module 22 to 24 ms. Classic's lean display unstripped
382.6 KB: 879 ms (879, 879, 874, 879), module 22 ms. Stripped 85.1 KB: 747.5 ms (747, 745, 752,
748), module 9 to 10 ms. The strip step itself: the falses 9.5 to 10.7 ms, the strip 2.7 to 6.2 ms.
Against the Air's 50e-4 row (lean 1.01 s, whole 2.11 s) the show Mac builds the stripped lean
display in 0.75 s and the whole one in 1.99 s: the lean display saves about 1.24 s of a cold
opening here, and the whole display costs about the same on both Macs.

## Notes
- **19ak-64c** The MacBook Pro's reading of `npm run splitcarry` after #1648's fix: 22/22 ok.
  "old: the whole dye the same both ways" 2.15e-6 on a largest cell of 7.09, 3.03e-7 of it (bar
  1e-6; 5.8e-5 at `f05739c`); old oil's share 6.73e-8; thin: whole dye 3.69e-7, oil share 3.70e-7,
  one pass 0.258 against 0.404 ms (0.64, bar 0.95); air: whole dye 4.64e-7, oil share 3.10e-7. No
  GPU errors. The fix holds on Metal, so 19ak-64c-2 (the filter's other two gates) is not needed
  for this check.
- **50e-7a** This run was at `edde3b3`, before #1653 added the pair-over-one line, so it printed
  no pair ratio. 50e-7a's need (the Air's) stands; the MacBook Pro's pair row comes with the next
  `wgsl -- --time` there.
- **50e-4b** The need asked for medians of 3 runs × 4 rounds, but its `Run:` line is one command,
  so the batch took one run of four rounds; the four rounds agree within 2% on every row.
