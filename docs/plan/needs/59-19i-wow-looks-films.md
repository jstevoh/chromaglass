# 59-19i: the owner's eyes on Mirror Loop and Scan Relief, before and after
Need: owner
Item: 59-19i
Run: none
Waits: the owner's yes or no to Mirror Loop with Loop Edge 0.6 and to Scan Relief with Relief Smooth up, each on its before and after film
Added: 2026-12-24

Both looks were rated a wow as they are (round five), so neither changes without the owner's yes. The cures for
what their films showed are dials that are off by default (59-19o, 59-19p). The films are made in the Mac app on
the MacBook Pro with `npm run appfilm`, the same song and seed for each pair, the after take with the dial laid
over the look by the job's `set`. The session that built the dials makes the four films itself, by hand on that
Mac, and shows them to the owner; no Mac batch is asked for them, which is why this file has no `Run:` line. On a yes, the look's entry in `src/presetsVideo.ts` gets the dial; on a no,
the dial stays for anyone who wants it and 59-19i closes for that look.
