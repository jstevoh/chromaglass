# 54r-1n-i: Lava Lamp's look changes no longer grow the native app's WebKit Malloc
Need: mac
Mac: mbp
Item: 54r-1n-i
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
