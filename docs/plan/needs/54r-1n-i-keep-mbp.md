# 54r-1n-i: Lava Lamp's look changes no longer grow the native app's WebKit Malloc
Need: mac
Mac: mbp
Item: 54r-1n-i, 54r-1n-l
Run: npm run nativesoak -- --no-stream --minutes 12 --look-minutes 1 (looks classic and lava-lamp, the LAVA arm of 2026-12-24)
Waits: WebKit Malloc of WebContent grows under 1 MB a look over the 12 minutes (footprint every minute)
Added: 2026-12-24

The before number, at cd89ebb70 on the MacBook Pro (~/cg-scratch/leak-looks/lava/): WebKit Malloc
195 to 633 MB over 12 one-minute looks alternating Classic and Lava Lamp, about 36 MB a look,
never handed back. Ferro Paint at the same build grew about 2.8 MB a look, Soap Film about 3 MB,
and no look changes stayed flat. With the liquid ring off (`&ring=0`) Lava Lamp makes none of
the keep's GPU objects; this PR's keep reuses them instead. No heap or vmmap probes during the
arm: they pause WebContent for seconds. If it passes, the 3 h show soak (54r-1n, stream and
recorder off) is the next reading.

First reading, 2026-12-24 11:15-11:29 AM PT at 35438bdf3 (54r-1n-i alone, ~/cg-scratch/leak-looks/keep/):
FAIL, 170 to 489 MB, about 24.5 MB a look (a third less than 36), with the projector plugged in
(plate 74 fps, not 115). 54r-1n-l (the keep's plain memory reused) followed. The next reading is
the same arm at the PR's new head, with the projector either unplugged or plugged in on both
sides of any comparison.

Second reading, 2026-12-24 12:20-12:56 PM PT at ba8e22293 (~/cg-scratch/leak-looks/keep2/ and
keep2-ringoff/): both FAIL, 151 to 382 MB (17.8 MB a look) with the ring, 182 to 452 MB (20.8 MB a
look) with `&ring=0`. Then ten minutes of Lava Lamp alone stayed flat (134 to 137 MB), so the rest is
per switch into or out of the look. Parked 2026-12-25: the look is on hold (54r-1n-n,
src/lib/lavaHold.ts), so this arm waits until it comes back, and then runs first on the reworked look
(#2056, #2085) at current main, since every reading above ran the look before its rework.
