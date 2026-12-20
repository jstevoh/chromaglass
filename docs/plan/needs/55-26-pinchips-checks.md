# 55-26: the pin button's readable reading on a Mac, screen unlocked
Need: mac
Mac: any
Item: 55-26
Run: npm run readable
Waits: the screen awake and unlocked; `npm run readable` green with the pin button and its Rides / Recipe menu drawn
Added: 2026-12-18

55-26 folded each setting's two pin chips into one 24 px pin button that opens a Rides / Recipe
menu. The qa half is in: on 2026-12-19 the MacBook Pro's `npm run qa` went 143 of 143, with both pin
lines ok ("a setting deep in the panel offers to go on the desk — 1 pin button" and "and says so
once it is on — pin "Pinned to Rides", Rides aria-checked=true"). `npm run readable` failed twice
the same way before it reached the pin button: its two self-test lines pass, then `reset()`
(`scripts/readable.mjs:372`, called from `walkClosed` at :261 and :377, the reload after a desk
tab's closed parts are walked) times out after 60 s waiting for `perform-desk` to be visible. The
screen was locked for the whole session, so the headed page drew behind the lock; whether the lock
is the cause is not known. Take it unlocked first; if it fails the same way unlocked, it is a bug
in readable's reload (see the 2026-12-19 log entry's Found).
