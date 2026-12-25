# 54r-6: read the Ready list on the show rig
Need: mac
Mac: mbp
Item: 54r-6
Run: a plain launch of the native app built from main at or after this PR, the projector plugged in and the show sent to the wall, a controller plugged in; open the Ready panel and read its seven lines, ten minutes. No lock needed beyond the Mac's own queue.
Waits: nobody is held; the list is live, and the 12-30 go or no-go leans on it reading true in the native app
Added: 2026-12-25

1. **54r-6** ships the Ready panel (desk: panel browser, Stage, Ready; phone: More, Ready for the show). `npm run showready` holds its rules on made-up readings; no cloud session can see it read a real projector, a real controller or the Metal plate.
2. On the MacBook Pro, in the native app, with the projector plugged in and the wall up, open Ready and write down each line's colour and sentence: Sound, Projector, Wall, Awake, Offline copy, MIDI, Plate.
3. The questions to answer: does Plate read `ok` while the Metal plate draws (is `engineStatus` meaningful there, or does it describe the idle page plate); do Projector and Wall read the native wall (the cast and fill readings come from the page's cast session, which the native wall may not use); does Awake read the app's own keep-awake; does Offline copy say the app carries its own copy.
4. Then plant three faults and check the line turns and names the right control: unplug the chosen controller (MIDI), switch the wall to Test pattern (Wall, red), choose a sound source and stop the music (Sound).
5. A line that reads wrong on the rig is a bug in `src/app/readyNow.ts`'s gathering, not in the rules: fix the reading there and add its case to `scripts/showready.mjs`.
