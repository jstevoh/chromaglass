# 19ak-77: why pull request runs were red, and the three causes that were ours

Ships: 19ak-77

The owner asked why pull request runs fail all the time. Read over the open pull requests and the
day's runs to 2026-12-24, the reds were five kinds, and only the fourth says anything about the
pull request itself:

1. `Main not held red`, the main hold posted as a status on every open PR, red on all of them since
   2026-12-19 because the Mac shards have been red on every full deploy since then.
2. GitHub gave a job no Mac ("The job was not acquired by Runner of type hosted even after multiple
   attempts"): the iPhone app five times and the Mac app five times in the day.
3. A newer push cancelling the older run.
4. The pull request's own faults, nine, and one flake (`npm run desktop`, the OSC port in use).
5. On main, the standing Mac reds of each deploy.

What changed:

- **The mark came off pull requests** (the owner's choice, 2026-12-24). `scripts/mainhold.mjs` posts
  no red status, `hold.yml` no longer runs on `pull_request`, and the `fixes-main` label is gone.
  After each deploy `hold.yml` reads the open PRs and answers each red mark still on a head with a
  green status of the same name (a status cannot be deleted), then prints the hold. `npm run mainhold`
  still says whether main is held. Self-test 40 ok before, 47 ok after: the five lines for the status
  rule went with it, twelve came in. The open-PR query is GraphQL, which a cloud session cannot send,
  so the self-test runs it against a stand-in that answers only the fields the query asks for, over
  two pages; the query no longer asking for the status, a misnamed head field, a page with no cursor,
  a missing brace and a red state in the answer each turn it red (5, 5, 5, 1 and 2 FAIL).
- **The iPhone app is asked for again** when GitHub gives it no Mac, as the Mac app has been since
  19ak-72 (`macretry.yml`, `scripts/macretry.mjs`): `macretry: all 26 ok`, 18 before. Its fixture is
  run 51604899652, which concludes `failure` with its job `cancelled` at no steps.
- **The Electron app is not built on a pull request** (`desktop.yml`'s `build` job): the shows run on
  the native app, Electron is the spare, and its build took a GitHub Mac per push. A release still
  builds, signs and checks it.

Kinds 3 and 4 are as they should be. Kind 5 is the next piece (below).

## Found
- **19ak-77** (S, shipped here): pull requests carried reds that were not theirs: the main hold's mark, the iPhone app with no Mac, the Electron build.
- **19ak-77b** (S, open, Claude): `scripts/standingreds.mjs` calls a red "new" when the shard only ran on the other Mac: deploy 2143's nine "new" reds were per-Mac reds after the shards swapped Macs (`checks.yml` asks only for the label `owner-mac`). Keep the standing list per Mac, by `runner_name`.
- **19ak-77c** (M, open, Claude, needs the MacBook Pro): the Dawn-plate three (enginehelper, helperfilm, enginehop) are red on the MacBook Pro only, since deploy 2108, and always green on the Air. Lead, not confirmed: the helper's frame clock (`scripts/dawnplate-clock.mjs`) hands the engine frame times about 8.3 ms apart there, so `DrawGate.onceAnImage()` (`src/lib/drawGate.ts`) reads a 120 Hz screen and holds offers. Reading owed in `docs/plan/needs/19ak-77c-dawn-plate-mbp.md`.
- **19ak-77d** (S, open, Claude): the other per-Mac reds, each to be dated per Mac before any fix. MacBook Pro only: "Lava Lamp's wax goes round". Air only: Classic's flow pace (filmrate 2.79x against 2.4), the grid move (3.01 against 2.5), the light press (pressfacets 0), thickness timing (8.096 ms), jitter.
- **19ak-77e** (S, open, Claude): once no open pull request carries a red `Main not held red`, take the answering out of `mainhold.mjs --post` and the `statuses: write` permission out of `hold.yml`.

## Notes
- **19ak-72a**: answered. Runs 51544220025, 51534034657 and 51461049491 each reached a third or fourth attempt by `macretry.yml`'s own asking, so a re-run made with the job's token does start the workflow again, and the cap of three is what ends it. The iPhone app loses its Mac the same way and is covered here.
- **19am-2**: stands (the hold is news, not a gate). The hold is still read and printed (`npm run mainhold`, `hold.yml`'s log after each deploy) but is no longer a status on pull requests.
