# `npm run phone` runs to its end again, and sees the remote's lost-plate line

Ships: 8-tabs-b-2, 13-native-6b-14o

`npm run phone` stopped at its "Full layout" step with a 60 s tap timeout. More › Tabs had been
left open: since 8-tabs-b its bottles are read in place, and the old scrim tap went with the button
that used to lead away. The sheet rightly stays open in the app, so the check now closes it before
tapping More. Nothing after that step had been read since #1940; all of it is green.

The phone remote's warning for a lost Metal plate (13-native-6b-14j) was held by the snapshot and
the delta checks only. Three lines now ask a browser, with a stand-in laptop on the socket: the
sentence is drawn on the remote's Controls, whole and on screen, upright and on its side, and goes
when the laptop says nothing is lost. The page under test reaches no relay.

Cloud, Chromium with SwiftShader: `npm run phone` stopped partway before, 484 of 484 after. The
third line first passed with the warning never drawn, and again with the page crashed or moved off
Controls; it now asks that the line was up and that the header it sits in is still there.

## Found

- **13-native-6b-14j-1** (S, Claude, idea): the lost-plate warning is drawn on the remote's Controls
  view alone. The phone opens on Draw, so a performer painting from Draw, or on Songs, is not told.

## Notes

- **8-tabs-b-2** its needs file is settled. The 66% portrait plate share it shared the red with was
  fixed earlier (see 25-8-tabs-b-2-phone-red).
