# 46j-4i: how long the ear's merge field warms up
Need: owner
Item: 46j-4i
Run: npm run eargc
Waits: nothing is held; line 46j-4c is green as it stands (20 runs of 20 after 46j-4g)
Added: 2027-01-02

Line 46j-4c of `npm run eargc` warms its merge field for 40 fields (1,600 merges) before it
measures. After 46j-4g the merge settles at its floor after 33 to 35 fields, so the check has
about six fields of room. The check's input changes only on the owner's answer, and there are
two answers:

- Stay at 40. The check goes on asking for the floor within 1,600 merges. A later change that
  moves the merge's compile by a sixth brings the red-and-green back, and someone traces it again.
- Warm 80. 2.4x the room, so a flicker of this kind is unlikely. The check then also passes code
  that takes up to 3,200 merges to settle, which is what main did before 46j-4g (162.2 B a merge
  in 8 runs of 8 at 80 fields, against 5 red runs in 20 at 40).

The bar (1.10x of the floor) is the same either way. The numbers are in
`docs/plan/log/2027-01/02-46j-4g-merge-pair.md`.
