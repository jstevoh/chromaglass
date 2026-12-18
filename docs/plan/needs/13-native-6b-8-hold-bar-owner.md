# 13-native-6b-8: the held show's bar on Metal, the owner's call
Need: owner
Item: 13-native-6b-8
Run: npm run enginehelper
Waits: the owner's answer on the "show held from the desk" line's running-clock bar (scripts/enginehelper.mjs, `tf > 4 * tb`)
Added: 2026-12-18

On the owner's MacBook Pro on Metal (12-18, 256², 12 runs) every line of `npm run enginehelper`
read ok but this one, and the hold itself worked: 40 frames after the desk held the show its
clock read 0.0059 s after 6 solver steps, below the bare run's 0.0118 s and 12 steps. The red
is the line's other term, that a bare run of forty frames shows how far a running clock gets:
it wants that clock at four times the six-frame one. 6b-5 set the four on software Vulkan,
where slow frames ramp the pace's dt (46 steps reached 0.0797 s against 12 steps' 0.0157 s,
5.1×). On Metal the frames are fast, the pace sits at its floor and the clock goes with the
steps: 40 steps reached 0.0394 s against 0.0118 s, 3.3×.

The case for changing it: read the running clock from the run's own steps, not a fixed
multiple, `nf >= 2 * nb && tf >= 0.8 * (tb / nb) * nf` (at least 0.8 of the six-frame run's
time a step over the forty-frame run's steps, over at least twice its steps). Metal's numbers
pass it (bar 0.0315 s over 24 steps), software Vulkan's too (0.0362 s over 24 against 0.0777 s);
a skeptic pass found a broken hold still fails (clock running on even at a fifth of the pace,
solver stepping on, a frozen or half-pace bare clock, missing readings). Its guaranteed margin
over the six-frame reading is 2.67× at 40 against 12 steps, against the old 4×. The choices:
that bar, the four kept (the line stays red on Metal), or another measure of the running clock.
