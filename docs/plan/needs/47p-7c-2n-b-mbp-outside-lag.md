# 47p-7c-2n-b: the MacBook Pro's outside lag with the projector
Need: mac
Item: 47p-7c-2n-b
Mac: mbp
Run: the Electron app from this commit under maclock, Auto, Lava Lamp then the Clock, 60 s each with the wall window on the projector and 60 s without; read `lagMs`, `lagOutside` and the rung from the debug status once a second
Waits: the MacBook Pro and the projector: read `lagMs` and the governor's `lagOutside` (debug status) on Auto for 60 s on Lava Lamp and the Clock, once with the wall window on the projector and once without; and confirm Auto climbs back to 768² or more within a minute with the window open
Added: 2026-12-21

The fix was built from a model of a constant outside lag (25 ms, the case that reproduces the
owner's "scaled to 256² to hold 30 fps"). The real figure and whether it is constant are not
measured yet.

Reading 2026-12-22 at `4506f10` (screen on and display awake all night, checked before each run; plan log `docs/plan/log/2026-12/22-mbp-readings.md`): not taken: it needs the projector window up with the owner there.
