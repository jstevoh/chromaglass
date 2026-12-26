# 50h-19: the third Mac's first part
Need: owner
Item: 50h-19
Run: gh variable set HOME_PARTS --body '{"owner-mac-c":["sound2"],"owner-mac-a":["sound2"]}'
Waits: the repository private, and the third Mac set up and its runner online once
Added: 2026-12-26

1. After the repository is private, the third Mac's runner should show as online on a night it is
   free. If GitHub has dropped it (two weeks without connecting), connect it again.
2. Run the line above, then let the night's sweep come.
3. Read the job `Measure · sound2`: it should name `owner-mac-c` and end "14 of 14 checks green".
   The Air took 6 min 17 s.
4. Red there and green on the Air: take `owner-mac-c` out of the line again and say why in the log.
