# 53-20a: red owed checks for the soap film's drain and the soap's front

Ships: none

Two new checks, each red on main by owed lines that print their pass mark, so Antigravity can be
briefed to build what they ask (the 50r pattern).

- `npm run soapdrain -- --owed=collapse,border,black` (logic, node, about 38 s) on
  src/lib/soapFilm.ts. Green now: the reader's known answer (a made power-law collapse reads
  m 1.40 and spread 0.00; a made falling front fails, spread 1.96), volume plus drained kept to
  2.3e-14, the drain thins the film (800 to 146 nm in 600 s), a black spot laid with no gravity
  stays put (36 cells, row 40.5, over 60 s). Owed: `collapse` (Monier 2024's self-similar drain:
  main's shape spreads 8.86 at z/H 0.76, S(0.9)/S(0.3) 0.01, m 0.83), `border` (32f-2: no
  `borderRadius`, and the border's suction does not follow σ/r: a 3 mm border drains 0.97 of
  what a 1 mm one does by 600 s, where the pass mark is 0.2 to 0.9), `black` (32g-2b: the first
  cell falls under 4 nm at 18 s and reaches 0.00 nm; a laid black spot's lowest row sinks 4 mm
  where it should rise 5 mm or more, and it grows from 36 cells to 1108 of 2048 in 60 s where
  the mark is half to twice what was laid). Without `--owed`: 4/7, exit 1; an unknown owed id
  is a FAIL line.
- `npm run soapfront -- --owed=front,slows,carry` (lab45, SwiftShader, about 25 s) on the lab's
  solver. Green now: the front reader's known answer (a dome of soap 1 laid at r 0.15 and 0.3
  reads its 0.05 edge, 29.2 and 58.5 mm, as 29.7 and 57.8), the soap kept (0.000%), the front
  the same at 128² and 256² (each read at its own N through `readField('mix', 'gpu')`, since the
  logical read downsamples to the plate's 128) and at 60 and 30 Hz, no front with Soap Bursts
  at 0. Owed: `front` (38c-1: 40 mm or more by 0.4 s at 0.05 to 0.6 m/s; main reads 6.3, 6.3,
  7.8 mm at 0.1, 0.2, 0.4 s), `slows` (the speed falling as it spreads, ratio 0.45 to 0.9;
  Jensen 1995's 3/8 law reads 0.65, his 3/4 law 0.84, a capped constant speed 1.0) and `carry`
  (a ring of dye laid at 14 to 16 mm carried 5 mm or more outward by the front, under 1 mm with
  Soap Bursts at 0; main's ring sits at 15.1 mm both ways). Without `--owed`: 4/7, exit 1.

One check-skeptic pass found six ways these could pass on nothing; all six are closed (the σ/r
control on `border`, the radius read after the drain, a NaN spread read as a failure, the black
spot's lowest row instead of its centroid, the dye-carry line, the grid read at N).

## Found
- **53-20a** (M, open): the soap film's drain as Monier 2024 measures it and its bottom border as
  a reservoir that grows and sucks as σ/r (32f-2), in src/lib/soapFilm.ts and its WGSL port with
  `npm run soapgpu` held to 5%; answers `npm run soapdrain`'s `collapse` and `border` lines. The
  split the 53-20 audit (row 20 of 53-speed-then-visuals-2.md) suggested.

## Notes
- **32f-2**: its known answer is `npm run soapdrain`'s `border` line: a `borderRadius` on the film
  that starts at the `border` option, never shrinks, holds what drained as
  (2 − π/2)(r² − r0²) × the width within 10% at 200, 400 and 600 s, and pulls as σ/r, so a 3 mm
  border drains 0.2 to 0.9 of what a 1 mm one does.
- **32g-2b**: its known answer is `npm run soapdrain`'s `black` line: no cell under 4 nm, a laid
  spot's black film 4 to 10 nm and within 1 nm from 30 to 60 s, its centre and its lowest black
  row both risen 5 mm or more, its area half to twice what was laid. Brief held until 53-20a
  merges (same file).
- **38c-1**: its known answer is `npm run soapfront`'s `front`, `slows` and `carry` lines; the PR
  that answers them also moves `npm run soap` line 4 (written on the explicit cap's 4·D_cap·t)
  and asks the owner's eyes on the soap and milk looks through a needs file.
