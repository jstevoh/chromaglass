# 13-native-6b-29b: a Metal plate whose helper stops answering is given back, read on the MacBook Pro
Need: mac
Mac: mbp
Item: 13-native-6b-29b
Run: `swift build` in mac/, then under maclock the debug app on a scratch data folder (`CHROMAGLASS_USER_DATA=<folder>`), the Metal plate chosen, under the page. (1) Five launches with the shader cache cold and five warm: the time from the `open` to its `ready`, from the reports. (2) `kill -STOP` the helper's `node` process (the app's own child, by its id) as soon as it appears, before `ready`. (3) With the plate drawing, `kill -STOP` it and change the window's size once. (4) With the projector window open, (3) again.
Waits: (1) the slowest open is under 10 s, a third of `PlateWatch.limit` (30 s); if it is not, raise the limit and say so in the log. (2) and (3): 30 s after the open or the resize the stopped `node` is gone, the page draws the plate itself, the desk's strip names "Metal plate" under Lost and a linked phone says "The Metal plate stopped answering…" (over the picture only if the page had to reload), the app stays usable the whole time, and the report's errors hold "the helper did not answer an open for 30 s" (or "a resize"), its ending status -31. (4) the wall comes back with the page's plate.
Added: 2026-12-25

The cloud holds the rule (which lines ask, which answer, when it is too long) through the probe and
reads the app's half from its source: AppKit does not compile there. 30 s was chosen, not read: the
opens seen on this laptop took about 2 s, and a limit that ends an honest open is worse in a show
than one that waits a while longer on a dead helper.

If (3) shows the app itself stuck, the cause is the pipe: a stopped helper reads nothing, the app
writes to it on the main thread, and a full pipe blocks that write until the watch ends the helper.
The watch runs on a queue of its own for this reason, so even then it should come back at 30 s.
