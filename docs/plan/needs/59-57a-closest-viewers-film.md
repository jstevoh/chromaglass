# 59-57a: Closest Viewers at Close, from the nearest seat
Need: owner
Item: 59-57a
Run: at the 12-30 rehearsal, with Lava Pop or Bass Drop on the wall and loud music, sit in the seat nearest the wall and switch Closest Viewers between Far, Middle and Close (Settings → Play → Master)
Waits: from the nearest seat at the 12-30 rehearsal: is Close right, too little or too much
Added: 2026-12-24

The film half is done (2026-12-25, in the Mac app; numbers in
`docs/plan/log/2026-12/26-closest-viewers-verdict.md`): Close changes the picture about a sixth as
much as Far in Lava Pop and a bit over a third as much in Bass Drop, and nothing is tuned from the
film. Whether that is what a person half a picture-width from the wall finds comfortable is a
judgement only the seat can make. If Close is wrong, the number to move is the share per step in
`viewerShare` (`src/lib/viewers.ts`), which every softened push reads.
