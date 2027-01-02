# 50h-25: record the 132 lab checks that agree on Linux and a Mac

Ships: 50h-25

`HOME_PARTS` was already set to `{"owner-mac-a":["sound2"],"owner-mac-b":["lab*"]}` while the repository is still `PUBLIC`, and five sweeps drew lab checks on a Mac beside GitHub's Linux (`52072723967`, `52134402951`, `52162872631`, `52389466495`, `52589650492`). Ran `npm run labhomes -- --agree --write`, recording the 132 checks that were green in both places in at least two consecutive sweeps into `scripts/labagreed.json` and answering `docs/plan/needs/50h-25-lab-parts-on-a-mac.md`.

Of 177 lab checks across 57 lab parts (`971.4` estimated Linux minutes):

- 8 stay on Linux permanently via `home` in `scripts/checks.json` (`33.1` min: 5 `software`, 2 `speed`, 1 `pull request`).
- 132 are now in `scripts/labagreed.json` (`601.9` min); 21 lab parts move whole off Linux on nights `owner-mac-b` is online.
- 37 movable checks are not yet agreed (`336.4` min across the remaining 36 lab parts; 10 Mac lab jobs remain wholly on trial): 20 `differs` and 17 `red in both`.
- Estimated Linux lab minutes left on nights `owner-mac-b` is online: `369.5` min (down from `971.4` min).

Three checks that are green on Linux and red on the Mac in the latest full sweep (`52589650492`) stay on Linux:

- `The coarse levels in one pass solve what the levels one by one did (H2c-1)`
- `The light a bubble bends lands where a ray trace puts it`
- `Off the thin gap a bubble leaves nothing standing under it`

## Found
- **50h-25b** (S, open): read the actual hosted Linux lab minutes of the first full sweep after `scripts/labagreed.json` lands (expected: ~`369.5` estimated minutes left on Linux — `8` marked `home` plus `37` unagreed — down from `971.4`), and investigate the `20` unagreed `differs` checks (especially the three green on Linux and red on the Mac in sweep `52589650492`, plus `Dark field and Rheinberg light`, red on Linux and not run on the Mac in `52389466495`) and `17` `red in both` checks.

## Notes
- **50h-25**: seven checks now in `scripts/labagreed.json` had an earlier `differs` (3: `The back foam's lens law`, `Lava Lamp's wax holds together and is heavy while cold`, `The chemical garden grows fingered walls and keeps its metal: the slow pour, the tear and the pump`) or `red in both` (4: `A bubble's outline is round at the screen's resolution`, `The ouzo clouds on its measured curve, and Louche's cloud leads`, `The carries read each face once a step, and a step asks no more carrying`, `Two drops join at the same pace at 120, 60 and 30 steps a second`) sweep followed by two to four consecutive green-in-both sweeps. Once the repository is private, run `npm run labhomes -- --agree` only on sweeps with `HOME_OFF` set (#2467), because `Measure · labN` will otherwise run on a Mac too. Sweep `52706737027` left `lab*` on Linux because `owner-mac-b` was offline at probe time; `52144428234` and `52812802680` were skipped runs (5 jobs each).
- **50h-25a**: still open; confirm no check among the 132 in `scripts/labagreed.json` judges a wall-clock time without `"home": "speed"`.
