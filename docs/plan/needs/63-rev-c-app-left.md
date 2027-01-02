# 63-rev-c: the app's smaller faults from the review that have no check yet
Need: check

Item: 63-rev-c
Run: none yet
Waits: Antigravity's builds of these. Two sit in files the cast screens' fade fix is changing (`src/lib/ride.ts`, `src/components/TvDisplay.tsx`): their checks start from main after it merges
Added: 2027-01-02

From the review of the week of 2026-12-27. Each was read in the code, not run. None is in a
brief until its check is written and shown red on main.

- **The TV ear's calibration** (`src/components/phone/PhoneTvEar.tsx:262-291`): its clock
  starts before the microphone is allowed, so the time spent on the permission sheet counts as
  listening, and the result is saved over the old profile without a look at whether it heard
  anything. Check: hold the permission for three seconds in the phone harness; the old profile
  must survive a run that heard nothing.
- **The lamp stage's gain on its fallback path** (`src/components/LampStage.tsx:137-143`) is
  applied twice.
- **The TV page's message listener** (`src/components/TvDisplay.tsx:338-347`) acts on a message
  from any origin. What it should accept is a security choice, so the rule is written by this
  lane before anyone builds it.
- **The speed items**: the lamp stage re-renders and builds a whole settings object for every
  meter message; the zones report is sent twenty times a second; the settings are copied whole
  on every overlay change in `src/lib/ride.ts:402-445` (30 to 62 times a second in a fade); the
  TV reads its picture back with `getImageData` every half second. Each wants a count as its
  check.
