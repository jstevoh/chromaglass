# src/lib's README split into files beside it

Ships: 54r-6g, 13-native-1h-13h

`src/lib/README.md` was 102,493 bytes on main, over the 102,400 a file may be, on lines of
up to 24,933 characters that most open pull requests edit, so they conflicted on it and
went red on size. It is now four files, one entry a line:

| old lines | what | new file | bytes |
|---|---|---|---|
| 1–40 | intro, Start here, Contracts | `README.md` (plus a pointer to the three below) | |
| 42–46 | Fluid physics (both copies) and the `songScore` bullet | `README.fluid.md` | 35,290 |
| 48 | Rendering, projector, recording | `README.render.md` | 25,090 |
| 50 | Sound | `README.md` | |
| 52 | Show | `README.show.md` | 13,324 |
| 54–64 | Desk, accounts, bridges, infrastructure, Checks | `README.md` | |

`README.md` is now 29,454 bytes and the longest line in any of the four is 4,777 bytes (a
Contracts bullet, left as it was). No word was lost (compared against main word by word);
the 99 added are the three headings and the pointer. `scripts/readmedrift.mjs` reads
`README.<topic>.md` with `README.md` as one README, with a self-test that another `.md` in
the folder is not read.

A branch that edited the old file ports its change to the entry's line in the new file.

## Found

## Notes

- **54r-6**: lines 42 and 44 of the old file were two near-copies of the Fluid physics list.
  Both are kept, side by side in `README.fluid.md`; the pull request that folds them (#2232)
  applies its fold there.
