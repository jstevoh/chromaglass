# 54n-11g: what does a minimised show do on the native app today?
Need: mac
Mac: mbp
Item: 54n-11g
Run: npm run macshell
Waits: 54n-11g, which cannot be written until this is read. From the windows part: the covered line (a check), the minimised line (a note today: frames a second of the app beside a bare web view, minimised), and the 13-native-2c line ("minimised with a cast open: the wall carries on, its frame count rising and its picture moving")
Added: 2026-12-25

Gate A's rows 2 and 3 ask that a covered show keeps drawing and that a minimised show's wall
carries on. The native line already measures both on the page's plate
(`scripts/macshell-windows.mjs`: covered is a check, minimised with a cast open is a check,
13-native-2c), and it measures a minimised show with no cast as a note, on purpose:
`mac/Sources/ChromaGlassNative/KeepDrawing.swift` says a page in a minimised window cannot be
kept drawing by anything the app is allowed to do. No reading of that note is written down
anywhere in the plan, which is why this file asks for one.

What 54n-11g is really short of is the Metal plate. The windows part knows nothing of it: since
13-native-6b the show's frames come from the helper, asked for by a display link on the show's
window, and the wall is fed from those frames (PR 2118). So the two readings nobody has are:

1. With the Metal plate on and the show minimised, does the helper keep being asked for frames
   (the frame clock's count rising), or does the link stop with its window?
2. With a cast open on the Metal-fed wall and the show minimised, does the wall's picture keep
   moving (`scripts/macshell-platewall.mjs` asks this of a covered window only)?

Neither can be asked without a hide hook reachable in a `--dawn-plate` run, in
`ShowWindowCheck.swift` and `scripts/macshell-windows.mjs` (open PR 2117 rewrites both) and
`DawnPlate.swift` (four open PRs, and about 600 bytes under the size limit until 13-native-6b-22c
splits it). So the line is written after those land. By hand, today: open the app on the Mac with
a cast open, minimise the show with the yellow button, and watch the projector's picture for ten
seconds; if it freezes, that is the bug 54n-11g names and it is a show blocker for any night the
desk is minimised.
