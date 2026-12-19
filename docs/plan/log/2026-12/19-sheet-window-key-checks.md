# The checks 55-12 and 8g-1 owed, and Esc in a panel's window no longer closes the desk's sheets

Ships: none

**55-12 checked.** `npm run phone` now holds, on every phone size, that the slider sheets (Dye, Looks, Sound, Play, Mix) open at the half stop with the panel capped at half the screen's height to the pixel, and More at the tall stop; in portrait, that a tap on each sheet's handle moves it to the other stop and a second tap back, and that a real touch swipe (DevTools touch events, 60 px) does the same. The sheet loop moved out of `scripts/phone.mjs` (over its size ceiling) into `scripts/phoneSheets.mjs` with the new lines; phone.mjs shrank 139,904 → 138,618 bytes. `npm run layout` holds that the desk's Settings docks against the right edge with no dim, no blur and no hold on the pointer, over a third of the plate preview (33%), with the plate under the uncovered part. Shown red with the dye sheet's `initialStop` removed, a dead handle, the half cap at 72dvh, and Settings with `docked={false}` (dim, blur, pointer, 404 px short of the edge, 93% of the plate).

**8g-1 checked, and one bug fixed.** `npm run layout` (layoutDock.mjs) holds that Space pressed in a popped Cues window sends the cue armed there (next, then live), and that Esc pressed in a popped Rides window closes the Mixer open there and never reaches the desk. The Space line went in layoutDock.mjs rather than `scripts/setlist.mjs`, which runs without a browser. The Esc line was red on main: Esc in the window closed the Mixer there and then, forwarded to the desk (PanelWindow.tsx forwardPanelKey), closed the desk's open Settings too. The desk's `Sheet` now listens for Esc on the window it is drawn in (`useEscape(onClose, view)`), in capture there, and marks the key handled so the forwarder leaves it. Shown red with that fix reverted and with the forwarder dropping Space.

## Found
- **8g-1**: Esc pressed on the laptop no longer closes a Mixer open in a panel's own window; the window's own Esc or its × does. Before, one Esc on the laptop closed every sheet in both.

## Notes
- **55-12**: the check it was owed is written (phone, layout); `docs/plan/needs/55-12-sheets-check.md` removed.
- **8g-1**: Space and Esc from a window are checked; R stays a Mac need in the take lane (`docs/plan/needs/8g-1-window-show-keys.md`, rewritten).
