# 38w-19f: the eased press rim comes back out until it keeps the held press check green

Ships: none

What was wrong: main read red on "A held press moves only its own neighbourhood"
(`npm run heldpress -- --owed=rim`), 13 of 20. The change behind it is PR #2074 (b9cd183),
which eased the old plate's press disc over a two-cell smoothstep rim (`squishDisc`,
`src/lib/squish.ts`). It measured `npm run lift`; a PR's CI runs neither check.

The cause, measured on the software GPU at main 2c541fd, with that one file put back to its
form before #2074 and nothing else changed:

| | with the eased rim | put back |
| --- | --- | --- |
| `heldpress --owed=rim` | 13/20 | 19/19, `rim` owed |
| far plate once steady, flat | 1.60e-4 | 4.36e-5 |
| far plate once steady, 0.2 dome | 1.46e-4 | 4.29e-5 |
| far plate once steady, 0.6 dome | 1.45e-4 | 4.40e-5 |
| far plate once steady, flat at pressure 0.4 (bar 3e-4, peak too) | 2.52e-4 (peak 3.48e-4) | 5.48e-5 (7.77e-5) |
| share of the far flow radial about the press, flat (bar 0.5) | 0.74 | 0.24 |
| flow straight out from still bubbles | 4.17e-5 | 2.30e-6 |
| `lift` | 28/33 | 31/33 |

The two lines `lift` still reads red ("the rim breaks into fingers at the spokes" and "which
the gap's spring alone does not do") were red before #2074. Its line on the fast glass comes
back green, and so do the two Node lines that ask for the film thinned by exactly the amount
on every cell of the disc.

The press lands either way (gap 0.0040, film no longer closing under it). Why a two-cell
ramp leaves the far plate moving about four times faster, and radially, is not traced.

## Notes

- **38w-19f**: open again. The idea may well be right: a hard `d² < r²` step on a 192 grid
  is a staircase no glass disc has, and under Stefan's law (#1802) it stops being hidden by
  the floor. To land it needs (1) the far-plate motion above traced and gone, with
  `npm run heldpress -- --owed=rim` and `npm run lift` run in the lab before the merge;
  (2) the owner's answer on `scripts/lift.mjs`'s two exact-amount lines, which no ramped rim
  can meet (a check's inputs and bars move only on that answer); (3) its roundness read on
  #1802's drain, the only place the staircase shows (0.029 against the 0.01 bar), so the two
  may be best landed together. **38w-19g** (the dye ring lines on #1802) stays open as PR
  #2074's log entry wrote it.
- **38w-19e**: its question to the owner (the hold's length and the radial line's form) is
  unchanged. Those readings were all taken without the eased rim.
