# 53-21: the coarsening check's full sixty seconds, read on a Mac
Need: mac
Mac: any
Item: 53-21g
Run: npm run foamage
Waits: the plan row asks for a 60 s check. A cloud session steps this plate at about 2.7 s a step, so sixty seconds twice over (the coarsening run and its control) is about five hours there; the cloud reading is 20 s (`npm run foamage -- --seconds 20`): 7/9, lines 5 and 7 red. On a Mac the same command is minutes. Wanted: its nine lines at the full sixty seconds. Lines 5 (the dry law: five-sided cells shrink, seven-sided grow) and 7 (the mean cell grows in a straight line, by the gas) are expected red, for the reasons in PLAN 53-21h and 53-21i; say what they read. The other seven were green at twenty seconds: if one is red at sixty, the bar stays and the entry says which and by how much. Also wanted: the control's count of cells at 60 s (22 of 38 at 20 s), which is 53-21i's number.
Added: 2026-12-25

The known-answer half (`npm run foamagemarks`, made foams whose law is planted) runs in the `logic` shard on every pull request and needs no Mac.
