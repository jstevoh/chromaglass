# 53-5b-4: the per-refresh cost (FRAME_RESERVE_MS) at 120 Hz on the MacBook Pro
Need: mac
Mac: mbp
Item: 53-5b-4
Run: npm run framecost -- --seconds 20 --settle 60 --no-record
Run: npm run framecost -- --seconds 20 --settle 60 --no-record --display native
Waits: nothing held; 53-5b-4's fit of FRAME_RESERVE_MS (2 ms) and whether LEAVE_OVER (11 to 13.2 ms) wants to sit nearer 1
Added: 2026-12-17

The Air's reading was taken on 2026-12-11; this is the 120 Hz Mac's. The number to write down is
`framecost`'s GPU lag minus the timed work per frame, for each look it prints. The display must be
on its 120 Hz mode (the Mac's built-in, not a mirrored 60 Hz screen) for the reading to be the
one the plan asks for. The first run is the old 1440×900 page (`framecost`'s default), the second
the screen's own scale (`--display native`).
