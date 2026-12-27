# Tide Pool, a watercolour look
Ships: none

A new look the owner asked for (2026-12-26): one with the colours and the marine, natural forms of watercolour. Nothing is
traced: the bodies' places, sizes, outlines and patterns come from the show's dice, so each opening is a
different pool. Large see-through washes lie on white paper, each an oil body with a pattern of its own,
over a second plate of paler washes, and light goes through both where they cross.

- `src/lib/tideLay.ts` lays it. A body is oil in water, so its dye stays in it for minutes.
- The dark edge is the coffee ring: the rim's gain is the inside's loss. The first version did not add
  up (29.5% out at most); it now agrees within 0.5% (`npm run tidepool`).
- The music has hands of the look's own: the snare a fingertip in front, the kick a broader one behind,
  the bass a slow palm on that pool behind, the cymbals the paper's grain, and the snare also shivers the water behind while
  the shapes in front hold still. The cords every look is given would have poured eight dyes and stirred
  them, which is brown, so its stir is dropped, and its kick's dye and air wait on Kick Bloom, at 0 here.
- The kick and the snare each have a place (`PRESET_AREAS`), 0.72 of the dish's radius apart, with a body of
  their own plate under it. Left to the dice, those places were bare paper on 57% and 53% of 400 openings,
  and both hands roamed off the picture (85 of 120 hits past its edge, `npm run drumplaces`). An area's
  bottle is poured six times at the lay; not here, where the bodies are that oil already.
- Filmed on the Mac, twelve 20 s films. The first stood still (0.28% of the width a second) and no drum showed,
  so the dish turns once in three and a half minutes and Sound Drive is 0.6. The bass palm lay on the pool in
  front, and carrying a pattern to and fro on the grid blurs it: with every hand pulled and no oil tension the
  ribs and spots keep all their detail for 20 s, with the hands on they keep a quarter. It leans on the pool
  behind now. Oil tension 0 kept the ribs while nothing pressed and tore into teeth and threads when it did.
- Seven more films on that version: 1.2% of the width a second, 17% of the kick's place and 25% of the snare's
  change on their hits (7% with no hit), no joins, tears or browning in 150 s. Oil tension is 0.005: small pebbles
  round into discs at 0.02 and 0.05.
- Opening Variety moves the bodies before they are asked whether they are apart, so a varied pool keeps
  its clear water.
- `npm run kickpalm` read a rounding crumb (1.7e-21 of a gap of 0.03) left by a palm that was already up as
  a stroke of its own, for a look at Sound Drive 0.3. It now leaves out anything under a millionth of the
  gap; every other look reads the same to the digit.

## Found
- **18g-13**: a drop of clean water let into a wash (the painter's bloom, tried on the snare) does not mix
  into an oil body here. It stays as a hard white hole, so the press took its place. A bloom needs a
  solvent that the oil takes up.

- **18g-14**: a pattern inside a body wears away as the presses carry it to and fro: spots and ribs keep 65% of
  their edge at 19 s and the smallest spots are gone by a minute (Tide Pool, filmed). With no hands and no
  tension they keep all of it, so it is the carry's blur on the grid and not a real spreading.

## Notes
- **18g-3**: Tide Pool's dried edge is worked out once, at the lay (`dryEdge` in `src/lib/tideLay.ts`), and
  not run live. That is a shortcut for this item's solvent loss carrying pigment to the rim. The look is
  one to judge the item on, and `dryEdge` comes out when it lands.
