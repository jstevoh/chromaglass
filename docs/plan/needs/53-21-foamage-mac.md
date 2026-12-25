# 53-21: the coarsening check's full sixty seconds, read on a Mac
Need: mac
Mac: any
Item: 53-21g
Run: npm run foamage
Waits: the plan row asks for a 60 s check. A cloud session steps this plate at about 2.7 s a step, so sixty seconds twice over (the coarsening run and its control) is about five hours there; the cloud reading is 20 s (`npm run foamage -- --seconds 20`): 5/9, lines 3, 5, 7 and 9 red. On a Mac the same command is minutes. Wanted: its nine lines at the full sixty seconds. Lines 3 (the foam coarsens: three more cells shrunk away than the control's), 5 (the dry law: five-sided cells shrink, seven-sided grow; one reading of seven sides short at 20 s), 7 (the mean cell grows in a straight line, by the gas) and 9 (the oil share stays within 0.05 of a share) were red at twenty seconds, for the reasons in PLAN 53-21n, 53-21h, 53-21i and 53-21b; say what they read at sixty, where line 5 may have its readings. The other five were green: if one is red at sixty, the bar stays and the entry says which and by how much. Also wanted: the control's count of cells at 60 s (31 of 38 at 20 s), which is 53-21i's number, and, once the check has a flag for the dial, the same at the dial's 0.5 (53-21k).
Added: 2026-12-25

The known-answer half (`npm run foamagemarks`, made foams whose law is planted) runs in the `logic` shard on every pull request and needs no Mac.
