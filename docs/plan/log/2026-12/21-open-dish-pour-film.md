# 47g-9: the app's own pours start the Marangoni drop on an open dish

Ships: 47g-9

On an open dish (Thin Gap off) the app's bottles never laid the pour's surfactant film, so
Pool Depth (47g) did nothing from a real pour: `layPourFilm` was reached only through the
solver's `pour`, which the sim's onDeposit called only on a thin gap. The 12-21 film had to
start the drop with the check's own `pourOilSpread`.

The pour's way to the GPU moves out of `fluidSimulation.ts` (163 KB, over its budget) into
`src/sim/pourLay.ts`: the thin gap's branch is unchanged; on an open dish with Pool Depth above
0 it lays the film alone through the solver's new `layPourSurface`, at the pour's share of the
pool's column (`pourShare` at the pool's depth, as it takes the cover's gap on a thin one). At
Pool Depth 0 nothing is laid, so the default look (RM-D's spread, which a film would start)
does not change.

`npm run marangonidrop` line 5 holds milk and glycerine for a second at Amount 1 through the
same function the sim calls, a stream every step as `layBottle` pours (`lab.pourBottle`):
before, 6/7, readLayer null after both pours; after, 7/7, milk thins the 0.3 mm layer to H 0.019
and runs a rim (H 1.301) out to r 0.148 at 8 s, glycerine's rim stands at 0.113 (a third of
milk's spreading pressure), and at Pool Depth 0 the pour lays no film (0 s), no layer and the
centre keeps its dye. Lines c1 to 4 read the same as before.

## Notes
- **47g**: the film with the app's own pours (milk against glycerine) is owed on the MacBook
  Pro; docs/plan/needs/47g-marangoni-drop-owner.md says which film is which.
