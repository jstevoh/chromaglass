# 13-native-6c-2: the Design desk's Preview plays on a helper plate of its own under Metal

Ships: 13-native-6c-2

With View → Plate Drawn by Metal on, the Mac app's helper draws the wall's plate under a
see-through page and the page does none of a plate's work (13-native-6c). One plate was left
out. The Design desk's Preview with a wall up mounts a second plate, the draft, in a box on
the desk (PLAN 8b), and `engineInWorker(draft)` answered false for it, so it was still the
page's own WebGPU engine: an opaque plate drawn by WebKit in a box over the Metal layer, and
the one place the page still asked for a GPU there. Measured on the built page in Chromium
with a stand-in for the app's door: no `navigator.gpu.requestAdapter` call until the Preview's
plate mounts, then 1.

The item named two answers, a helper plate of its own or a view of the wall's. It gets its
own: the Preview is a different plate from the wall (the draft's settings, its own dye and
hands, while the wall plays on for the audience), so a view of the wall's surfaces would
show the wrong liquid, and one helper running two engines would put the draft's frames in
the wall's frame budget on the night. A second process costs nothing until the Design desk's
Preview is first opened with a wall up.

The page. `mac/.../Resources/engine.js` makes a second door, `window.__cgMacEngineDraft`
(lines out as `engineDraft`, answers on that channel), only when the app left its word
first (`window.__cgDraftDoor`, read and deleted), which the app does only where its plate
lies under the page. `macEngineDoor(draft)` reads the door for its plate;
`engineInWorker(true)` is true where the draft's door is; `makeWorkerPlate(…, draft)` opens
with `role: 'draft'`, which the engine already knew. Without the second door (a browser, the
Electron app, a measuring run with its plate in a window of its own) a draft is the page's
engine as before.

The app. `ShowWindow` leaves the word before `engine.js` under the page only, takes
`engineDraft` lines and answers on that channel. `AppDelegate` makes a second `DawnPlate` at
the Preview's first line (the wall's options through `Options.forDraft`: the same helper,
range and pacing, no film or take, its numbers in `<name>-draft.json`), in a second helper
process. `PlateUnderPage(over:layer:)` puts its layer over the wall's and under the page, in
the box the draft's canvas posts; the layer is given no size whenever the draft's engine is
closed (never hidden: the wall's clock is a display link on the layer), a black sheet covers
the wall's plate while the Preview is up, as the desk hides the wall's frame, and one covers
the draft's layer until the new engine's first frame, so a second Preview does not open on
the last one's picture. The page's clear rule now names the draft's canvas and what holds
it. While the Preview is up the touch screen's fingers go to its helper alone, and to the
wall's alone otherwise. One helper for the launch: leaving Preview closes the engine and
keeps the process, as the wall's does between rebuilds.

After, on the built page with both doors stood in for: 0 adapter asks through two Previews;
the draft's `open` (as `draft`), `hello`, `rect` and `settings` cross its own door; the box
it posts is its canvas's (357,143 663×412 at a 1440×900 window); leaving Preview posts one
`close` there and the next Preview a second `open`; the wall's door holds one `open` as
`show` and no `close` throughout. The same clicks with the wall's door alone (the control):
1 ask, and nothing but the wall's lines at a door.

Checks: `npm run metalpage` grows from nine lines to fifteen (two more phases, the wall's
door alone and both doors, the first the control for the second) and `npm run enginewire`
from 109 to 115 (engine.js run with and without the word, on the app's address and the
web's; the page cannot replace the second door; each door's lines go out under their own
name and each helper's answers reach its own listener alone) with the Swift seams it reads
grown from 7 to 12. The Swift is not built in a cloud session: the PR's native job compiles
it, and what the second layer does in the app's window is
`docs/plan/needs/13-native-6c-2-mbp.md`. No phone change: this is the Mac app alone, behind
View → Plate Drawn by Metal (off by default).

## Found
- **13-native-6c-7** (S, open): the Preview's box has rounded corners on the desk and the
  Metal layer under it is square (the `rect` line carries no radius). Carry the radius in
  `rect`, or square the box when the draft's door is there. Look at it on the MacBook Pro
  first: the page's own frame may already cover the corners.
- **13-native-6c-8** (S, open): the Preview's helper ending is not told to the page and the
  helper is not made again in that launch, so a Preview after it shows the wall's plate
  through the clear box. What this PR does at that end: the helper is given no more lines,
  its layer is put away and the sheet over the wall's plate comes off, and a line written in
  the moment before the app hears of the end is a throwing write whose error is dropped (the
  old write raised an exception nothing caught, which would have ended the app and the wall
  with it; the wall's own helper had the same write and has the same fix). Remake it at the
  next `open`, and say so in the Preview once.
- **13-native-6c-9** (S, open): the draft's black sheet lifts at the first frame after an
  `open`; a frame of the engine just closed that was still in flight could lift it early
  when a Preview is left and re-entered within a frame's time. Stamp the frame with its
  engine's open count and lift on a match.
- **13-native-6c-10** (S, open): the draft's layer is put away by giving it no size; whether
  the wall library's display link on a layer of no size keeps asking (a helper drawing
  frames nobody sees) or stops and resumes is not known from a cloud session. Read it on
  the MacBook Pro (the needs file) and stop the asks while put away if they run.

## Notes
- **13-native-6g**: the Preview has its answer under Metal, so the switch waits only on the
  MacBook Pro's reading of this item (`docs/plan/needs/13-native-6c-2-mbp.md`) and its own
  list.
- **13-native-6c-4**: the draft's helper is opened with no film, take or picture, as the
  wall's has none from the desk yet; a poured still or the mark in a Preview waits on this
  item as the wall's does.
- **13-native-6b-4**: the touch screen's fingers now choose a helper: the Preview's while
  its engine is open or its open is held for the box, the wall's otherwise.
