# 55-13b, 30a-4: the manifest's words for the two lines
Need: check
Item: 55-13b
Waits: #1651 (it owns `scripts/checks.json`); once it merges, rewrite two `why` entries there
Added: 2026-12-19

55-13b and 30a-4 added lines to two scripts that `scripts/checks.json` already runs,
so nothing new needs registering, but the manifest's `why` no longer says what they hold:

1. **"Readable in a dark room"** (`node scripts/readable.mjs`, shard `browser3`): add that it
   also walks the desk at 1280 x 800, fails a bottle name, dial or panel title cut by its box,
   cut at its panel's foot or broken mid-word (55-13b; the tree before 55-13, 7c3aa19e, fails
   it), counts those labels read at each size, and prints the other cuts it finds as a note
   (55-13c). The extra walk makes it longer than "about two minutes": time it on the Mac
   runner's next deploy and put the number in.
2. **"The spectrum strips draw only on screen"** (`node scripts/stripdraw.mjs`): add the
   quiet patch bay (30a-4): a 60 Hz ride of every RIDE_ORDER fader on Bass Drop renders the
   bay at most 4 times in 2 s while it is off screen on the desk and hidden in the sheet
   (1e903872, before the fix, renders it 118 and 72 times).
