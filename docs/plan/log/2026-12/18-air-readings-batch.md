# 46d, 46e-7e-2 and ten more: the Air's readings of 2026-12-18

Ships: 46d, 46e-7e-2

Thirteen owed Mac readings (ten for the Air, three for any Mac) taken in one batch written by
`npm run needs -- batch --mac air`, under maclock, on the MacBook Air (Apple M4) at `main`
`6bc42b922`, in a fresh worktree, from 07:07Z to 09:07Z. Twelve finished; the last
(12-tv-loops-5u-c) was cut 2 s in by the batch's `--timeout 7200` and stays a need. Ten need files
are deleted here; 47p-7c-2l and S16 stay (below), with a dated line each.

**46d, every look's step at 768², costliest first** (`npm run stages -- --looks all`, 32 looks in
16 minutes; frame / step / draw ms, steps a second). splodascope 479.8 / 534.64 / 14.61 / 2.0;
oil-and-water 468.4 / 442.26 / 14.40 / 2.4; clock-glass 428.5 / 439.07 / 10.15 / 2.2; classic
275.3 / 274.63 / 8.21 / 3.5; solar-flare 196.9 / 153.41 / 18.07 / 5.5; lace-run 181.2 / 149.50 /
8.12 / 6.0; neon-coral-reef 121.6 / 85.27; home-movie 118.6 / 88.39; bass-drop 115.6 / 75.76;
fractal-dream 113.3 / 69.36; lava-lamp 112.4 / 83.48; jellyfish-bloom 109.4 / 73.24; acid-trip
105.2 / 69.58; crowd-plate 99.7 / 78.29; ferro-paint 97.0 / 73.44; microscopic-chaos 96.6 / 59.36;
magnet-garden 90.6 / 66.97; stardust-collapse 82.1 / 32.64; milk-marble 80.1 / 58.71; red-cabbage
78.8 / 53.92; galaxy 78.5 / 33.95; soap-film 78.4 / 53.53; cyberpunk 76.7 / 51.70;
velvet-underground 76.0 / 57.83; comet 74.8 / 47.03; aurora-borealis 68.7 / 32.87; cell-bloom 62.2
/ 44.18; chemical-clock 50.6 / 32.22; roy 49.0 / 30.36; macro-bead 44.9 / 37.97; saffron-lace 40.7
/ 22.03; turing-print 37.7 / 16.30 (2.0 to 27.5 steps a second). Advecting the dye is the costliest
stage almost everywhere (splodascope 347 ms a step, clock-glass 256, oil-and-water 160); the
ferrofluid looks (ferro-paint, magnet-garden) are led by the phase stage at 27 to 30 ms, and
home-movie, crowd-plate, milk-marble and soap-film by Marangoni. The JSON was lost: the worktree
had no `scratch/` and the write threw after the table printed. `stages` now makes the folder.

**46e-7e-2, full Speed at thirty, Air, unpinned** (`framecost --looks classic,lava-lamp --query
set=globalSpeed=0.3`). The carries never capped: capped steps 0 → 0 on both looks, peak 0.77 and
0.76 grids a second (6.6 and 6.5 cells a step at 256²/30), grid or rate fell 0 times beside capped
steps, governor moves for the carries 0. The governor still stepped 512² → 384² → 256² in the
first 14 s, on work (Classic 34.4, 78.2, 37.8 ms; Lava Lamp 36.2, 33.2, 26.5 ms), and held 256²/30
at 17.0 to 17.5 ms a frame. GPU passes 5.52 ms (solver 4.80) and 8.72 ms (solver 5.02, plate
3.28). So the Air's drop to 256² at full Speed is the step's cost, not the carry cap.

## Found
- **46u-b** (S, open, Mac): on the Air at `6bc42b922` comet and saffron-lace now read the lean
  display equal to the whole one, but the full table has three others off: milk-marble (plate, 3
  of 35 effects kept) 1 of 102400 bytes, red-cabbage (plate, 5 of 35) 1 byte, roy (closeup, 2 of
  35) 3 bytes. Same question as 46u: which gate's folding moves Metal's sum.

## Notes
- **13-native-1g** Four macshell runs (one built, three `--no-build`): part 3b asked 1280x720 on
  a 1920x1080 wall and drew 640x360 bgra8unorm every time. Not fixed; the size steps as before.
  The same runs also failed "Record take plays" (0.0 s at 1440x900, ffprobe 135 to 142 frames "in
  0.0 s") and the MIDI clock (121.44 and 130.80 BPM against 120). Projector 30.7 presents a
  second, GPU 1.43 ms, latency 57.3 ms; frames drawn, sent, taken 351/351/351 in 10 s.
- **47z-2c** First 512² reading on Metal: 60 s wall (bound in the plate shard is 20 min). 2 of
  6 (3 owed). Counts 7 → 5 → 2 at rates 2, 4, 8 (ratio 0.29 against 2.52); exponent -1.548
  against -1/3 (R_max 57.05 → 13.84 → 6.68 cells, σ/8 at rate 4 4.55, ratio 0.33); 0 drops at
  ≤ 0.67 cells at rate 8; pool line fails, speed scales (rmsVel 0.78 → 1.56 → 3.08). This is the
  "before" for 53-16.
- **47p-7c-2l** Six jitter takes, 77 minutes. Submit take, controls clean twice: hitches a minute
  classic 32.7 / 9.9, soap-film 63.4 / 59.4, oil-and-water 64.4 / 25.8, chemical-clock 141.7 /
  277.4, lava-lamp 34.7 / 24.8, ferro-paint 72.3 / 37.6. The plain take's twin control read 747.8
  and 431.6 a minute and missed its planted misses, so this batch cannot decide; need kept.
- **48t-9** gardenpump and garden on Metal: 18/18.
- **50e-5** openingtime, both runs exit 0: median to first step 7.16 s as shipped, 8.73 s at two
  lanes, 5.81 s at six; the slowest build is the lean display (bgra8unorm) at 1 to 1.6 s.
- **50e-7a** Air: the pair over one 1.13, so two display builds run side by side; halves
  predicted at 0.57 (50e-7's bar 0.6). Whole pipeline 2.1 to 2.4 s, stripped about 0.8 s. The
  MacBook Pro's row is still owed.
- **53-3k-1** joinpace 4/4 on Metal: 120 0.756 s, 60 0.765, 30 0.790 (30/60 1.033, 60/120
  1.012); filmrate ok at 2.18×, control ok.
- **54i-3c** Apple row: a hop costs the audio thread 75 µs of 5.33 ms (1.4%) at 48 kHz and 76 µs
  of 5.80 ms (1.3%) at 44.1 kHz; 15/15.
- **S16** macshell has no step that restarts the GPU process with a film on the wall, so it
  cannot answer the native half; need kept with that line.
- **50t** A full Air batch of these thirteen takes about 2 h 10 min; give it `--timeout 9000`.
