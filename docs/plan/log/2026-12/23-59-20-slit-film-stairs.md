# 59-20: the slit-scan film without a tread for every frame

Ships: none

The first takes of Slit Tunnel in the Mac app (2026-12-23, 2,560 × 1,440) showed the near walls
as stair-steps, worst at the frame's edges. Every row of film that ran between two frames was
printed off the newer one, three or four rows at sixty frames a second, so moving liquid
jumped once a frame, and the near wall is where one row is several pixels.

- Each frame now also prints the next 40 rows ahead off its own picture, and the next frame lays
  its picture over them by how far along each row came. No second picture is kept.
- The near wall reads at least four rows at a pixel, about a frame's worth.

`npm run cutgels` has a line for it: a light that swells smoothly, read down the near wall, is
0.74 thousandths of the swell off a smooth line at a pixel, where it was 5.29; a light that steps
every fourth frame reads 2.67.

## Found
- **59-20f** (M, open): Poster, 1969 has the solver's own checkerboard in it. Filmed bare in the
  Mac app, round patches of the plate flip light and dark on every cell (512 grid, 7.5 px a cell at
  2,560 wide), 46 to 72 levels of 255 over 20 to 37% of the picture at 1, 5, 12 and 18 s, and Gel
  Tiles, laid over it, shows 8 to 14. Cut Gels and Black Card read 1. The plate is a thin gap,
  where the grid filter does not run because `npm run gridnull` and section 7 of `npm run grating`
  found nothing for it to do (`fluid/constants.ts`, GRID_DAMP); neither asks a look with pours
  driven by the drums.
- **59-20g** (M, open): a thin bright streak on the near wall still beads, once a frame. Filmed again
  with this fix the wall is 0.07 to 0.09 uneven from row to row where it was 0.42 to 1.15, and what is
  left is sideways: a streak that moved further than its own width between two pictures is two
  streaks laid over each other. Reading one whole frame of film at a pixel (six rows at the speed a
  loud part drives it to) was tried and changed nothing to see. What would close it is following the
  liquid along the slit: matching the last line to this one, a place at a time, and carrying each
  row's sample by how far along it came.
