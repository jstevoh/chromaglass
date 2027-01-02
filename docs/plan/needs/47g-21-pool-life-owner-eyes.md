# 47g-21: the owner's eyes on a shallow pool past its old clock
Need: owner
Item: 47g-21
Waits: the owner's eyes on a real GPU for a pour on a shallow pool, watched past two minutes on 0.1 mm and past ten seconds on 1 mm (does the heap keep spreading smoothly past the old 120 s / 7.7 s drops with no frame hitch, and does a quiet pool stay drawn at the right depth while costing no solve?)
Added: 2027-01-02

The pool's life is now its surface, not `layerSettleSeconds` (`src/gpu/fluid/layer.ts`). The lab checks `npm run poolkeep` and `npm run regrid` hold the heap, its pace past the old clock, its water, quietness and grid move; how the long levelling on 0.1 mm and its GPU cost feel on a real GPU is the owner's call.
