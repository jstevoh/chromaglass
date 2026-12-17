# 48t-9: the thin solve carries a thousandfold jump, and the garden's walls hold

Ships: 48t-9

The thin gap's pressure solve now takes each V-cycle as a direction of a flexible conjugate
gradient (FCG(1), the V-cycle as its preconditioner: `src/gpu/fluid/thinSolve.ts`,
`src/gpu/wgsl/thinKrylov.ts`). A chemical garden's walls, at a thousand times the liquid's drag,
close off pockets whose pressure levels are the solve's lowest modes; a V-cycle barely moves
them, and the pump's salt piled into them (48t-8). Each Krylov step is never worse in energy
than the V-cycle's own and removes about one such mode, so a live garden's plate takes
`GARDEN_CYCLES` (2) more cycles. Only a live garden's plate takes the Krylov step: on every
other plate it cost nine dispatches a step for nothing measured, and broke the thin step's
dispatch budget (`npm run encode` H2c-3, 202 against at most 193), so those plates run main's
solve dispatch for dispatch. With it the garden's drag goes back to a thousand (`GARDEN_LN_DRAG`) and
`npm run garden`'s two bars back where 48t-9 said: 8's WHOLE_SLOW 0.3 → 0.2, 5's RING_INNER
0.3 → 0.4, and line 0's pin of the drag ln 400 → ln 1000.

Measured on the cloud lab (SwiftShader), before (main edde3b3, drag ln 400) and after (ln 1000):

- `npm run gardenpump`: the pump's worst column 1.021 → 1.006 of its height, none over 1.05.
  Its control is now the same thousandfold walls with `THIN_KRYLOV` off: 2.37, 110 columns over.
  Two Krylov cycles without `GARDEN_CYCLES` read 1.063 (3 over), so the extra cycles are needed.
- `npm run garden`: 4 (the walls hold, bar 0.2) 0.236 → 0.138, the red on main since 12-09
  (19ak-40g) green; 5's ring 0.45 against 0.4; 8's kept walls 0.192 against 0.2, no-drag 2.57.
- `npm run thingap` 16/16 and `npm run bubbledye` all ok before and after (pop 1.008, 1.091;
  fill 1.011, unchanged).

## Notes

- **48t-9**: garden line 4 (the main red of 19ak-40g) reads 0.138 against 0.2; green on the
  cloud lab, to be read on main's deploy and on the Air (`docs/plan/needs/48t-9-krylov-garden-air.md`).
  Line 8's kept-walls half sits close to its bar (0.192 against 0.2); if a real GPU
  reads it over, the lever is the solve's cycles on a garden plate, not the bar.
