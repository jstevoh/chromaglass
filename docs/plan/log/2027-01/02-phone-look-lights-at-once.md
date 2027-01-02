# A look tapped on the phone lights its tile at once, and the wall button lights when the wall is open

Ships: none

`npm run switches` ("Switches read on and off") was red on main in three lines of 303. It runs in the nightly sweep and not on a pull request, so the two changes that caused it merged unseen.

- **Two lines on the phone's Play sheet: the tapped look's tile stayed dark for the whole fade.** From the tap to the lit tile: 2037 to 2073 ms at the default two second fade, and the name on the pill waited with it. The phone named a fading look by the pinned one only when the settings matched no look, which was true while a fade set the in-between settings in React. Since 53-13-4b a fade is laid on the ride and React holds the old look's settings to the end, so the old look kept matching. `lookGoingTo` (`src/lib/lookFade.ts`) now says the rule outright: during a fade, the look it is going to. After: 2 to 9 ms from the tap.
- **One line on the desk: the Wall window button read the same open and shut**, 1.00 to 1 by fill and by ring, a tenth of a green over the panel. Open, it now wears `LIT`, as every other switch on the desk does.

Measured: `npm run switches` 300 of 303 before, 303 of 303 after; `npm run phone` 502 of 502; `npm run fadeoverlay` 29 of 29; `npm run castfades` 8 of 8; `npm run luckyfades` 27 of 27. No wait or bar in the check was changed.

## Found
- **53-13-4h** (S, done here): the phone read React's old look through a whole Go; see above.

## Notes
- **53-13-4b**: one more reader of React during a fade that its overlay had left behind, after the cast, the save and the hand (53-13-4e).
