# 46-0c-c: samelook asks each lab for its own tree's program

Ships: 46-0c-c

samelook's first control asked that the two trees' lab bundles differ exactly when the files bundled into them differ. That is not true of two honest trees: esbuild drops comments and any code nothing reaches. 25h-5 added a saved copy's origin to `src/lib/plateAreas.ts`, which the lab's entry never reaches, and the control read FAIL with nothing wrong.

Reproduced with 25h-5's own commit against its parent: both bundles `f37f42192f886a34`, 273 inputs each, one changed. The item's suggestion (count only inputs with `bytesInOutput`) was already in the code and cannot help: the rest of that file is reached, 8211 bytes of it before and 8211 after. A comment added to the file fails the old control the same way.

The guard now bundles each tree itself (0.3 s) and requires each lab's bundle and file hashes to be the ones its own tree builds (`scripts/samelook-programs.mjs`). Its own builds are held too: the text esbuild read, from the source map, must be that tree's file on disk. An edit that is dropped passes and is named; a lab that ran the other tree's program fails by name.

It is stricter than before, not looser. A base lab that had wholly bundled this tree, files and all, gave equal bundles and equal hashes, and the old rule passed it; the new one fails it. No bar moved.

`npm run samelookprograms` (new, node, 3 s, on every pull request) holds the control to known answers: four honest pairs pass, eight faults and a tree that links into another fail.

The full run (15 minutes on a cloud session), this tree against itself with one unreached export added to `src/lib/plateAreas.ts`, now passes: the control reads both bundles `e7008ef9baf3804c`, 306 inputs, 1 changed, "nothing changed there reaches the program". The other controls read as they did: a second drawing and a rounding pass (0.00 % of pixels past 2), and a coarser grid, half the pixels, slower flow and the magnet off each fail on every look they are laid on.

## Found

- **46-0c-d** (S, open): when both trees build one lab program, samelook's look lines compare that program with itself and are green whatever changed. It now says so on its last lines, but a speed-up in code the lab never calls (the app's frame loop, `src/app`, `src/components`) still has no guard in samelook: it needs a before and after of its own, measured in the app.

## Notes

- **46-0c-c**: `src/lib/plateAreas.ts` was never at fault and is unchanged. The check that the guard's own build read its tree's files looks only at files that put text in the bundle; the few that put none there (7 today, such as `src/lib/beadFlow.ts`) are compared by hash alone, as before.
