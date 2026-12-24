# 54i-13e: the tap's age on the MacBook Pro after the queue drains
Need: mac
Mac: mbp
Item: 54i-13e-mbp
Run: node ~/cg-scratch/bin/maclock.mjs run --label "54i-13e" -- <the 54i-13a tap age run>
Waits: a reading of the native app's tapAge on the MBP with 54i-13e's tapLead in the build
Added: 2026-12-24

The 54i-13a method (log 23-54i-13a-mbp-tap-age, raw notes in ~/cg-scratch/tapage-54i-13a/ on the
MBP): a debug build at 48 kHz, system sound playing, the Dawn helper's `tapAge` printed from
`scripts/dawnplate-host.mjs` (54i-13f carries it out properly). Before: median 202.1 ms, min 201.3,
p95 about 203.6 (n 1267). After, the simulation says about 56 to 61 ms. Also print
`systemTap`'s stats `lead` once a minute: `clockStep` (the audio clock's real step on the Mac),
`dropped`, `underruns` and `excess`. Several underruns a minute means the bridge stalls more than
the simulation's spread (see 54i-13e-stalls).
