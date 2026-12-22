# 54i-2b: the phone remote's real round trips on the show network
Need: mac
Mac: mbp
Item: 54i-2b
Run: npm run remotestamp
Waits: a reading of the phone remote's ping round trips on the owner's show Wi-Fi
Added: 2026-12-22

`npm run remotestamp` models the Wi-Fi (2 ms + exp(3 ms) each way, one trip in eight 8–35 ms
slower, one in a hundred 40–150 ms slower). With a phone joined to the MBP's show server on the
real network, log the `clock-pong` round trips for a minute (the fastest of 16 is what the clock
keeps; it must stay under 100 ms to be trusted) and the spread of tap arrival times. If the slow
tail is heavier than the model, rerun the harness with it and say which Input Delay still holds
the spread to a frame.

Reading 2026-12-22 at `4506f10` (screen on and display awake all night, checked before each run; plan log `docs/plan/log/2026-12/22-mbp-readings.md`): `npm run remotestamp` 53 of 53 ok on the model. A real phone on the show Wi-Fi is still owed.
