# 19ak-74: checks that now read on the clock-glass dish; the owner chooses each
Need: owner
Item: 19ak-74, 19ak-74a, 19ak-74b, 19ak-74c, 19ak-74d, 19ak-74e
Waits: the lab parts that stay red (ouzo, joinpace, rimdye, bubbleround, darkfield, foamlight, foamoptics)
Added: 2026-12-23

Since every dish became a shallow clock glass (42a-1, #1872: 3 mm in the middle, 1 mm at the
rim), the lab reads every look on the curve. Run flat, these checks are green; on the dish they
are red because the physics moved, not because the code broke. No bar moved. For each, say
which it should be: read flat (the check's question stays the flat plate's), a new bar for the
dish (the owner's number), or a change to the plate.

Confirm, inputs changed here after runs (bars unchanged):

- `npm run soapfront` F4 and F7, and `npm run soap`'s open rim: the "no soap pull" control is now
  Soap Bursts at 0 *and* no bottle poured, because since 38c-2 (#1993) a poured bottle pulls at
  0.5 + 0.5 × the dial, so the dial at 0 alone is no longer off.
- `npm run substeps`: the moved-colour reference is re-pinned 0.27273 → 0.27854, the dish's
  plate (the flat plate still reads 0.27273).

Choose:

- 19ak-74a, ouzo line 12: a drop at the middle dose reads 186 against 90 to 185 (was 140 flat).
- 19ak-74b, joinpace line 1: discs join in 0.360 s at 60 steps a second against 0.5 to 1 s.
- 19ak-74c, rimdye line 4: with Oil Bodies the dish loses 6.60 of the colour against 2.98 off.
- 19ak-74d, bubbleround: ring 8.81 against the bar 8 (flat 5.65).
- 19ak-74e, dark field on the dish (darkfield, foamlight, foamoptics): the curved dish is itself
  a liquid lens, so Dark Field lights more of the plate the further out it looks (cell middles
  78 levels against at most 3; Foam Light lights 83% of the dish against 41% flat; Foam
  Optics' bubble centre 13 px off against 3, and with the optics off 41% of the frame lit
  azure against under 20%, a line the bend fix turned red by letting that light through).
  Recommended: treat the condenser as focused through the dish, as a projectionist does, so
  only the liquid's departure from the dish's resting shape bends the light.
