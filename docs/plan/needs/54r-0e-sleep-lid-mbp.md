# 54r-0e: real sleep, a closed lid and the cable on the Metal wall, read on the MacBook Pro
Need: mac
Mac: mbp
Item: 54r-0e
Run: with the projector plugged in and the owner at the laptop, `node ~/cg-scratch/bin/maclock.mjs run --label "<thread>" -- ~/cg-scratch/projector-reading/run.sh --order RB` (the 2026-12-24 recovery pass, about 6 minutes), then by hand on the Metal wall: pull and replug the cable, put the Mac to sleep and wake it, and close and open the lid.
Waits: after each of the three the wall is back on the projector by itself at the size and rate it had, lit, with the look and the sound still running; the power log shows a full system sleep, not only a dark display; the Metal wall's surface size read before and after (13-native-1p).
Added: 2026-12-24

Recovery after real sleep and a closed lid gets a piece of work of its own once the plate-fed wall
(13-native-1h) has merged; this file is what it reads.

A real sleep needs the maclock queue empty and no keep-awake hold from any job (`pmset -g assertions`
before the run): on 2026-12-24 the display went dark for 9 s and the Mac never slept. Take the Metal
wall as the show will play it, fed by the plate, once 13-native-1h is merged. The kit's own window for
the cable is about 40 s in and 3 minutes long, with a banner on screen for each ask; read
`osascript -e 'get volume settings'` first, because a muted laptop hides the spoken cues.
