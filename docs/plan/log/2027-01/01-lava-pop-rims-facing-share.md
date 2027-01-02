# 38h-16dq: why Lava Pop's rims stand wavy at 768², and a check that sees it

Ships: none

A diagnosis, its probe and its check; the build is 38h-16dq-1, briefed under Found.

The owner's four-minute films of Lava Pop showed drops with lobed rims, and
38h-16dq asked why. The thread before this one found that the toothed oil at
768² was the thirty-step shatter (53-16r, mended by holding sixty), and that
what is left is the thin lamp oil's rims standing three to four times wavier
than the old oil's on 768² at sixty steps, with or without music. This entry
is the cause of that, measured, and a check that is red for it.

**The measure.** `rims()` in `scripts/crowdbodies.mjs` reads each drop's rim as
a radius at 128 angles and gives the height of the waves from four round the
rim up, root mean square, as a share of the radius. Below, "wavy" is that
figure for the ninth drop in ten, at 10, 30 and 60 s of the look's own hand in
the lab (`scripts/crowdlife.mjs`), with its mean. The owner's MacBook Air,
today's `main`, one run an arm, 109 to 132 rims read on 768² and 85 to 93 on
512².

| arm | tension step S (cells³ a step) | facing share | widest width, cells | wavy at 10, 30, 60 s | mean |
|---|---|---|---|---|---|
| 768², thin oil (shipped) | 222 | out | 8.27 | 2.6, 1.8, 1.9% | 2.10 |
| 768², thin oil, widths left the mean gap's | 222 | out | 7.42 | 1.9, 1.6, 2.1% | 1.87 |
| 768², thin oil, facing share kept whole | 222 | whole | 8.27 | 1.0, 0.4, 1.1% | 0.83 |
| 768², thin oil, neither comes in | 222 | whole | 7.42 | 0.9, 0.5, 1.1% | 0.83 |
| 768², old oil (Oil Thickness 0.5663) | 102 | whole | 5.68 | 0.7, 0.4, 0.5% | 0.53 |
| 768², old oil, the stretch moved down to 50 to 87 | 102 | out | 6.34 | 1.0, 1.2, 1.3% | 1.17 |
| 512², thin oil (shipped) | 66 | whole | 4.89 | 0.5, 0.5, 0.9% | 0.63 |
| 512², old oil | 30 | whole | 3.71 | 0.4, 0.5, 0.6% | 0.50 |

**The cause.** The tension step's stiffness S = MσΔt, in cells³ a step, grows
with the grid cubed and with the pair's mobility (`capPair` in
`src/gpu/fluid/fields.ts`), and the thin oil of 38h-16av is 2.2 times as
mobile as the old. Two things come in with S over the stretch
`CAP_STIFF_FROM` 115 to `CAP_STIFF_FULL` 200 (`src/gpu/wgsl/fluid/capFace.ts`):
the widths become the deepest glass's, and the facing share of the spread
(38h-16cy-6: an edge does not hear edges that face the other way) goes out.
Both constants' own comments give the S they were set by, "768² at sixty is
102 at Oil Tension 0.9", which is the old oil's. With the thin oil the same
plate is at 222, past the whole stretch: Lava Pop on 768² is the only shipped
plate the share is fully out on, and nobody chose that. The arms say it is
the share and not the widths: kept whole, the rims read 0.83 against 2.10,
with the widths as they ship; and with the widths put back alone they read
1.87. The old oil goes the same way when the share is taken from it (1.17
against 0.53), so it is not the oil. With the share whole the plate also
keeps more of its drops at a minute (128 and 135 bodies against 122) and the
widest stays a drop (12% of the dish).

**Why the share goes out at all.** It was let go on 1024² for the picture and
not for the law (the note above `CAP_WIDTHS` in `capFace.ts`, 38h-16cy-6c):
with it whole, Classic's dish of that day (Plate Shape 0.5, the old oil) went
to one toothed net there, where the deepest glass pulls 2.25 times as hard as
the mean. Lava Pop's dish is nearly flat since 38h-16al (Plate Shape 0.05, the
deepest glass 1.10 times the mean), so its stiffest edge on 768², about 245,
is far under that plate's 540.

**The films' grid.** On 512² today's `main` reads round with either oil (0.63
and 0.50), so the lobes of the 512² films are not this: they were made before
sixty steps were held (PR 2638), and the thirty-step shatter is the likely
cause, not proven. The share matters on this grid too: with it taken out by
hand the same plate read 1.2, 1.1 and 1.3% (1.20), about twice as wavy. A probe
meant to read 512² at thirty steps set `dt`, which is the look's clock and not
the step's time (the tension's pace comes from `magnetSeconds`, and the lab's
loop steps the sheet and the glass at a sixtieth), so it read nothing of the
kind and the lab has no thirty-step arm yet.

**The check.** `npm run crowdrims` (`scripts/crowdlife.mjs --rims`): a minute
of the look's own hand on 512² and on 768², the mean of the three readings at
most 0.9% on 512² and 1.4% on 768² (each bar midway between that grid's plate
with the share whole and with it out), and for each grid a control, the same
plate with the facing share taken out by hand (`CAP_TIGHT` moved), that must
miss it; the 512² control must also stand 1.5 times as wavy as the shipped
plate, and the 768² one will once the line is no longer owed. On `main` the
768² line misses (2.10), so it is owed (`--owed=fine` in `scripts/checks.json`)
until 38h-16dq-1. A Mac check, about a quarter of an hour.

**The probe.** `scripts/crowdlife.mjs --src=facing|widths|noramp|rampdown` (or
`SRCOVER`, a JSON list of file, text, replacement) builds the lab with one
text of the solver's source changed, stops if the text is not found, and
prints the tension step's S and widest width at each reading.

## Found
- **38h-16dq-1** (S, open, Antigravity by brief): Lava Pop's rims on 768² with
  its thin oil. Keep the facing share of the tension's spread whole on that
  plate without bringing back the toothed net the share was let go for on
  1024². The number: `npm run crowdrims` with `fine` taken out of `--owed`,
  the 768² line at most 1.4% (2.10 on `main`, 0.83 with the share whole). Held
  as they are: `capdome`, `capbound`, `wallhold`, `classicdish`, `crowdlife`,
  `joinround`, `oilgrid`. A lead, not the only way: give the share's going out
  its own stretch, on the stiffness of the deepest glass (S times `capDeepOf`)
  and not the plate's mean, so a flat dish is not counted as a dome
  (`CAP_STIFF_FROM` and `CAP_STIFF_FULL` are read by `capbound`'s lines and
  stay). A shortcut for the picture like the one it moves; the law's repair is
  38h-16cy-6c.
- **38h-16dq-2** (S, open): what is left with the share whole. On 768² the
  thin oil reads 0.83 against the old oil's 0.53, and on 512² 0.63 against
  0.50, one run an arm from one seed, so it may be nothing. `crowdlife` lays
  one seed (`setShowSeed(1)`); a `--seed` and three runs an arm would say.
- **38h-16dq-3** (S, open): in the owner's films the crowd fell to 63% and 57%
  of its drops by 3:00, and `crowdlife`'s bar is 60% on 384² with no music.
  Read the same on the films' grid with the band (`crowdapp -- --sim=512`)
  on today's `main`, and move the check's grid if it is the grid.
- **38h-16dq-4** (S, open): in the same films bare lamp comes in from the
  left at about 3:15. Not looked at.
- **38h-16dq-5** (S, open): the lab's lay grows with the grid (276 drops laid
  on 512², 370 on 768², by `seedPreset`), so two grids are not the same plate
  drop for drop; say in `crowdlife`'s header which the app does.
- **38h-16cy-6e** (S, open): `CAP_STIFF_FROM` and `CAP_STIFF_FULL` are set by
  the old oil's S and say so in their comments; every look with an oil thinner
  than Oil Thickness 0.5663 crosses them on a coarser grid than written. List
  the shipped looks' S on 512², 768² and 1024².

## Notes
- **38h-16dq**: the cause at 768² is above; the three film findings are now
  items (lobed rims: this entry and 38h-16dq-1; drops left at 3:00:
  38h-16dq-3; bare lamp at 3:15: 38h-16dq-4). Tried before and no cure on
  384²: PRs 2630 and 2611; Film Hold off leaves one slab.
- **38h-16cy-6c**: a second plate now pays for the share going out with S,
  Lava Pop on 768²; the count of shipped plates on the stretch was one
  (1024²) when it was chosen.
