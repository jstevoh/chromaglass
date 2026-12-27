# 50h-10: give the MacBook Pro's runner its own label, then read the first night
Need: mac
Mac: mbp
Item: 50h-10
Run: bash scripts/macrunner-setup.sh owner-mac-b
Waits: the nightly sweep's Mac shards: until the runner carries the label `owner-mac-b` the probe stands down every night with a warning, and no Mac shard runs anywhere
Added: 2026-12-24

A cloud session cannot reach the runners' API, so the label is added at the Mac. On the
MacBook Pro, in a checkout of main at or after this merge:

1. `bash scripts/macrunner-setup.sh owner-mac-b --dry` first: it should say it would add the
   label and refresh the hook, and change nothing else.
2. `bash scripts/macrunner-setup.sh owner-mac-b`. The hook now admits main's `sweep.yml`; the
   last line is what the nightly probe would say now.
3. `cp scripts/maclock.mjs scripts/macturns.mjs scripts/macdeploy.mjs scripts/filmturn.mjs ~/cg-scratch/bin/` on both
   Macs, so `maclock run --priority reading` exists for the readings (an old copy still honours
   the order of tickets a new copy wrote).
4. On the Air, `bash scripts/macrunner-setup.sh` refreshes its hook. Nothing is sent to it now;
   this only keeps the two Macs' hooks the same.

Then read the first night that is not held (2026-12-24 or 12-25; 12-27 to 12-30 are held): the
sweep's job `Does the MacBook Pro take tonight's Mac shards` should print a notice naming five
shards, each `WebGPU (macOS)` job should name the MacBook Pro's runner, and a reading queued
with `--priority reading` while a shard waits should run before the shard's next turn. Write
what the five shards did (how many green, how long, what held the lock) in the log.
