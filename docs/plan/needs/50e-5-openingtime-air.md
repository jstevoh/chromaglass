# 50e-5: the opening time of a look the warm-up built, against one it did not (Air)
Need: mac
Mac: air
Item: 50e-5
Run: npm run openingtime -- --runs 3
Run: npm run openingtime -- --cold --runs 3
Waits: nothing held; 50e-5's check (a warmed look opens in the cached 14 to 27 ms, an unwarmed one pays the 1 s lean compile)
Added: 2026-12-17

The first run times a warm opening, which is what a show sees after the warm-up; the second
empties the Mac's shader cache first (`--cold`), which costs every app on that Mac one slow start,
so it goes last in the batch. The two together are the before and after the warm-up would make.
Nothing here builds the warm-up itself; this is the number that decides whether it is worth it.
