# 19ak-67c: bisect main's Mac-only reds of 12-19 on the Mac they fail on
Need: mac
Mac: mbp
Run: npm run culprit -- --check 'The press and its lift' --back 40, then npm run heldpress at each suspect merge under maclock
Item: 19ak-67c
Waits: a Mac bisect of "The show opens without stopping" on owner-mac-b (red since deploy 1836); heldpress is bisected (below)
Added: 2026-12-19

The bars of these lines are per Mac, and the cloud cannot run them at the Mac's step rate, so
`npm run culprit` only narrows them to the merges between the last green and first red deploy:

- "The press and its lift" and heldpress: red on owner-mac-b from deploy 1843 (03:24Z 12-19).
  Run `npm run heldpress` at each suspect's merge under maclock on that Mac.
- "The show opens without stopping": red on owner-mac-b on every deploy read since 1836 (02:06Z).
- 19ak-67b "A show night": red from deploy 1854 on the owner's Mac; culprit names #1767.
- 19ak-67d "The sound's renders, with a plate": flips; suspects #1748, #1783, #1785.

Reading 2026-12-21 (plan log `docs/plan/log/2026-12/21-mbp-readings.md`): heldpress at #1747, #1752, #1753 12 of 12 ok; #1754 and #1755 17 of 18 ("flat at a pressure of 0.4", the line #1754 added); main `394b352` 19 of 20, a newer Stefan line red (19ak-67f). `npm run culprit` named nothing for either check: "40 deploys of main, 40 did not run it", so the show-opens bisect needs its own run of that check at each merge since deploy 1836.

Reading 2026-12-22 at `4506f10` (screen on and display awake all night, checked before each run; plan log `docs/plan/log/2026-12/22-mbp-readings.md`): `npm run startup` red at every point read, the same two lines ("every pipeline … built ahead": 77 of the 89 the old way built; "every look opens on only what the show waited for"): main `4506f10`, deploy 1836 (`24fd205d`, #1749), its parent `7c3b74f2` (#1750), 10 merges back and 30 merges back (`cb5f696b`). So the red is older than deploy 1836 by more than 30 merges and #1749 is not its cause. The 60-back step (`a92ee7ac`, #1677) was stopped: that harness is older than the maclock bypass and waited on a deploy shard that was waiting on the batch's lock (19ak-67g). Bisect further back with no deploy queued on this Mac.

Reading 2026-12-23 on the MacBook Pro at `fda70ed91` (plan log `docs/plan/log/2026-12/23-mbp-readings.md`): `npm run culprit -- --check "The press and its lift" --back 40` printed no line for the check in 40 runs of main, so no bisect is possible from it. 

Reading 2026-12-23 on the MacBook Air at `fda70ed91` (plan log `docs/plan/log/2026-12/23-mbp-readings.md`): heldpress 19 of 20; the only FAIL is the owed Stefan rim line (38w-19e, red since #1796, which CI runs as `--owed=rim`): "-0.098 a second over 2 cells at 240, the same cells -0.093 at 360 (0.95 of it)" on all three plates. The thin-gap control ok (-1.683 to -0.857, 0.51 against Stefan's 0.54). Not an Air red, so no bisect there.

Reading 2026-12-23 night on the MacBook Pro at `3ca62bb` (plan log `docs/plan/log/2026-12/24-mbp-readings.md`), screen on and the app's window in front: `culprit` again finds no line for "The show opens without stopping" in 150 main runs. startup's no-stop line passes locally; startup exits 1 on its pipeline FAILs, so the red is those and not a stop. Not bisected.
