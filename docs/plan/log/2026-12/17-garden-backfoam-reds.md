# 19ak-40g, 19ak-42d: why garden line 4 and backfoam E and F stay red (findings, no fix yet)

Ships: none

Both reds were dated with `npm run culprit` (`--back 40`): lab20 `garden` grow and lab34
`backfoam` are red on every deploy read back to 12-15, and the plan already has them older
(garden 4 since 12-09, backfoam E and F since 12-07). Neither came from a merge this week, and
neither bar moved here.

## Notes

- **48t-9** (garden line 4, "the walls hold", bar 0.2): on main it reads 0.236 (sealed 0.139 against
  salt 0.588, 1135 and 1051 cell reads); every other grow line is green. A copy of the grow run
  with the thin solve's V-cycles per step raised (`hsCycles`, 2 by default) reads 0.218 at 8
  cycles and 0.215 at 32, with the drag at ln 400. With the drag back at ln 1000 and 2 cycles it
  reads 0.139. So the walls do not slip because the solve is unconverged: a converged solve at
  ln 400 still lets the pour's injected volume through the walls at about a fifth of the salt's
  speed. The wall's stiffness is the lever, and ln 1000 waits on 48t-9's robust solve (gardenpump
  loses liquid in walled pockets at ln 1000). More cycles are not a way round it: 48t-9, then
  the drag back to ln 1000, is this red's real fix.
- **47b-11** (backfoam E and F, 19ak-42d): main reads E "law 0.117, back sharp 0.152, wall blurred 0.170"
  and F "law 0.126, unracked 0.220, both soft 0.160"; at the commit that shipped the check
  (db435c5) the law read the same 0.117 and 0.124, but the shortcuts read 0.191 and 0.214
  (F 0.277, 0.202) and the back's edges 0.0446 against 0.0249 now. The renderer's fit to the
  lens law has not changed; the back foam's light in the check's scene got weaker since (likely
  the azure walls' gel, 47b-18, #1146, not bisected), so the shortcuts' errors shrank to within
  0.75 of the law's fixed residual. Two probes left E and F the same to three digits: the front's
  light not multiplied by the back's filter under the ring (`layer1.ts`), and the finish's bloom
  and colour fringe at 0. So the 0.117 residual is not the back's sharp shadow on the front nor
  the finish; where it comes from is still open. Whether the check's scene should pin the back's
  light as it shipped is an input change, the owner's (19ak-42d). Next: find the law's 0.117
  residual (start with the focus pass's B box against backBoxPx, and the 8-bit tone curve).

