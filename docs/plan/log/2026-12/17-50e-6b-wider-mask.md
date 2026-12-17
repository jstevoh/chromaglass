# 50e-6b: the lean display's gate mask goes past 32 bits, three more gates

Ships: 50e-6b

`displayLean.ts` kept a set of gates as the bits of a mask and was full at 32, because JS bitwise
operators wrap there. A mask is now a plain number exact to 52 bits (a double holds 2^53), with
`gateBit`, `maskHas` and `maskMinus` doing the bit work by arithmetic and 32-bit halves. BigInt was
refused: it cannot cross the lab page's JSON, and `displayNeeds` runs on every draw, where a BigInt
would allocate. A module guard throws if gates ever pass 52, so the next widening is loud.

Three gates added (35 now): `U.foamOptics > 0.001` (foamOver), `U.moireAmount >= 0.001` (moireSheets)
and `U.polariser > 0.0` (polar). The last two needed the call moved behind a stand-alone test in the
shader (display.ts, plateMoire.ts) since the old tests lived inside the functions. `>=` for moiré
keeps every draw byte-identical: moireSheets returns white below 0.001.

Measured with `npm run wgsl`: lean displays 59 compiled at 104.7-126.8 KB each before, 66 compiled
at 80.3-102.5 KB after (whole 383 KB). `npm run leandisplay -- --looks foam-light,moire-star,moire-waves`:
every picture 0 bytes from the whole display, plate and closeup, and the Classic controls pass.

## Found

- **50e-6c** (S, Claude, open) *Gate `U.particles > 0.001` (foldRaw).* The site in plate/view.ts is
  `if (U.particles > 0.001 || fine)`: the closeup fine-dye window keeps foldRaw reachable, so
  writing the test `false` removes no code until that branch is split. Found while shipping 50e-6b.
- **50e-6d** (S, Claude, open) *Gate `U.cameraOn > 1` and rewrite the `<= 1` sites.* layer1.ts:158 and
  phaseChem.ts:369 use the negative form; `falseByText` does not understand `!(false)`, so they need a
  `> 1` test with an else (phaseChem.ts:374 stops pinning surfaceHere). The `> 1` sites (derive.ts:57,
  bubblesDrops.ts:291 and 421) are stand-alone already.

## Notes

- **50e-6b** Shipped in part: the mask is a number exact to 52 bits, and foamOptics, moireAmount and
  polariser are gates (35 in all). The particles and cameraOn items of its list are 50e-6c and 50e-6d.
