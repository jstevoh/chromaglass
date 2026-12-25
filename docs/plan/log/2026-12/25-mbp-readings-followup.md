# 50c-2g, 14ag-11, 38h-12, 58-1: the MacBook Pro follow-up readings of 12-25

Ships: none

The second run of the night, 3:04 to 4:28 AM PT at main `0ea4fc01d`. Screen on and unlocked
(screenshot looked at). Whole-GPU load read 0% before it, so unlike the first run of the night
these numbers were read on an idle GPU. Four of six pieces were read; no need file is answered,
so each stays with a dated line.

## Notes

- **50c-2g** `framecost -- --query engine=worker` exit 0. classic 256² at 60 steps/s, passes 6.22 ms
  (solver 4.95), 0 missed quiet and recording. chemical-clock 768² at 60, passes 8.62 ms (solver
  6.37), 1 missed quiet (1.8/min), 42 while recording (91.7/min). `film -- --worker`: 19 takes,
  all ok, each a full 120 s with the plate moving (six looks on 3 seeds and one of a seventh), so
  the 0.3 s takes of 12-23 are gone. The full film of every look takes hours (about 4 minutes a
  take) and was stopped at 77 minutes; it needs its own slot.
- **14ag-11** `leandisplay -- --share 2/2` FAIL, 67 ok and 4 FAIL, each 1 of 102400 bytes on the plate
  (milk-marble, red-cabbage, soapy-mess, slit-gate). `videolamp` 17/17. `openingtime -- --runs 1`
  exit 0: first step 0.67 s, longest frame wait 0.10 s.
- **38h-12** `filmlook` FAIL 8/9, "the camera's tint is the film's: thickened, it moves" read -4.4
  both ways. `nolight` 16/16.
- **58-1** `closeupland` FAIL, "the show never opened" after its 60 s wait. Not read.
- **54r-1n-g** Not reached and queued again: `moving`, `jitter` and `gridmove --app` with `--worker`, a probe of
  closeupland's page, and the 20-minute stream-off soak arm (54r-1n-g).
- **50c-2g** The need's `npm run film -- --worker` films every look on 3 seeds, hours under the Mac
  lock: name a few looks or a time limit when it is next run.
