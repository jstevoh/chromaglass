# 47p-7c-2s: a real second launch on the Air opens on its held grid

Need: mac
Mac: air
Item: 47p-7c-2s
Run: launch the app on the Air, apply Chemical Clock, wait 60 s, quit; launch again and apply the Clock within ten seconds; read the governor's move log on the bug page (then the same with Lava Lamp)
Waits: a Mac session; `npm run rungs` replays it, but only a real launch shows the real costs
Added: 2026-12-19

The replay (`scripts/rungs-held.mjs`, in `npm run rungs`) shows a second launch opening on the
grid the first one held, at half a second, with no 1024² try. Owed: the same on the Air's GPU.
Launch the app on the Air, apply Chemical Clock, leave it 60 s (the held rung is kept after 30 s
with no move), quit, launch again and apply the Clock within ten seconds. Read the governor's
move log (the bug page's quality lines): the second launch's first rung is the first's held grid,
no `1024²` line in its first minute, and no frame over the budget on the way. Then the same with
Lava Lamp. Write the numbers into a plan log entry under 47p-7c-2s and delete this file.
