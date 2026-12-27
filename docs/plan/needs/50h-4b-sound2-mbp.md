# 50h-4b: run one Measure part (`sound2`) on the MacBook Pro
Need: mac
Mac: mbp
Item: 50h-4b
Run: gh variable set HOME_PARTS --body '{"owner-mac-b":["sound2"]}'
Waits: `sound2` runs only on the Air until the MacBook Pro has taken it once and been read
Added: 2026-12-25

Not started: on 2026-12-25 its runner was reported offline and the Mac could not be reached to find out
why. Not on 12-28, 12-29 or 12-30: the calendar (`scripts/maclanes.json`) holds this Mac on those days,
and within three hours of them the probe leaves the part on GitHub's by itself.

1. Why the runner is offline: `cd ~/actions-runner && ./svc.sh status`, then the end of the newest
   `_diag/Runner_*.log`. If it was stopped on purpose (a hold), leave it stopped and say so.
2. The label and the hook are steps 1 and 2 of `50h-10-nightly-shards-mbp.md`: do them once, for both.
3. `command -v ffmpeg ffprobe`. The part needs both and installs neither; if one is missing, stop and ask
   the owner before installing anything.
4. Run the line above. It names the MacBook Pro alone, because a part named under both Macs goes to the
   Air whenever the Air is free. Then `gh workflow run sweep.yml --ref main` (about
   thirteen job-hours; if a release's cut is near, let its sweep be the one that is read).
5. Read the job `Measure · sound2`: it should name this Mac's runner and end "14 of 14 checks green". The Air took
   6 min 17 s. Read the load while it runs (`uptime`): the part holds the lock but is not reniced, and
   whether that is quiet enough on the Mac that runs the show has not been measured.
6. Put the switch back to `{"owner-mac-a":["sound2"],"owner-mac-b":["sound2"]}` if it was green (the MacBook
   Pro then covers the sweeps the Air is offline or held for), or to `{"owner-mac-a":["sound2"]}` if it was not.
