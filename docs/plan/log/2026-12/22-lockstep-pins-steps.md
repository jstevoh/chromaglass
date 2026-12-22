# Lockstep pins the step rate (the Dawn plate's hands check, red on main 12-22)

Ships: 13-native-6b-15 (fix)

On the morning of 12-22 two Mac GPU checks went red after one deploy: "Hands and ear reach
the Dawn plate, timed" (`npm run enginehop`: the finger line, "two bare runs differ by
1.035" against a floor of 0.1) and "A film reaches the Dawn plate as surfaces"
(`npm run helperfilm`: 5 of 30 frames dropped). `npm run culprit` named the sparse stencil
merge. It was not that merge. On Mesa's lavapipe, enginehop's two bare runs differed in
about one run in four on main (0, 0, 0 and 755 texels) and the same with that merge's lamp
file reverted (0, 0, 757 and 0); before the merge it had simply been lucky.

The cause: `?lockstep=1` made each frame's elapsed time the step's, `1 / stepRate`, but the
step rate was still the governor's, which the wall clock moves. Two bare runs after the same
18 frames and 17 steps held 0.0236 and 0.0246 of plate time, at 55.7 and 55.2 steps a
second. `npm run enginehelper` had dodged it with `steps=60` in its own address (6b-16/18).
Now lockstep pins sixty itself unless `?steps=` says otherwise (src/sim/stepping.ts
`PINNED_STEP_RATE`), so every lockstep harness gets two runs that agree. No show sends the
flag. No check's bar or input changed.

helperfilm passed 30 of 30 here, before and after; its red was that deploy's load on the Mac
(every macOS shard of it was red). The post-deploy run after this merge reads both again.

## Notes

- 13-native-6b-15: enginehop's bare-vs-bare floor now 0 on lavapipe in repeated runs (numbers
  in the commit).
