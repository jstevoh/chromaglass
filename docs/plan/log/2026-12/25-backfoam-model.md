# 47b-11h, 47b-11g: the back foam's law reads the plate as it now bends light

Ships: 47b-11h, 47b-11g

**`npm run backfoam` was red on four lines on main, and the nightly could not say so.** Run whole on
a cloud session it took 50 minutes; lab34's limit is 30, so the nightly was stopped before the check
printed a law line. Every red was the check's own model of the picture falling behind the plate. No
app code changes here.

- *What moved the plate.* It read green on 12-17. On 12-21 the lamp's caustics began to be traced at
  the lamp's real throw (52-8, #1846), and on 12-22 every look got a gently curved dish (#1872).
- *Light 1, the box and the swap.* Under the Physical finish the back is seen through the front's
  own liquid, and its curved top bends every ray on the way down (52-6). The model boxed the back
  as if it were seen straight (47b-11g). It now traces the back's light through the surface the plate
  built, by Snell's law, one index per colour, and boxes that. Classic looks straight down and is left alone.
- *Light 1, the exposure line.* It compared the picture with a stopped-down one before undoing the
  finish's tone curve, which was a straight line on 12-17's range and is not now. The curve is
  now undone by its own formula.
- *The racked picture.* Racking a head moves the plane it images, and so the plane the front's caustic is
  traced to (`wallDz`, on purpose: a head off the liquid shows light where it has gone on to
  focus). At Foam Light's 45 mm the front's lines carry several times the light they do on the glass.
  That put 24 of the picture's 691,200 channels at white, and made the "front" the model boxed the
  wrong one. The racked set is now photographed at 0.1 of the shipped light (the rest at 0.25,
  from 0.35), and the front that is boxed is the plate's own, drawn in focus with its caustic held at
  the racked plane. The rack it was
  traced at is held to the law (down by the depth, to a millionth of a metre). What is tested is still
  the lens: that racking blurs the front and brings the back sharp. How wide the front's blur is, this
  line does not pin; `npm run focus` does.

The owner chose this on 2026-12-25: update the check to how the plate bends light, same pass marks.
Every bar is as it was (0.75, 0.8 to 1.25, 0.06, 0.98, none at white).

| | 12-17 | main 12-25 | now | bar |
|---|---|---|---|---|
| Light 0, channels at white | 0 | **24** | 0 of 8 pictures | 0 |
| Light 0, law / best box / swap | 0.027 / 0.027 / 0.027 | pass | 0.030 / 0.029 / 0.041 | |
| Light 1, correlation | 0.982 | **0.9786** | 0.9997 | 0.98 |
| Light 1, law (E) | 0.081 | 0.138 | 0.036 (rays not bent, 0.140) | 0.221 |
| Light 1, best box error | 0.027 | **0.206** | 0.035, at 0.86 of the law's | 0.06 |
| Light 1, swap (F) | 0.133 | **0.304** | 0.064 (both soft, 0.266) | 0.199 |

**The check is two entries now**, each inside the nightly's limit: `--part=plate` (the law's arithmetic, what
must not move, the black cells; 18 minutes here) and `--part=law` (the pictures; 9 minutes here).
`npm run backfoam` alone still runs both.

## Found
- **47b-11i** (S, open): *Exposure may leave the glints behind.* In `wgsl/plate/display.ts` the iris
  (`irisGain`) scales the plate's colour but not `specOut`, the highlights handed to the focus pass
  on their own when a lens is on. If so, turning Exposure down there dims the liquid and not its
  glints, which a real iris cannot do. Read in the code only, not measured.
- **47b-11j** (S, open): *The best-box fit leans small.* On a right plate it reads 0.86 to 0.88 of the
  law's box, not 1, so its 0.8 to 1.25 bars catch a box a tenth too small but let one 1.4 times too big
  through. Find why it leans (the black cells' edges are the likely place) before touching a bar.

## Notes
- **47b-11f** (Classic's headroom into the focus pass) is untouched and still the owner's look call: the check
  measures below white because Classic clamps before the lens blurs.
