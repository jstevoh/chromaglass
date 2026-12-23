# 19ak-73: the Air's readings of the two fixed lines, and the two new reds
Need: mac
Mac: air
Item: 19ak-73b, 19ak-73f
Run: npm run grainedge
Run: npm run albumplate
Waits: grainedge check 4 (the back plate) green on Metal (19ak-73b), and albumplate 37x-3 once the album hook is declared (19ak-73f)
Added: 2026-12-23

The grain and soap fixes are proven in the cloud lab only; the first deploy after this lands
reads them on its Mac shards (open shard for grainedge, plate shard for physics). If either is
still red there, read it on the Air under maclock. Grooves and the album's plate are this week's
two new reds: read each on the Air at main, then at the merge before #1990, before blaming one.

2026-12-23, the Air at main `7047bbc84` and at the merge before #1990 (`12315cb66`), each under maclock. At main: physics 20 of 20 and grooves 8 of 8, so the soap fix (19ak-73b) holds on Metal and grooves is no longer red. grainedge 3 of 4: check 4 (the back plate) still fails, least texture stack-lava-star back 0.179 (doubled 0.399), least log texture 0.11, flecks most on moire-press back 0.82%. albumplate 5 of 6: line 37x-3 fails with "no window.chromaglassAlbum hook (src/lib/checkHooks.ts)". Before #1990: grooves did not exist yet ("Missing script"), and albumplate read 4 of 6 with the same 37x-3 red plus its control (pattern correlation 0.355, luma 0.151 to 0.098). So #1990 is not to blame for either: the album's red is a hook the page never declares, at both commits. What waits now is grainedge's back plate on Metal and the missing album hook; 19ak-73c and 19ak-73d (which merge) are answered.
