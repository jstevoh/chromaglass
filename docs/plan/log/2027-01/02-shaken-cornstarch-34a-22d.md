# 34a-22d: shaken cornstarch opens holes that stay

Ships: 34a-22d

Oobleck Drop shook a dish of water. The film on the glass locked under fast shear (34a-15), but the
free surface the lens draws was the water's own ripples, which close the moment they are left. Real
cornstarch on a speaker does something no water does: a hole poked in it stays open for as long as it
is shaken, and grows (Merkt et al., 2004).

**One law, and nothing painted.** With Shaker and Shear Thickening both up, the dish is a layer of
cornstarch in water, 5 mm deep and open to the air (`src/gpu/cornstarchPlate.ts`, the numbers in
`src/lib/cornstarch.ts`). What it does is how it flows through its own depth, averaged over one shake.
Its thickness is Wyart and Cates's: grains slide past each other under a light stress and lock under
a heavy one. As the dish comes up the layer is heavy, locks and hardly runs down a slope; as the dish
drops away the same slope is pushed the other way more lightly, so it runs. Over a whole shake the
liquid on a steep enough slope goes **up** it. So a dent deep enough opens, a shallow one closes, and
a flat dish stays flat. No hole is drawn or seeded by the code: a kick presses a puff into the layer, a hand
presses a bowl, and the layer does the rest. The plate's flow carries the holes with the dye.

**What it measured** (`npm run cornstarch`, in the lab):
- A known wave in the layer moves as the same thin-film sum worked another way says: the worst of 16
  places is at 0.33 of what is allowed at 2 g and 0.86 at 12 g. At 2 g the liquid runs down into the
  hollow (it fills at 6.4 mm/s), at 12 g up out of it (-0.45 mm/s).
- A dent 4 mm deep in the 5 mm: at 2 g its floor rises from 1.05 to 3.40 mm in a second and a half;
  at 12 g it goes down to the glass (1.05 to 0.27 mm) and stays. With too little starch to lock it
  is shut at once (5.00 mm). A flat layer at 12 g gets flatter.
- The flow carries a hole 0.0595 of the dish in half a second where the liquid went 0.06. The first
  build's holes went 0.025: the step that keeps the layer stable held back the ride too.
- In the app's own step a kick opens a hole (0.38 mm left of 5.00) which is open half a second later,
  and the lens draws it there and nowhere else. The grid moves under it and it stays; the wipe levels it.
- With no cornstarch a step asks the device for what a build with the feature cut out asks for (291
  and 180 dispatches, no buffers), and the liquid and dye are equal to the bit. Seven faults put back,
  one a part: each goes red.

**The look.** Oobleck Drop's Shake goes from 0.44 to 0.5 and its bass cord from 0.20 to 0.35 of the
dial. Two kicks a second in the lab: at 0.5 a hole opens to within 0.6 mm of the glass and then heals,
so the dish never fills (relief 0.23 mm at two seconds, 0.24 at four); at 0.6 the holes slowly add up
(0.29, 0.36, 0.40, 0.45 by eight seconds); at 1.0 they fill it (0.36, 0.56, 0.76 by six). In silence
the dish is flat: nothing opens a hole but a kick, a press or a drop.

**Shortcuts, stated.** The three under Found.

## Found
- **34a-22d-1** (S, open): Shake's dial reads in the water's g. Cornstarch needs about ten times as
  much (12 g at 120 Hz in Merkt's dish), so the cornstarch is given ten times what the dial says and
  the readout does not say so. It should read the g the dish is given.
- **34a-22d-2** (L, open): the fingers. Merkt's holes lose their round edge at a harder shake and the
  rim stands up in fingers. Here a hole's rim does neither: a 20 mm hole with 3 percent ripples put
  in its edge held them for a second at 12, 15 and 20 g (.030 of its radius to .029, .031 to .031,
  .033 to .030), neither growing nor fading. Holes that grow into each other do leave branching arms.
  An upright finger overhangs its foot, which a height for each place cannot hold: it needs the
  liquid's own shape in three dimensions.
- **34a-22d-3** (M, open): the step that keeps the layer stable is sized by its most fluid places, and
  it slows its locked ones about 3.5 times, for a hole about 1 cm across, both opening and closing.

## Notes
- **34a-22d**: the persistent holes are built; the fingers are their own item, 34a-22d-2.
- **34a-22c**: what it waited for is here. The layer knows where it is locked, so the lens could turn
  those places matt.
