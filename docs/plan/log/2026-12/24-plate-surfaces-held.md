# The plate under the page opens: its surfaces are held until the helper has them, on a row the system sized

Ships: 13-native-6b-25, 13-native-6b-27

**What was reported.** On the MacBook Pro the Metal plate under the page never opened. A plain
launch of the debug app left `$TMPDIR/chromaglass-plate.json` with 0 frames, `under` true, surfaces
of 1326×684 px and one error from the helper: "importIOSurface: no IOSurface 250 (made without
kIOSurfaceIsGlobal?)" at `openSurfaces` (scripts/dawnplate-host.mjs). Two more launches, read by the
work on the page-driven plate's speed, said the same with times: the page's first box and the
engine's `open` at 0.66 s, the helper's fault at 1.90 s naming IOSurface 280, 2 boxes sent by then,
the helper still alive at 30 s and the stage still on "Starting the graphics". Three launches, three
faults, no frame.

**Why.** The app makes the plate's surfaces and names them to the helper by id in the engine's
`open`. The helper looks those ids up only once its engine has started, more than a second later
(0.66 s to 1.90 s above). A surface made global lives only as long as somebody holds it, and the
only holder was the app's `surfaces` array. When the page's canvas box arrived a second time at a
size the set did not fit, `placed()` made a new set at once and put it in `surfaces`: the first
array's last reference went, the system destroyed its surfaces, and the helper then looked up ids
that named nothing. A move to a screen of another scale (`rescaled`) did the same. The surfaces were
made global all along; the helper's guess in its message was the wrong half.

**What changed (13-native-6b-27).** Two parts, both in the app, no message changed shape and the
helper is untouched.

- Until the helper has answered the open with `ready`, a new box is only kept: no new set and no
  resize, in `placed()` and in `rescaled`. At `ready` the app brings the helper to the latest box
  with one resize (`fitToPlace()`), so the plate still ends at the size the page asked for.
- The set an `open` names is held until that open is answered, or the helper ends, whatever is put
  in `surfaces` meanwhile. That covers a second `open` sent while the first is unanswered (a
  reopen, an engine swap). The hold is `NamedSets` in the shared core
  (mac/Sources/ChromaGlassShellCore/PlateSurfaces.swift), so it builds and is checked on Linux.

Only an open's set is held. A resize names a set too, but a resize that fails is answered by an
error line that cannot be matched to it, so a hold there would either never let go or let go of the
wrong set; waiting for `ready` is what keeps a resize from naming a set the helper will not find.

**The odd-width crash (13-native-6b-25).** `makeSurfaces` asked for a row of width × 4 bytes (× 8
in half float) by hand. The helper's import refuses a row that is not a multiple of 16 bytes, which
is how a 1326 px canvas aborted it on the Air: 1326 × 4 = 5304. The row is now asked of the system
(`IOSurfaceAlignProperty(kIOSurfaceBytesPerRow, …)`) and the report carries the row read back from
the first surface (`surfaceRow`). Everything that reads a surface's pixels already asked the surface
for its row, so nothing else moved.

**What the checks say.** `npm run macshell -- --core` goes from 246 to 258 lines, all ok. Seven of
the twelve new lines drive the real hold through `cgshell-probe platesurfaces`, with weak references
saying which sets are still alive after each step. Without the hold (`loose`, the control) the first
set is gone the moment the second is named: alive `[[0],[1],[1],[1]]`. With it: `[[0],[0,1],[1],[1]]`,
and the hold's count `[1,2,1,0]`; a helper that ends lets go of every set (`[1,2,0]`). Two run
the order the fault was reported in, an open and then a second box before the answer: loose, the
open's set is gone at the box (`[[0],[1],[1]]`); held, it outlives the box until the open is
answered (`[[0],[0,1],[1]]`, the hold's count `[1,1,0]`). One line refuses a bad word. Three read
the app's source with every comment dropped, line and block, and its strings kept (one more line
proves that reader on a made line): the set is named before the open is sent, let go at `ready` and
at both of the helper's ends, and touched nowhere else; until the first `ready` nothing makes a new
set or sends a resize, `ready` runs `fitToPlace()`, whose whole body is read, and the file's ways
to make a set or send a resize are counted; the row is asked of the system once and reported.
Against main's plate source those twelve lines read 9 ok and 3 FAIL; on this
branch 12 ok and 0 FAIL. The one review pass this entry gets found that the first version of the
three source lines stayed ok over eleven undone fixes (the right text left in a comment beside the
wrong code, the hold let go in a second place); the lines above are the tightened ones.

**What the cloud cannot show.** The app's Swift compiles only on a Mac (the PR's native Mac job),
and no surface can be made here. That the plate opens and draws at 1326 px, before and after, is a
reading on the MacBook Pro: docs/plan/needs/13-native-6b-27-mbp.md. The cause above is read from the
code and from the order of events in the three reports; that reading is what proves it.

**Beside it, not in this PR.** A fault before the first `ready` still leaves the stage waiting with
the helper alive: the app takes the plate back only when the helper exits or cannot start. The work
on the page-driven plate's speed filed that as its own item and it has its own thread, which should
start from this PR's `took()`. Until it lands, an open that faults is never answered, so its set
stays held until the helper ends: one set for each faulted open. A fault is not counted as an answer
on purpose, because faults also come at other times, and counting one would let go of a set whose
open is still pending, which is this bug again.

## Found

- **13-native-6b-27** (S, Claude, shipped here) the Metal plate under the page never opened on the
  MacBook Pro: the app let go of the surfaces it had just named to the helper when a second canvas
  box of another size arrived before the helper had looked them up ("importIOSurface: no IOSurface
  250", 0 frames). The app now waits for `ready` before it makes a new set, and holds the set an
  open names until that open is answered.
- **13-native-6b-27b** (S, Claude, open) a resize whose import throws is answered only by the
  helper's bare `{"error":…}` line, never by `resized` (scripts/dawnplate-host.mjs, the catch on
  its input chain), so the app's `resizing` stays up and it asks for no frame until a later resize
  succeeds. The helper could answer `{"resized":null,"error":…}` as it does with no engine, which
  the app already reads as a failed resize.
- **13-native-6b-27c** (S, Claude, open) while a window is dragged every box that does not fit
  makes a new set and sends a resize, and each new set frees the one before it: a resize the helper
  has not reached yet then names surfaces that are gone, and fails with an error line. The last
  resize names the set that stays, so the plate ends right, but the report fills with errors and
  the engine is resized for nothing. One resize in flight at a time (the next sent when the last is
  answered) would end both.
- **13-native-6b-27d** (S, Claude, open) the wait in 6b-27 ends at the helper's first `ready`, not
  at the answer to every open. On a second open sent before the first one's `ready` (a reopen while
  the helper is still starting), that first `ready` lets a new box make a set and send a resize
  that queues behind the second open, and every such resize but the last names surfaces that are
  gone by the time the helper reaches it. The second open's own set stays held, so the plate still
  opens; what is left is the resize errors of 6b-27c in one more place. Found by reading, in the
  review of this entry's check; not run. Waiting for "no open unanswered" is not the fix as it
  stands: an open that faults is never answered, its set stays held until the helper ends, and
  every later resize would wait for ever. It belongs with the work that makes a fault at open a
  refusal.

## Notes

- **13-native-6b-25** shipped here: the row is asked of the system and reported as `surfaceRow`.
  Read with it: in half float, the MacBook Pro's own screen, 1326 × 8 = 10608 is already a multiple
  of 16, so there only an odd width asks for a bad row; in 8 bit (`--sdr`, or a screen without
  extended range, as on the Air) any width that is not a multiple of 4 did. That is why the
  MacBook Pro at 1326 px showed 13-native-6b-27's fault and not this abort. The reading with
  `--sdr` is in docs/plan/needs/13-native-6b-27-mbp.md.
