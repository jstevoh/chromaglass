# 55-39: deck names row check at 1280x800 and move deskreach macro pin
Need: check
Item: 55-39
Waits: check line owed: every deck panel's name in view at 1280x800 (55-39); check move owed: scripts/deskreach.mjs:341-351 pins macro unscrolled at 1440x900
Added: 2026-12-17

Add a check line confirming every deck panel's name button (`[data-testid="deck-names"] [data-testid^="deck-nav-"]`)
is in view at 1280x800 on Perform and clicking an off-screen panel's name scrolls it into view.
Update `scripts/deskreach.mjs:341-351` (`macro` check) for the new Perform deck order
(`tools`, `dyes`, `patches` first, building knobs after).
