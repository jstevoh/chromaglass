# Land Antigravity's waiting PRs (#1641, #1640) and re-aim lenstypes' Classic control

Ships: 52-2c, 52-2f

#1641 (the glare mip pyramid for Classic under Light Physical) and #1640 (Foam Light's checks run at Light 0
and Light 1) both sat on the advisory "Main not held red" status by mistake. #1641 was green and merged pinned
to its head; #1640 is review-owed (checks only): verdict `PASS #1640 head 43b9db38706adc5f3b65a2e2201b7b179732ef24`,
src untouched, no bar moved, Light 0 is today's default condition, so it merged pinned to its green head after
the branch took main in. Stale `owed-claude` labels came off seven merged Antigravity PRs (pump brake).

Check changes: `scripts/lenstypes.mjs`, the 38q-1 control. Under Light Physical Classic's bloom is now the
ISO 9358 glare pyramid (that is what #1641 shipped), so the two Classic readings (even field 0.9998 of the light,
dim slide moved 2.02%) no longer measured Classic's old 8-tap bloom and went red on main. The control now
renders Classic under Light Classic (`lightModel: 0`), where that bloom still runs; the physical lenses stay
under Light Physical. No bar moved: even field Standard 1.0000 / Classic 1.6012 (over 1.2), dim slide Standard
moved 2.21%, kept 1.0027, Classic moved 0.00%. `npm run lenstypes` 14/14 in the cloud lab (was 12/14).

## Found
- **52-2f** `backfoam` decodes with `pow(c/255, 2.2)` (scripts/backfoam.mjs:149), but Light 1's picture goes
  through the filmic tone curve, so its E/F rms at Light 1 (0.176 vs 0.06) may partly be the decode, not the
  foam. Read it with the camera's own curve before blaming the light.
- **52-2f** `foamoptics` (lab19) is green at both lights in the cloud (28/28 each, 13 m 54 s); the PR's "B fails"
  is a Mac reading. The check is near its 17-minute bound.

## Notes
- **52-2c** `lenstypes` was red on main from #1641's merge until this control moved.
