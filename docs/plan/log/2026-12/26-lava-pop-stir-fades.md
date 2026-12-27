# 38h-16al: Lava Pop's stir fades without a jump

Ships: none

PR 2449 turned the mids' stir on Lava Pop from 0.38 to its full depth, and
`npm run desk` went red on main: a one-second change to or from Lava Pop moved
that cord 0.050 of a depth in one tick, over the 0.03 the check allows, on 126
pairs of looks. The check had passed on an earlier build of that PR and was not
run again after the cord changed, and a pull request leaves it to main.

The cord is now 0.6, the deepest that can fade in from nothing within the bar
(1.5/30 of the travel a tick): 0.030, and 65 of 65 lines pass. No bar moved.

## Notes
- **38h-16al**: Lava Pop's own motion was read at 1 (0.66 %/s after a minute),
  not at 0.6. The crowd held at 0.38 without the snare's palm and at 1 with it,
  so it is expected to hold between them; `npm run crowdapp` on the Mac says.
