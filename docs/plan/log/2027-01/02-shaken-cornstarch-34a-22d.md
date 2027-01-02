# 34a-22d: shaken cornstarch opens holes that stay

Ships:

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
@@NUM@@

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
