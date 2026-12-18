# 55-26: the pin button's readings on a Mac
Need: mac
Mac: any
Item: 55-26
Run: npm run readable && npm run qa
Waits: nothing held (the cloud's layout, switches, panel, states and desk checks decided it); the Mac's two readings of the pin button and its menu
Added: 2026-12-18

55-26 folded each setting's two pin chips into one 24 px pin button that opens a Rides / Recipe menu. The checks moved in the PR that landed it (`scripts/qa.mjs`: the pin walk opens `pin-menu-buoyancy` first and reads `aria-checked`; `scripts/switches.mjs`: the desk's flipped bar 150 → 50, measured 68). Wanted: `npm run readable` green with the button and menu drawn, and qa.mjs's two pin lines ("and says so once it is on", "a setting deep in the panel offers to go on the desk") green on the moved walk.
