# Seven of the other tool's pull requests carried onto main as one

Ships: none

Seven pull requests from the other tool could not go green where they stood: five were red only for two faults main
had at the time (the lab's 35-minute shard and the Mac guard's port line, both since fixed on main), two no longer
merged cleanly, and one was red only for the form of its own text. A pull request's checks run again on the merge it
was first given, so none could pick up main's fix without a push, and those branches are the other tool's. This entry's
pull request merges the seven branches onto main together, each item's own log entry beside this one:
`24-47f-4-pulsedstirrer`, `24-16a-stacks-d-luckyfades`, `25-34a-9i-6-narrowing`, `24-12-tv-loops-5d-lavalive`,
`24-12-tv-loops-5c-jellyflat`, `25-59-40-bassdrop2` and `25-34a-9e-5-acidheaps`. What each ships is on its own
`Ships:` line, not here.

Three merges needed a hand: `src/sim/fluidSimulation.ts` keeps both imports (the bounded cover slide and the room's
sway), `src/gpu/fluid/README.md` keeps main's `fields.ts` line beside the new `inputs.ts` line, and
`src/presetsBeat.ts` keeps main's new Saffron Lace palm (59-38c) above Fractal Dream's line, which takes the fixed
kick stir as 34a-9i-6 wrote it.

One check moved, as its builder left owed: `scripts/phonePatches.mjs` pinned Bass Drop at 16 cords and the look now
plays 18, its second plate having two of its own (59-40). The pin is 18. With it `npm run phone` reads `ok` on the
line, "18 rows, the show plays 18 cords; 13 with Size, 11 with Volume", and Classic's line is unchanged at 8.

## Found
- **19ak-81** (S, open): seven harnesses these items brought are in `package.json` and in no manifest, so nothing runs them after today: `bassdrop2`, `pulsedstir`, `luckyfades`, `acidheaps` (node or the lab) and `jellyflat`, `lavalive`, `narrowing` (the app on a GPU). Register each in `scripts/checks.json` and `docs/checks-map.md` with its shard, the last three on the Mac only, each after one `check-skeptic` pass. Read here on the merged tree: `bassdrop2` 7/7, `pulsedstir` 4/4, `luckyfades` 27/27.
- **19ak-82** (S, open): the phone check's Sound sheet line (`scripts/phonePatches.mjs`) counts rows and cords but not that each row is a different cord, so a sheet with one row missing and another shown twice would read ok. Found by the skeptic pass on the count's move to 18; today's sheet cannot draw that (`PhonePatches.tsx` maps the cords once each). Ask also that the rows' indices are all different.

## Notes
- **34a-9i-6**: on main without its after-run. The bounded cover slide and the gated kick stir change what Acid Trip and Cyberpunk Neon do, and the reading that says whether the narrowing is cured needs a GPU: `docs/plan/needs/34a-9i-6-narrowing-mac.md`.
- **12-tv-loops-5c**: the harness is on main with no fix; its baseline waits on a Mac (`docs/plan/needs/12-tv-loops-5c-jellyflat-mac.md`).
- **12-tv-loops-5d**: the same for `lavalive` (`docs/plan/needs/12-tv-loops-5d-lavalive-mac.md`); low in the queue while Lava Lamp is set aside for the shows.
- **19ak-75**: `npm run phone` is still red on main's own line (the portrait plate keeps 66% of the screen against 67%); the cord lines run before it and read ok.
