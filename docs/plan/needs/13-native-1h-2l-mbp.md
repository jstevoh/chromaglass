# 13-native-1h-2l: a projector's mode changed while the plate feeds its wall, read in the app
Need: mac
Mac: mbp
Item: 13-native-1h-2l
Run: with a projector plugged in and its wall fed by the Metal plate (a plain launch, Send the show to the wall from the palette; `CHROMAGLASS_WALL=1` in the command once a check's launch keeps off the projector by default), change the projector's mode (the Displays pane, or a script tool if the Mac has one by then: it had none on 2026-12-24) from 3840 x 2160 to 1920 x 1080 and back. After each change read the wall's state (`width`, `height`, `output`), the app's `metalProjector.stats` (`size`, `drawn`, `drawnLeast`, presented, repeats, GPU errors) and the plate's report (`stage`).
Waits: the surfaces and the engine's canvas follow the wall to its new size inside a few seconds with no black frame held and no GPU error, and return whole on the way back. The rule itself is held by known answers in `npm run macshell -- --core` (`plate stage` and the page's "a fed wall whose screen changed size is told the new stage"); this is its reading in the app on a real mode change. The same sitting can read 13-native-1h-2m: after the wall closes, how long the laptop's canvas stands at half its box and whether the laptop's layer presents every other frame, on this change and on the commit before it.
Added: 2026-12-25
