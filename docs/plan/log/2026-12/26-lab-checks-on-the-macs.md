# The lab's checks can draw on the owner's Macs
Ships: none

The lab is about 900 minutes of GitHub's Linux a full sweep, because Linux draws WebGPU in software.
Eight of its checks took 2,466 s there and 81 s on a Mac's Metal. `HOME_PARTS` refused every part that
draws, since the bars were set on the software renderer.

It takes lab parts now (`lab*` is all of them), and no check leaves Linux on trust. The parts pack
themselves, so the rule is per check: a check runs in both places, on trial on the Mac, until it has been
green in both in two sweeps running. Then its name goes in `scripts/labagreed.json` by pull request, the
Mac's answer is the one that counts, and Linux leaves it out on a night a Mac has its part. Eight checks
never move: five open the software renderer by name, two are judged by a time, one measures only on a
pull request. If all the others agree, 33 of the 898 minutes stay on Linux (counted from each check's
`minutes`).

A review of the change found four ways a check could have been recorded as agreed on nothing: a red on
the Mac alone was passed over, a software check was not marked, one that passes unasked in a sweep would
have counted, and a red run again until green read as green. Each is closed and has its line.

The sweep has over a hundred jobs with both, and `culprit` and `standingreds` read only the first
hundred: they read every page now, and look for a lab check on the Mac's job after Linux's.

The switch is still off for the lab: a cloud session cannot set it (needs file 50h-23).

## Found
- **50h-23** (M, open): the lab's checks draw on a Mac. The code is in; it is done when the switch has
  been on for two sweeps and `labagreed.json` holds the checks that agree
  (`docs/plan/needs/50h-23-lab-parts-on-a-mac.md`).
- **50h-23a** (S, open): a check in the lab whose bar is a time but is not marked `"home": "speed"` would
  be judged on a faster machine once it agreed. The mark is a person's word; nothing reads a harness for
  it.

## Notes
- **50h-20**: worth more now: with every lab part on one Mac it is up to 53 jobs left queued, not one.
- **50h-4c**: now only for the browser parts.
