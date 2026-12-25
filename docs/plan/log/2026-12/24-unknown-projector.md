# A projector nobody has met: the native app's Projector menu

Ships: 13-native-1i

The owner asked on 2026-12-24: the shows will use projectors whose make nobody knows until the
laptop is plugged in on the day, so the native app has to cope with whatever is on the cable.

**What was wrong**, read in the source with made-up displays. A pulled cable, a replug and a
projector plugged in after launch were already handled. Four things were not, and each sent the
performer to System Settings with a room waiting: macOS mirroring the desks to the wall (AppKit
does not even list a mirrored display, so the app saw no projector); two outside screens, where
the first one listed was the wall and nothing could say otherwise; the desks on the projector
and the show on the laptop; and a link that carries 4K at 30 Hz only, said nowhere. A fifth: a
wall whose resolution changed under the show kept the window's old size.

**What changed.** A **Projector** menu in the native app (`WallScreens.swift` in the core says
what is in it, `ProjectorMenu.swift` reads the displays from CoreGraphics and carries it out):
what the cable agreed on, Put the Show on the Projector, Stop Mirroring, Swap the Desks and the
Show, which screen is the wall (kept as `wallScreen` in show.json by the display's own UUID), and
one smoother mode when the link is under 50 Hz. A new mode goes back by itself in 15 seconds
unless somebody says the projector shows a picture. Mirroring and a slow link are also said
unasked, on the laptop. Every display change ends at log out. The window is laid again when the
wall's size changes, and the page is told which screen was picked (`isWall`) and when to open
its projector (`projectorsend`, the app's own event).

**Tests keep off the projector.** With a projector plugged in, every launch of the native app
opened its wall there, so the day's films, leak checks and soaks played on the wall in front of
the owner, who took them for the show; one flickered. A launch with `--check-eval` or
`--dawn-plate` (all of them have one) now stays on the laptop's own screen (`WallPermit.swift`).
The rule is in the app, not in each script, so a scratch harness nobody edited is covered too. A
test of the projector says so with `CHROMAGLASS_WALL=1`; `macshell -- --projector` does it itself.

**Two sheets that could mislead in a hurry.** Return pressed "Keep" on the "Is the projector showing
a picture?" sheet, so a key meant for the desk could keep a mode the wall shows nothing of. Keep now
takes a click, and Escape goes back. And the slow-link notice blamed the cable even while it offered the
same size faster: it now says the picture can go faster at the same size, and speaks of the cable
only when nothing faster exists at that size.

**Measured.** `npm run macshell -- --core`: 304 of 304 with main merged, 15 of them this item's
(`scripts/macshell-wall.mjs`, "unknown projector: …", and who may draw on the wall): 720p to 4K in 16:9, 16:10
and 4:3, the wall changed under the show, two outside screens, the pick kept on disk, mirrored,
swapped, two of one model, the slow link and the way back. On the MacBook Pro with a 4K 60 Hz
projector, `npm run macshell -- --projector`: 288 of 288, the two sheet changes above in it.
That was before main's wall fed by the Metal plate (13-native-1h) came into this branch. Its first run left the projector at 1280 × 720: the 2x mode it was found in is only in
macOS's longer list, which the trial's own way back now reads. Seen from outside the app: a check's launch put 0 windows on the projector
in 14 looks, 0 in 15 with the Metal plate, and with `CHROMAGLASS_WALL=1` one window covering it at
3840 × 2160 and 60 Hz.

No phone version: the choice is between screens cabled to the Mac, and lives in its menu bar.

## Found

- **13-native-1i** (M, Mac): the native app copes with a projector nobody has met: a Projector
  menu that says what the cable agreed on, puts the show on the wall, stops mirroring, swaps the
  desks and the show, picks the wall's screen and offers one smoother mode on a slow link. Tried
  on one real projector (4K, 60 Hz); 720p, 4:3 and 16:10 ones only as modes of that one or made up.
- **13-native-1j** (S, open): with the desks on the projector, the Projector menu's first line
  names the laptop's panel (it is where the show is), above the swap. True, but it may read oddly
  in a hurry.
- **13-native-1k** (S, open): a mirrored projector shows whatever the laptop shows, so a film or a
  check run while macOS mirrors still lands on the wall. The app cannot keep off a copy; the
  Projector menu's Stop Mirroring is the way out. A build from before this change does not know the
  switch either.
