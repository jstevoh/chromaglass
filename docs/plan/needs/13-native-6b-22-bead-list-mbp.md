# 13-native-6b-22: the from-page plate's pace with the empty bead list fixed
Need: mac
Mac: mbp
Item: 13-native-6b-22
Run: `swift build` in mac/, then the 13-native-6b-7a run (`--dawn-plate <out.json> --from-page --seconds 20`, galaxy with the toolAmount hooks) at a main that has 13-native-6b-23, beside the same run at `15d0c3a` (before it)
Waits: the screen on and the display awake (flag absent and pmset's last event "Display is turned on"); fps, refresh, missed a minute and errors both ways, and a screenshot at 15 s that shows the page's look drawn, not "Starting the graphics"
Added: 2026-12-22

On 2026-12-22 every from-page run on the MacBook Pro paced at about 4.5 fps on a refresh it read
as about 7 Hz, with the "bead list" validation error on each (13-native-6b-23, fixed in
`docs/plan/log/2026-12/22-bead-list-binding.md`). If the errors go to 0 and the pace stays slow,
6b-22 has a second cause in the from-page path; delete this file once either is read.

Reading 2026-12-24 on the MacBook Pro at `fda70ed91`, screen on (plan log `docs/plan/log/2026-12/24-late-mbp-air-readings.md`): the look check ran to its end: 3.0 fps, refresh 39.3 Hz, 1 error ("the helper ended (11) after 120 frames", 13-native-9e); the same check at `15d0c3a` (before 6b-23): 4.6 fps, 0 errors. Screenshots at 15 s are kept on the MacBook Pro. The bead-list fix did not bring the pace up, so 6b-22 has another cause in the from-page path.
