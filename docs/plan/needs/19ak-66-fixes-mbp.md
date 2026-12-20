# 19ak-66 a-c: the three Mac-shard fixes read on the MBP
Need: mac
Mac: mbp
Item: 19ak-66
Run: npm run lenstypes; npm run take
Waits: the first main deploy after 19ak-66 whose Mac shards finish on this Mac
Added: 2026-12-18

19ak-66c (Classic's 8-tap bloom leaves a pixel with no glow alone) cannot be read in the
cloud: the lenstypes red was Metal's pow round trip. (19ak-66b, enginehelper, is #1694's line
on main now.) 19ak-66a (take reads the Rec
dot through the folded header) passed 9/9 in the cloud. Expect: lenstypes 14/14 with "Classic moved 0.000%"; take 9/9.
If a deploy's shard on this Mac already shows both green, write that run's id in the log
entry of the PR that deletes this file and run nothing.
