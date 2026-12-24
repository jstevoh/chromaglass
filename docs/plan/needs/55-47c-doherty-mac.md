# 55-47c: read every press's time to show its result on the Mac, with the plate running
Need: mac
Mac: mbp
Item: 55-47c
Run: npm run doherty
Waits: the press-to-drawn times with Metal running the plate at 60 fps, against the cloud's software plate
Added: 2026-12-23

In the cloud every desk and phone press showed its result within 59 ms of the press (desk 47 of
47, phone 53 of 53), but the plate there runs at a fraction of a step a second, so the main
thread is idle between frames. On the show rig the solver holds the GPU and the frame budget;
run `npm run doherty` there and record the slowest press per section. A press over 400 ms is a
bug in the control it names, not in the check.
