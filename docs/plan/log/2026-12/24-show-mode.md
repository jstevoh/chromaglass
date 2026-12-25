# Show mode: one switch for the Mac's own settings, and all of them back afterwards

Ships: 13-native-1v

The owner asked on 2026-12-24, reading the list of settings to change on the laptop before a
show, whether one mode could turn them all on and off, and said to build it.

**What was wrong.** A Mac left as it is puts its own things on the wall: a message slides over
the picture, Night Shift turns it orange at sunset, a mouse thrown aside opens Mission Control.
Each has its own place in System Settings, to be found before a show and again after it.

**What changed.** Show > Show Mode in the native app. It turns on Do Not Disturb, holds Night
Shift off and parks the hot corners, and says in the menu how the rest stands: the projector
extended or mirrored, its size and rate, where the sound goes, the charger. Each value is on disk
before it is changed (`ShowMode.Keeper`), and only what was changed goes back: at the switch or a
quit, by a second small process when the app dies, or at the next launch after a power cut. A
crash under ten minutes old is the same show, so the mode comes back on.

macOS lets no app turn on a Focus. A shortcut can, once a person has added it, which is the
one step asked of them, from the menu, once per Mac. Night Shift has no public door either; the
class System Settings itself uses is asked, checked piece by piece first, and a Mac where it
differs is told so in the menu and left alone.

Hot corners could not be done the documented way: on macOS 27.3 a value saved in the Dock's
settings does not reach the running Dock (read back unchanged, also after the Dock's two
"changed" notices), and none of eleven sets of `presentationOptions` made the Dock turn them
off. The Dock's own pair of calls does it at once with no restart, and is read back.

**Measured** on the MacBook Pro (macOS 27.3, `npm run macshell -- --showmode`, 281 of 281): made
warm with Mission Control in a corner, the Mac read Night Shift off and all four corners off with
the mode on, and what it had read before 0.0 s after the switch and 1.0 s after a kill -9. Core
rules on made-up Macs: 382 of 382. That first run left two lines in the Dock's settings, a corner
written as "nothing" where nobody had set one; the trial takes its own lines out now, and its last
check reads them. Do Not Disturb waits for the one step (`docs/plan/needs/13-native-1v-quiet-mbp.md`).

With the shortcut added, the same run passed 283 of 283 and proved nothing: a Focus of the owner's
was on already, the shortcut took any Focus for a silent Mac, and the menu said "Notifications are
silenced" with nothing changed. A Focus lets through whoever its owner chose. Now Do Not Disturb
takes its place and the menu says so, the shortcut can say which Focus is on without touching it,
and the trial counts only a Do Not Disturb it saw turned on. It will not end an owner's Focus unless
started with `--over-focus`. Core rules: 382 of 382.

In the app itself, on made-up settings and under the lock (339 of 353): the switch picked in the
menu ticked, said each thing it had done and each it had not, named the real projector as 3840 ×
2160 at 60 Hz, and picked again left only itself. One of the 14 reds was this menu's own list,
which had never been told of the four NDI lines both apps have carried since 13.3-7: it is told
now, in the Electron menu's order. The other 13 name nothing of Show mode's: two are the take that
reads 0.0 s long (known since 12-18), most of the rest ran with the real projector plugged in, on a
build from before a check's launch kept off it, and three are rates near 90 where 120 is asked.
They have not been read again on a build that carries both this and the rule that keeps a check's
launch off the projector.

No phone version: these are settings of the Mac the app runs on, and live in its menu bar.

## Found

- **13-native-1v** (M, Mac): the native app has a Show mode: Do Not Disturb on, Night Shift held
  off, hot corners parked, the projector, sound and charger read out, and everything put back
  after a switch-off, a quit, a crash or a power cut.
- **13-native-1w** (S, open): Show mode cannot stop macOS installing an update by itself in the
  middle of a show, nor turn down the alert sound. The menu could at least say when an automatic
  install is waiting.
- **13-native-1x** (S, open): Do Not Disturb is told from another Focus by its English name. On a Mac
  in another language one that was on already goes off after the show. And a Focus that gave way is
  asked about when the switch ends the show, not when a crash does.
