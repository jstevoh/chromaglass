# 42a-8: does the ferrofluid push check wait for a finer step, or read the water's own drift?
Need: owner
Item: 42a-8
Waits: the thin-gap lane (42a-8b, hsPrep) and the ferrokick bar, which moves only on the owner's answer
Added: 2026-12-23

`npm run ferrokick` asks that a pool of ferrofluid pushed out by one kick of the glass comes back
to within 0.0005 of the plate's width. On the curved dish it comes back 0.00109 short (cloud lab,
main b182ac1). Measured in the cloud (docs/plan/log/2026-12/23-ferrokick-step.md): with the step
cut into four it is 0.00052, and run back to no step at all about 0.0004. So most of the red is the
step's own error, and what is left may be real: in a 2 mm gap the water takes about as long to
settle its flow as a kick lasts, so a press and its release need not undo each other exactly.

The question for the owner, plainly: keep the bar at 0.0005 and the check red until the thin-gap
solve is made finer in time (42a-8b), which is the default and what happens if nothing is said; or
say the check should allow what the real liquid would do (about 0.0004) plus a stated margin for
the step, once 42a-8b has measured how much the step really leaves.

2026-12-23, the Air (Metal) at `7047bbc84`, under maclock: ferrokick 1 of 2, the same red as the cloud lab. The pool comes back 0.00108 short (bar 0.0005), 0.00129 with momentum. So the Mac does not change the question above.
