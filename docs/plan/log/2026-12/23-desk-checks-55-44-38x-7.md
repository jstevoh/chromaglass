# The desk checks moved, and what they held back shipped (55-44, 38x-7)

Ships: 55-44, 38x-7

Two pieces of desk work had landed with their last step held back, because the
step contradicted a check that still asked for the old behaviour, and a check
here is never loosened to get green. Each check was moved first, run red for
the right reasons, then the held-back code was turned on.

**55-44, a new tab starts from Perform.** `npm run desklayout` asked a new tab
to be empty. It now asks that an uncopied new tab hold Perform's places (the
owner's live Perform when the tab list has one, `baseLayout('perform')` when it
has none), as its own copy, last and named "New tab". Red 71/73 against the old
`addTab`; `addTab` now clones Perform; 73/73. Four lines were added for the home
rule (no ghosts on Perform, an away panel gets one ghost and snaps home, a panel
out of Perform's order is away too, a panel Perform does not hold has no ghost):
77/77. The browser side, owed by the same need, is `scripts/layoutHome.mjs`,
run from `npm run layout` through `layoutDock.mjs`: in edit mode a click on the
Bottles' ghost docks them home with the editor still open, and a grip drag
dropped 10 px outside the ghost snaps home but one 40 px outside does not. The
lines were run red first: with TabStrip's `[data-home-ghost]` skip removed, with
`HOME_GHOST_SNAP_PX` at 0, and with it at 400. desklayout's copy line asks for
the copy by identity (red 76/77 with `addTab`'s `structuredClone` taken out).

**38x-7, a music role's cord crosses a Go as one cord.** `npm run desk` told
patches apart by what they read, so a treble Bottle cord handed to a timbre one
looked like one dying and one born whole (1.000 in one tick), and it held every
patch to 0.03 of a depth a tick, which a whole-depth cord fading in over one
second cannot meet (1.5/N = 0.050). The check now keys role cords by role, act,
place and mode; holds every patch to the smoothstep's 1.5/N of its own travel;
keeps the 0.03 bar for every patch but a music cord fading in or out whole with
none to cross, which alone is held to 1.5/N; and adds four lines in `scripts/deskRoleFade.mjs` (one cord
with `readingFade` on every inner tick and none at the ends; AreaHands reads it
as one act on one CordState with the blend 1 - k, k; timbre at full reaches the
fifth of five bottles; a saved look drops the fade). Baseline 59/59; moved 60/64
red (0 of 1280 handed pairs as one cord, the Bottle hand two states, timbre's
bottles 0,0,1,2,3, nothing faded to save). With `crossfadePatches`' same-role
pass on and timbre's Bottle cord at depth 1: 64/64, and 65/65 once the bar was split (0.030 for every other
patch, classic → bass-drop), 1280/1280 as one cord, blend
error 0, bottles 0,1,2,3,4, biggest step 0.050 (classic → cyberpunk), biggest
share 0.0499 of the 0.0500 bar, 264 pairs fading a whole cord (22 looks with no
colour route × 6 timbre looks × 2).

Phone: the phone's tabs call the same `addTab` (PhoneTabsBody through TabStrip)
and its looks fade through the same `crossfadePatches`, so both changes reach it
with no phone code.

## Found
- **55-44b** (S, Claude, open): the home ghosts measure "away" against the
  shipped Perform (`homeGhostsForLayout` and `snapToPerformHome` default to it),
  while a new tab now copies the owner's live Perform. A tab made from an edited
  Perform therefore shows ghosts for panels it holds where the owner put them.
  Passing the live Perform to the ghosts changes DeskProps between the app and
  the desks, so it waits for the owner's word on that export.
- **55-44c** (S, Claude, open): `npm run layout` is red on main at 4644a63 on two
  lines not touched here ("zoomed in on perform/sequence at 1024, the zoom chip
  sits on the plate", chip 192 px below the plate), and `npm run phone` on
  "portrait: the plate … keeps 67%" (66%) and a 60 s tap timeout. Same reds on
  this branch; worth a thread if no other has them.

## Notes
- **38x-7** `scripts/desk.mjs` passed 40 KB with the new lines; they live in
  `scripts/deskRoleFade.mjs` beside it.
