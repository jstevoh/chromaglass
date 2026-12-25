# 38w-19d, 53-16b: the Thin Gap's held press drains by Stefan's law with the spring, and the capillary step's bound is checked against the blur it reads

Ships: 38w-19d, 53-16b

Two known answers written down as checks, and four items of the same batch read and left
with what each waits on. No solver code changed; nothing the plate draws moves.

**38w-19d: the drain time, and the 0.6 dome line on the Thin Gap.**

What was open: on the Thin Gap, a press held on Comet River's 0.6 dome was still draining
its film when `npm run heldpress`'s 360-step hold ended (far plate 1.46e-4 and falling, 118
cells closing), so the 0.6 dome line was kept off the Thin Gap until the drain time was
shown to be the physics' own.

It is. `gap.ts` closes a pressed cell by Stefan's law (the squeeze-film solution of
Reynolds' equation, dh/dt = −a(h/h0)³) and lets the glass spring back with the same cube,
so each cell under the press follows one equation a step, with c = −ln(1 − spring)/STEFAN_FILM³:

    dh/dn = (h/h0)³ · (−a + c·(h0 − h))

`scripts/heldpresslaw.mjs` integrates that (Runge-Kutta, cell by cell, from each cell's
own rest gap on the dome and the press `squishDisc` lays, read bilinearly as the solver
reads it) and `heldpress` holds the lab to it. Measured in the lab on the software GPU,
a 1440-step hold read every 60 steps, against the law:

| held steps | cells closing faster than 0.005/s, lab / law | their summed rate, lab / law | Stefan with no spring |
| --- | --- | --- | --- |
| 20 | 156 / 156 | −40.853 / −40.813 | 158, −43.556 |
| 240 | 120 / 120 | −1.6735 / −1.6706 | 133, −2.4336 |
| 360 | 91 / 91 | −0.8164 / −0.8152 | 111, −1.3711 |
| 720 | 8 / 8 | −0.0412 / −0.0412 | |
| 780 on | 0 / 0 | | 30 still closing at 900 |

The counts agree to the cell and the sums within 0.2%; Stefan alone is 45% and 68% over
at 240 and 360, so the spring is part of the answer and the read tells the two apart. The
middle cell lands at step 177 (closed form 176.7; 167.7 with no spring). Of the 158 cells
the press lays on, 44 never reach the floor: where the press on a cell is less than the
spring can return (a < c·h0, the bowl's rim) the cell settles at h0 − a/c. That creeping
rim was the whole of "still draining at 360". The law's last step with any cell closing
faster than 0.005 a second is 752, so the Thin Gap's 0.6 dome is now held 900 steps.

And the far plate, which is what the check is about: its speed over the film's whole
closing rate is one number at every read, 1.713e-4 at step 20 (film closing at −40.86 a
second), 1.686e-4 at 360 (−0.860), 1.689e-4 at 900 (−0.161), within 1% of 1.69e-4 out to
1440. What moves out there is the film's own outflow; the dome fault 38w-19 was (a push
with a curl, piling up while the hand stays) would lift that ratio as the drain falls.

New lines in `npm run heldpress -- --owed=rim` (HELDPRESS_RESULT), five of them. One: the
plate under the press is the 0.6 dome before the press comes down, every cell's rest gap
within 1% of the dome's paraboloid (the lab's read 0.000% off; a flat plate would be 15%
to 26% off), because the law starts from the rest gaps the lab hands it and a dome gone flat
would otherwise agree with a law for a flat plate. Two: the film's summed closing rate at
240 and 360 is within 2% of the law's, the count of closing cells within two of the law's,
and the whole film's rate at 20 and 360 within 2%. Three, the control: Stefan with no spring
is more than 10% off the lab at both reads, and off the law itself, with a film there to
read. Four: the 900-step hold outlasts the drain (the law's last closing step is 60 or more
before it, the lab has no cell closing at 900 and had some at 360), and what is left is the
creep the law gives: the whole film's rate at 900 within 2% of it and the cells on the
floor within two of its count. Five: the far speed over the whole closing rate agrees
within 5% at 20, 360 and 900 steps and is within 10% of the 1.69e-4 this plate was read at
(a reading held as a pin, not a derived number: the constant says so), and the far speed
at 900 is under the 3e-4 the other plates are held to.

The lines ask this much because of a skeptic's pass with made readings before the push.
The first draft passed a film whose rates were not numbers (they counted as "no cell
closing"), a 900 read 20% off the law, a flat plate, a far plate five times too fast at
every read (the ratio stayed the same) and, in the control, no press at all. Each of those
is now red against the same made readings: a rate that is not a number fails four and
five, the slow 900 read and a wrong floor count fail four, the flat plate fails one to
four, the fast far plate fails five, no press fails two to four.

The longer hold adds about six minutes to the check on the software GPU.

**53-16b: capFace's bound is the transfer function of the blur it reads.**

`npm run capbound` (node, new, in the `logic` shard) reads `mixSmooth`'s taps from
`oil.ts`'s own WGSL, shows that along an edge the blur passes cos⁴(k/2) of a wave (to
3.3e-16), and that `capSpreadFor`'s spread is the narrowest that holds the worst wave at
`CAP_LIMIT` 3 with that blur: within 1% over and 2% under at S 0.5, 1, 4, 30 and 89.5
(worst 2.992 to 3.013). Its two controls change the blur and not the bound: a [1 2 1] blur
goes over the limit (4.348 at S 0.5) and a seven-tap one sits under the floor (2.565), so
changing one without the other is red, which is what 53-16b asked to be held.

## Found

- **53-16s** (S, open): on 1024² at sixty (S 241.39) the capillary step's spread is the
  reach's whole 6.4 cells where the bound asks for 6.91, so the worst wave grows by 3.608
  against `CAP_LIMIT` 3; past S of about 272 the step's own bound of 4 is broken. Either
  `CAP_REACH` grows with the grid or the step is split there. `npm run capbound` line 5
  holds today's 3.608 under 4 and is the line to tighten to 3.

## Notes

- **38w-19f**: by the law above a held press on springy glass settles at h0 − a/c on every
  cell the spring can hold off the floor, each cell on its own, so the steady gap is the
  laid amount's own shape divided by c. At lift's spring 0.02, c is 0.748 a step, and a
  cell lands only where its press is over c·h0 (0.022 a step on a 0.03 gap). So under
  #1802 the spokes the press amount carries stay in the steady gap wherever the press is
  under that, which is the item's "steady shape, not a drain": worked out here, not run in
  `npm run lift`. It points at the amount a *held* press lays at the spokes, not at the law.
- **47z-7**: not started. It needs 47z-3's drainage time per film in `filmDrain.ts` and
  `capFace.ts`, and both files are being rewritten by two open PRs (the 53-16a one and the
  47z-2c one); build it on whichever lands.
- **18l-1**: waits on the owner's choice of three dye channels or six, now a needs file
  (`docs/plan/needs/18l-1-dye-basis-owner.md`).
- **48q-1**: step 53-14 (real pace and real form size) opens with this item, and it waits
  on the owner's choice between wiring the viscosity mode into the thin gap and taking it
  off the looks, now a needs file (`docs/plan/needs/48q-1-viscosity-mode-owner.md`, which
  states both sides). The rest of 53-14 was not started behind it.
- **38w-19e**: `heldpress`'s Thin Gap control for its rim line ("0.51 against Stefan's 0.54")
  is the same run, now also held to the law itself; when the old plate gets Stefan's law,
  `heldpresslaw.mjs` gives its known answer too (the old plate's h0 is the cover).
