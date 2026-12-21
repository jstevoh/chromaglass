# The Stir bar: a turning solid in the thin gap that winds the colour near it

Ships: 47f

The first piece of 53-15 ("More folding": the flow should pull the dye into finer threads, with
real detail rather than smeared detail). In the thin gap the walls' drag stops a free swirl in
about nine steps (47a-4), so anything stirred by a push alone settles into a smeared disc. A
real lab stirrer folds the liquid because the bar is a solid that keeps turning: it forces the
liquid under it round as a solid body, and outside it the liquid gives way the way a thin gap's
flow does round a turning rod (potential flow, Lamb §72's turning ellipse, a quadrupole falling
as 1/r³). Stretching then comes from the flow's own geometry rather than from a swirl painted
on.

What the lab found: one bar turning in one place winds, it does not fold. In the 2 mm gap the
walls' drag (about 59 a second at Classic's Thickness) outweighs the bar's turn (12.6 rad a
second at Amount 1), so beside the bar the flow is potential flow and its differential rotation
a half-length off the tip is about 5% of the bar's. And a steady bar's flow is steady in its own
frame, so a thread's length grows only linearly with the turns (folding, lengths that double
each turn, needs the flow to change in time: Aref's blinking vortex). Edge per colour within 2.5
half-lengths of the middle after 2.5 s held and a second's run-down: bar 0.333 → 0.399 (1.20x),
the Finger circled at the bar's tip speed 0.333 → 0.454 (1.36x), the plate left alone 0.333 →
0.333 (1.00x). The stripe ends S-twisted round the bar. The tool ships as what it is, a real
stirrer that winds the colour near it, and the folding 53-15 asks for moves to 47f-3.

- **The tool.** `src/lib/stirBar.ts`: a 25 mm bar (two rounded discs of 3 mm half-width along
  its length), the motor's spin-up and run-down as a first-order lag (0.5 s ramp, 0.25 s grace
  after letting go), laid each step as a solid in the gap the way the Finger is
  (`stepHands.ts`), with no colour of its own. Its rate is the tool's Amount (1 = 2 turns a
  second, 5 = 10); a pen's pressure or the remote's own Amount doubles it at full, as the Press
  reads them. V on the desks, in the
  command palette, in the phone's dock (it takes the slot Rings left while on hold, so the
  landscape row is still twelve buttons) and in the remote's list.
- **The check.** `npm run stirflow` (lab, software WebGPU, shard `plate`): the motor's lag, the
  solid-body core under the bar within 10% (the one sense in which "Rankine" applies here), the
  flow beside the bar falling as 1/r³ and within 0.6–1.6x of Lamb's ellipse, and a stripe of
  colour near the bar wound at least 1.1x in edge per colour while a still dish does not, with
  no colour lost. Measured: the core 0.1509 rad a step against the bar's 0.1627 (−7.3%, worst
  point 11.9%), the rings 0.1465 and 0.0171 cells a step (0.117; 1/r³ 0.125) at 1.26x Lamb's,
  the motor 63.2% at one ramp time. The bar was 2 before the first run, a guess at folding that
  one steady bar cannot do; it is set from that run. About forty minutes on software WebGPU.
- **The phone.** `npm run phone`: the tools' landscape grid follows the count (twelve while
  Rings is on hold, thirteen when it returns); with eleven columns and twelve buttons the
  bottle wrapped to its own row and cost the plate its height on every landscape phone.

## Found

- **47f-2** (M, open): the threads' spacing against the rate, which 47f asks for, is not measured:
  in a periodic stirring flow the number of turns sets how fine the threads are, so it needs a
  longer run than a cloud session's software GPU gives. Measure it on the Mac runner.
- **47f-3** (M, open): a bar moved while it spins (the performer's hand dragging the stirrer), and
  two bars at once. Aref's blinking stirrer is chaotic where one fixed bar is not: a single bar's
  flow is steady in the bar's frame, so its folding grows only linearly with time (measured in
  47f: 1.20x in 3.5 s, against the Finger's 1.36x). This is the real next piece of 53-15: the
  first run showed one fixed bar only S-twists the stripe.
- **47f-4** (S, open): pulsed sources and sinks (Jones & Aref 1988), the other textbook chaotic
  stirrer in a Hele-Shaw cell, which the Straw and the Pour could make by alternating.
- **47f-5** (S, open): no tool's Amount outside the eight pad tools can be MIDI-learned: the
  toolAmount bindings come only from `PAD_TOOLS` (`lib/midi.ts`) and the desk's Amount slider has
  no learn hook, so the Stir bar's rate (like Spin's and Magnet's) is set only on the desk, the
  phone and the remote. A learn path for the Amount in the hand would cover them all.
- **47f-6** (S, open): with Thin Gap off the bar stirs nothing: it is laid only as a solid the
  thin gap's solve holds, and `fingerDrag`'s other path pushes by the hand's strength, which the
  bar lays as 0. No shipped look turns Thin Gap off; if one does, the bar needs a push on that
  path (a rigid-body velocity laid as a force), said in the guide meanwhile.

## Notes

- **56-1a**: Rings coming back off hold makes the landscape dock thirteen buttons, about 960 px:
  the `wide-land` breakpoint and `npm run phone`'s `w >= 912` must move with it.
- **47g**: the Marangoni drop is the next piece of 53-15 (row 15 of section 53), after this S
  step; the owner left its open call to judgement (2026-12-19), and it goes to its own thread.
- **47f**: the owner's verdict on the before/after film waits in `docs/plan/needs/47f-stir-bar-owner.md`.
