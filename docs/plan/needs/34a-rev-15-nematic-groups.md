# 34a-rev-15: the nematic plate's bind groups made once
Need: check

Item: 34a-rev-15
Run: none yet
Waits: Antigravity's build of 34a-rev-15
Added: 2027-01-02

`src/gpu/nematicPlate.ts` builds a new bind group and new texture views on every solver step
(the review of the week of 2026-12-27, read, not measured); the living matter and optics
passes use `groupOf`. The check owed: step the nematic plate a hundred times in the lab and
count `createBindGroup` calls after the first step (none), with the picture after those steps
unchanged from main's. The review also asked whether the slit film needs 2048 by 2048 and two
reads a sample; that is a picture question and wants a reading on the real look first.
