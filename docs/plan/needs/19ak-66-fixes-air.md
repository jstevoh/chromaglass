# 19ak-66 a-c: the three Mac-shard fixes read on the Air
Need: mac
Mac: air
Item: 19ak-66
Run: npm run enginehelper; npm run lenstypes; npm run take
Waits: the first main deploy after 19ak-66 whose Mac shards finish on this Mac
Added: 2026-12-18

19ak-66b (enginehelper's clock control counted from the held clock) and 19ak-66c (Classic's
8-tap bloom leaves a pixel with no glow alone) cannot be read in the cloud: enginehelper needs
a real adapter and the lenstypes red was Metal's pow round trip. 19ak-66a (take reads the Rec
dot through the folded header) passed 9/9 in the cloud. Expect: enginehelper's held line green
with about 6.7× against the 4× bar; lenstypes 14/14 with "Classic moved 0.000%"; take 9/9.
If a deploy's shard on this Mac already shows all three green, write that run's id in the log
entry of the PR that deletes this file and run nothing.
