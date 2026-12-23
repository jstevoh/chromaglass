# 38w-19e: what Antigravity's Stefan drain on the old plate reads, check by check

Ships: none

Antigravity's #1802 takes the Thin Gap guard off Stefan's squeeze-film closing in `squeezeUpdate`
(`src/gpu/wgsl/fluid/gap.ts`), so the old plate's press thins as h³ like the real film, with the
palm's load set by the cover gap so a dome's deeper middle does not weaken it. The physics is the
right one. It reads 13/20 on `npm run heldpress` on its branch, and its log named the hold length
in heldpress and `lift.mjs`'s 30-frame press as the reason. Both were measured here, in the cloud
lab, on #1802 merged over main (7e994032); main read clean on heldpress and 31/33 on lift.

heldpress: the reds are the hold. At three times the hold every press lands, quieter than main's,
and only a direction-only "radial" line stays red on a flow too small to have a direction worth
reading. Both are the check's method, so they wait on the owner in
`docs/plan/needs/38w-19e-heldpress-lift-checks.md`, with every number.

lift: not the hold. 29/33 on the branch at 30 frames and 29/33 at 90, the same lines red and the
held press's "round there" line 0.029 at both (main 0.000): a press held on springy glass reaches
a steady gap that is not round, which main's floor clamp hid. That is the build's, so #1802 stays
open until it is found.

## Found
- **38w-19f** (S, open): with Stefan's law on the old plate (#1802), a press held on springy glass
  (lift's gapSpring 0.02) settles to a gap that is not round: "and is round there" 0.029 at 0.6 R
  against a 0.01 bar (main 0.000), five fingers at the spokes 0.19, "a tap, one frame" at the
  spokes 0.40 against more than 0.4 (main 0.51), and the fast glass and spring-alone lines. The
  same at 30 and 90 frames, so it is a steady shape, not a drain still running. Look at the press
  amount's angular variation, which the floor clamp used to flatten. `npm run lift` on #1802 over
  main.

## Notes
- **38w-19e**: #1802 does not land yet. heldpress waits on the owner (hold length, the radial
  line's form; `docs/plan/needs/38w-19e-heldpress-lift-checks.md`); lift waits on 38w-19f. Main
  already reads two lift lines red without #1802 ("the rim breaks into fingers at the spokes"
  0.008/0.63, "which the gap's spring alone does not do" 0.0061 against 0.0052).
