# A red check for the drops drawn from a picture
Ships: none

With Drops up the plate reads its oil drops from a picture 512 texels across (38r-2c). `npm run dropslist`
lays one drop with no dye in its oil, which is the same picture in both modes by arithmetic, and reads
96 rays out from its middle. Main: a round drop's dark ring is found on 12 to 21 rays of 96 in Drops, at
0.82 to 0.85 of its radius, and as a ring on all 96 at 0.712, where the aperture puts it. In the closeup the
ring starts 0.106 of the radius nearer the middle on one side than another (0.002 as a ring). A big flat
drop is no better: its thin band is found on 28 rays of 96.

Three fixes were tried in a copy and taken back. Reading the lone drops from the list, oval and all, and
leaving pressed and carrying drops to the picture, passes all seven lines. Reading Drops as the rings are
read makes every ring right and loses the wall between pressed drops, the edge of a carried drop and the
merge's oval: three lines fail. Taking the lens's step down to a screen pixel on the same picture finds the
band but leaves it in the wrong place (0.738 to 0.748) and as ragged in the closeup: two fail.

## Notes
- **38r-2c**: reproduced, check written, `npm run dropslist -- --owed=band,round,cake`. The first try at a
  fix changed the shader alone and nothing moved: the plate is not handed the list for drops.
  The partial fix above passes, so a pressed drop's own ring is not measured; whoever builds it
  should draw those from the list too.
