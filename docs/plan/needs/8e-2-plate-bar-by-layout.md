# 8e-2: may Load-in's plate bar differ from the header's actions? (the owner's answer)
Need: owner
Item: 8e-2
Waits: the owner's answer on whether the plate bar may carry different actions on setup and Load-in than the header, and whether Load-in's bar may wrap to a second row
Added: 2026-12-22

Antigravity's 8e-2 (#1874) adds `WallTestBar` ("Live | Test pattern" and "Identify") to the plate bar on
setup and Load-in. `npm run layout` goes red twice: "on setup, the plate bar and the header carry the
same actions" (the plate-mode segmented control is not in both), and "plate preview and Save button
same box on Perform/Sequence/Setup" (Load-in's bar wraps one more row, so the plate drops 42 px at
1280). Both checks' pins move only on the owner's own answer, so the PR was not merged and its
commit was not carried. Once answered: either the bar fits the same rows and the header carries the
same actions, or the check's pin moves; then carry the PR (one PR, phone version, plan log).
