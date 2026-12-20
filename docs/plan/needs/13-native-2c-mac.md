# 13-native-2c: the wall carries on while the show is minimised
Need: mac
Mac: any
Item: 13-native-2c
Run: npm run macshell
Waits: the line "minimised with a cast open: the wall carries on, its frame count rising and its picture moving (13-native-2c)", Gate A row 3
Added: 2026-12-19

Written in `scripts/macshell-windows.mjs` (`windowsQuestion`, `judgeWindows`), run inside part
3's guarded launch; no Mac has run it. If it is red because the wall stops with the show, that is
the item's finding (the projector's own frames should drive the wall), not the bar's. If the wall
never opens ("the wall never opened"), look first at the popup being allowed in the app's web view.
