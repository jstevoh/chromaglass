# 19ak-64 d: the species-share bar after PPM, the owner's call
Need: owner
Item: 19ak-64d-1
Run: npm run thick
Waits: the owner's answer on the speciesShare bar (scripts/macbars.mjs) or the fused carry's future
Added: 2026-12-17

Since #1411 gave every carry PPM, the fused colour+species carry costs about the colour's carry
plus the species' own (Air at 768²: 7.48 + 7.64 against 15.15 ms), so "costs under three quarters
of carrying it alone" cannot pass on any Mac. Nothing in the pair kernel regressed: the per-field
work grew and the fusion only ever shared the per-face part. The choices: move the bar to what the
fusion saves now, retire the fused kernel and carry the species on its own, or ask for a pair
kernel that shares the field loads too, measured on the Air (a workgroup tile is bit-faithful but
could only be judged on Metal). The plan log 2026-12/17-thick-species-cost.md has the numbers.
