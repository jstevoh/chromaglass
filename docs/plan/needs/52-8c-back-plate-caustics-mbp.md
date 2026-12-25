# 52-8c: the back plate's clear oil's caustics on the MacBook Pro
Need: mac
Mac: mbp
Item: 52-8c
Run: npm run caustics
Waits: lines 12 and 13 read on the real GPU, and a before/after film for the owner
Added: 2026-12-25

The back plate's clear oil now throws its own caustics wherever the dark-field ring is not
what lights it (52-8c). The cloud read them on SwiftShader only. Take `npm run caustics` on
the real GPU (line 12's and line 13's percentages; under the ring line 13 must still read
0.00% outside the front's caustic), and a before/after film on one page for the owner: a
two-plate look under the bulb with a clear drop on the back plate at Projector Focus 0.8,
and Foam Light as it opens, which must be the same picture before and after. Before is the
commit under this PR's merge.
