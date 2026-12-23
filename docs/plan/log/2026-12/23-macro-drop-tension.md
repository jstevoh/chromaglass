# 58-3a: a resting oil drop holds still on Macro's 25 mm dish

Ships: 58-3a

58-3 found a resting round oil drop on the 25 mm dish running away under its own tension (143
then 860 mm/s after three and six steps, 876 times the 200 mm plate's edge current), and put it
down to the explicit capillary step's time limit at cells 512 times as mobile. It was not that.
Taking the pull apart one term at a time on that drop (Film Hold off, the dish's own curvature
off, each alone and both) found two terms read at the wrong scale or the wrong kind, each of which
runs away alone and neither of which the 200 mm plate shows:

- **The gap's 2/h in the 200 mm plate's cells.** `threadCurve` and `domeCurve` turn the gap field
  into cells with `DISH_GAP_FIELD_UV × n`, which is plate widths for the 200 mm plate only. On the
  25 mm dish a 2 mm gap read 1.9 cells where it is 15.4, so every edge there read as a thread and
  the dome's 2/h term came eight times too strong. Both now carry `× 0.2 / S.dish`: one exactly on
  the plate, which is unchanged to the bit.
- **Film Hold read the oil's own edge as a film.** `capCurve` marked a cell a film when it saw oil
  past 0.55 both ways along a line within FILM_REACH, and the oil side of any edge does: a lone
  drop's tangent rises 0.8 of a cell in that reach. So the inner half of every drop's edge was
  read by a thread's law and gathered by the films' walk, the outer half by the body's. A film's
  cells are now its water's only (c < ½), as `mixMu` already charges them.

Six steps of the probe, fastest flow, mm/s:

| | step 1 | step 6 |
|---|---|---|
| main | 3.0 | 211 |
| the dish's 2/h mended only | 0.23 | 47.9 |
| Film Hold's kind mended only | 1.57 | 45.6 |
| both | 0.23 | 0.038 |

`npm run macrodish`, whose gap line is now an ok line (moves under 4 mm/s, does not grow, keeps
its oil): main 143 then 860 mm/s (red); this 0.117 then 0.102 mm/s, 0.10 times the 200 mm plate's,
oil 100%, the step's cost 1.0 times the plate's (main 5.8 times). The other three lines unchanged
(200 mm 0.95, 1.02 mm/s; tension off 0.00; stir 6.0% and 6.0%).

## Found

- **58-3a-2** *(S, Claude)* Whether a stirred or pinching drop at Macro's cells still needs an
  implicit capillary step: only the resting drop was measured. 58-3b's cut should stir the clock
  glass at 25 mm in `macrodish` (a fifth line) before it ships.

## Notes

- **58-3a**: no implicit capillary step was built, the brief's choice; at rest the explicit
  step holds once both terms are read at the dish's cells, at the plate's cost. Tried and not
  the cause: the Meniscus setting (no change), and taking the dish's curvature out (plateCurve 0:
  1.28 then 153 mm/s, still running away).
- **58-3c**: still open; the viscosity's scale was not touched.
- **47k**: `npm run pinch` line 4 is red on main 4bdf8d1 on software WebGPU, number for number as
  on this branch (24, 22, 24, 17 beads; the fourth noisy thread 6.75 widths a bead against
  4.7 within 25%, all four pooled 4.71). This PR does not move it; not looked into here.
- **53-3k**: `npm run joinpace` lines 2 and 3 are red on main 4bdf8d1 on software WebGPU,
  number for number as on this branch (60 joins in 0.360 s against 0.5 to 1 s; 30 takes
  1.046 of 60's, 30 1.068 of 120's against 1.05). So is `npm run encode`'s H2c-2 (2 V-cycles a
  projection, 193 dispatches a thin step against at most 184). This PR moves none of them.
