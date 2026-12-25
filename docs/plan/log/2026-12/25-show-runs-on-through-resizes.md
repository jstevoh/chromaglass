# The native show runs on while its window is dragged and while it is in the Dock

Ships: 13-native-6b-27c, 54n-11g

Two things an operator does to the show's window in the middle of a night, and the picture stopped
or stumbled for both. A third fault turned up on the way.

**The drag (27c).** The plate is drawn by a helper into surfaces the app makes and names, and a
corner being dragged changes the canvas's box on nearly every refresh. The app made a new set for
every box, and in doing so freed the set the helper had just been told of and had not read yet.
Made boxes, same twelve-box drag: before, 12 resizes sent, 11 of the 12 naming a set already gone,
up to 9 unread at once. Now one resize is out at a time and the newest box waits for its answer
(core `ResizeTurn`): 5 sent, every set still there, never more than 1 unread, and it ends on the
last box. On a Mac (60 Hz, 180 window sizes in 3.0 s, one run without and two with):

| | without | with, run 1 | with, run 2 |
|---|---|---|---|
| resizes the helper made | 177 | 29 | 30 |
| frames a second during the drag | 13.6 | 44.8 | 41.9 |
| longest gap | 293 ms | 74 ms | 204 ms |

About 58 frames a second before and after the drag in all three, and all three end with canvas, box
and surfaces the same size. The freed sets raised no error there; what was seen was the slowdown.

**The Dock (54n-11g).** With the page's plate on the projector's Metal wall, the wall stood still
for as long as the show was minimised: 38 new frames a second before, 0.0 for all thirty seconds, 37
after, twice. macOS stops the animation frames of a page nobody can see, and the Metal wall only
ever took what the page sent it. The page's own projector window never had the fault, because it
asks the show for each frame. The wall now does the same: after a tenth of a second with no page
frame it asks on its own refreshes, and it stops as soon as the page draws by itself (core
`PageAsk`, wired in `PageAsker.swift`). A show nobody has minimised is never asked. The helper's
plate on the wall did not have the fault: 57 to 58 a second throughout.

@@AIR@@

**The box line.** With a wall up the app tells the helper its window's box in a line of its own, and
the helper handed it to the reader of engine settings, which knows no such line and refused it. So
the engine never heard of the laptop window's new size while the projector was on. The line now goes
straight to the engine (`scripts/dawnplate-host.mjs`); `npm run enginewire`: before, 0 sent and 1
refused; now 1 sent, and a box with no size goes to neither.

`npm run macshell -- --core` holds the rules (`resizesCore`, `pageAskCore` and the judges of the
readings above) and runs anywhere. `npm run macshell -- --windowed` is the reading, on a Mac.

No phone version: the change is inside the Mac app and its helper, and no control changed.

## Found
- **13-native-6b-27i** (XS): the app's box line never reached the helper's engine while a wall held
  the plate's size. Fixed here.
- **54n-11l** (S, N, open): a page that takes 150 ms or more a frame can have up to four of the
  wall's asks waiting, not two, because an ask still owed after a quarter of a second is counted as
  declined. The room then sees a moment about half a second old. Seen in made timings only
  (`cgshell-probe pageask`), not on a Mac, and not held by a check.

## Notes
- **13-native-6b-27c**: done here.
- **54n-11g**: done here for a window in the Dock, on a Mac whose screens mirror each other. The same
  reading with the projector as its own screen is `docs/plan/needs/54n-11g-windowed-projector.md`,
  which takes the place of the older request for a first reading.
- **13-native-1u**: the covered show has the same answer now if it ever needs one, since the ask
  looks at whether a frame came and not at why it did not.
