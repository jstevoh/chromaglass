# 54r-1n-s2: does the show as played pass a 3 hour soak on the projector wall?
Need: mac
Mac: mbp
Item: 54r-1n-s2
Run: at this PR's merge commit or later, with the projector on, the new cord, Displays at 3840x2160 60 Hz (not mirrored), on power, `CG_DAWN_NODE` set to the dawn.node that `bash mac/dawn/build.sh` prints, under maclock: the trial `npm run nativesoak -- --show --metal --wall --wall-size 3840x2160 --wall-hz 60 --minutes 20`, then the soak `npm run nativesoak -- --show --metal --wall --wall-size 3840x2160 --wall-hz 60` (180 minutes, maclock `--timeout 12600`); never `heap` or `vmmap` during either
Waits: the native cut for the 12-30 show. From the trial: the wall's presented rate each minute (the bar is 57 of 60), each minute's `heard` in page.json (54r-1n-s2a: is the sound level read under the helper), that the memory line names three processes with readings, and whether `webContentIds` and `webGpuIds` in the minute rows stay the same from minute to minute (54r-1n-s2h: a process that leaves fails the three-hour memory mark). Under `--metal` the pace bar is nine tenths of 60 unless `--fps` says otherwise. From the soak: PASS or FAIL for each mark, the wall's frames a second per minute, any minute the wall drew under 3840x2160, MB an hour for WebContent, the WebKit GPU process and the helper, and the run's folder
Added: 2026-12-25

The show soak (54r-1n-s) played the page plate. With `--metal --wall` it plays the Metal helper's
plate onto the projector wall, as a show does, and is judged on what the app says the helper and
the wall did each minute: the helper's frames and its longest gap, the wall's presented frames
against its display's refresh, the wall's drawn size, and the memory of three processes.

It needs the owner to plug the projector in: `--wall` refuses to start with no second display, or
with one that mirrors the laptop, and says which. If the wall does not open in the first minute the
run stops and says so (54r-1n-s2g names one cause that may arrive with 13-native-1i). A fail of the
memory or the frames mark on a healthy-looking run is a reading to report, not a bar to move
(54r-1n-s2c).
