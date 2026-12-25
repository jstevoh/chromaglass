# 54i-2d-mixed: move remotestamp's patch-case pin so a mixed patch can split
Need: check
Item: 54i-2d-mixed
Run: `npm run remotestamp`
Waits: Claude Code to move the three `case 'patch':` lines in `scripts/remotestamp.mjs` (section 1, after "every hand case in useRemote.ts passes handAt(message)"); then any session can land the split
Added: 2026-12-25

1. **What pins it.** `npm run remotestamp` asks that `useRemote.ts`'s `case 'patch':` read
   `const rides = rideOfPatch(message.settings, …inputDelay);`, then
   `if (rides) { … rideSetting(…, v, at); } else queuePatch(message.settings);`, with one
   `queuePatch(` in the body. That is the old door: a patch with one toggle or pick beside its
   numbers goes whole to the 50 ms batch, numbers included, which is the behaviour 54i-2d-mixed
   is there to change. Any split fails the three lines.
2. **What the split was.** PR #2314's first head (`afcd22022`) built it and had it green
   everywhere but those three lines: `splitRidePatch(patch, delay)` in `src/lib/ride.ts`
   (`{ rides, rest }`: finite numbers ride at a delay above 0 off a fixed clock, the rest, or the
   whole patch at delay 0, stays for the batch), the case reading
   `const { rides, rest } = splitRidePatch(…)`, `if (rides.length > 0) { const at = handAt(message); … }`,
   `if (rest) queuePatch(rest);`, and `scripts/touchtime.mjs` section 5's mixed lines (the split's
   known answers, a mixed patch's number held to stamp + Input Delay through `SettingRide`, and the
   wiring with three controls). #2314 shipped 54i-2d-osc alone; `git show afcd22022` has the rest.
3. **What the moved check should still catch.** A ride's numbers that reach `rideSetting` without
   `handAt(message)`, a split whose rest is queued as `message.settings` (the numbers landing twice,
   once on arrival), a ride line commented out, and a mixed patch at delay 0 that does not go whole
   to the batch (54i-2d-batch is its own item).
