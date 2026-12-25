# 13-native-1h-2l: a projector's mode changed while the plate feeds its wall, read in the app
Need: mac
Mac: mbp
Item: 13-native-1h-2l
Run: with the projector plugged in, not mirrored and at 3840 x 2160 60 Hz, `CHROMAGLASS_WALL=1 npm run macshell -- --modechange` under the Mac lock, about five minutes. It opens the wall fed by the helper's plate, changes the projector to 1920 x 1080 and back, then to 3840 x 2160 at 30 Hz and back, and puts it back as it was. A missing dawn.node is red, not a note (`mac/dawn/build.sh` makes one).
Waits: every `mode change:` line green. The line "mode change, the reading" also holds, under `after`, what the laptop's plate did for 45 seconds once the wall closed (13-native-1h-2m, step 3 of `13-native-1h-2n-mbp.md`): `each` is pictures shown of refreshes, a second at a time (every other one is the fault 2m names), `sizes` the surface against the plate's box at 1, 4, 10, 24 and 44 seconds. The engine's canvas after the close is not in it: read `canvas` in the plate's report on disk. If the app dies in the middle, the projector stays in the other mode until the Displays pane or a log out puts it back. The 30 Hz part is also step (3) of `13-native-1h-2b-mbp.md`. A Mac whose screens were mirrored and were un-mirrored for this does not mirror again by itself: turn mirroring back on in the Displays pane.
Added: 2026-12-25
