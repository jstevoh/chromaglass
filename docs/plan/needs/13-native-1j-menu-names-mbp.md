# 13-native-1j, 13-native-1k: the Projector menu's new words on a real projector
Need: mac
Mac: mbp
Item: 13-native-1j, 13-native-1k
Run: with the projector plugged in, under the Mac lock: `CHROMAGLASS_WALL=1 npm run macshell -- --projector`, keeping the "with the desks on it the swap is offered" line whole. Then mirror the displays and run plain `npm run macshell` with `CHROMAGLASS_WALL` unset (the room sees it: that is the point), keeping "the Projector menu opens on what is plugged in" and "this check says in its log when macOS copies it onto the projector". Run that second one once more with the `projectors.note` line in `ProjectorMenu.swift`'s `notice()` commented out, and put it back.
Waits: the crossed menu opening on "The controls are on the projector" on the real screen; the mirrored check's warning in the app's own log, and that line red with the note taken out. Without a mirror only its silence is tried.
Added: 2026-12-25
