# Agents working here

`CLAUDE.md` holds this repo's rules for every agent, whatever tool runs it. Read it
first. It says how work is done, what to read in the plan (`PLAN.md`, the index, and one section under `docs/plan/`)
and how PRs ship. Per-area rules live in `.agents/rules/` (generated from `.claude/rules/`
by `npm run rules`): read the one for the files you touch.

If you are not Claude Code, read `docs/handoff.md` next. It covers how to claim work
alongside Claude Code sessions, the handoff block every PR body carries, and what to do
in place of the agents and skills in `.claude/`, which only Claude Code can run.

## Leave a record on GitHub

Claude Code sessions only see what is on GitHub. Whenever you do anything for the project,
including work that is not a PR (setting a repo secret or setting, editing another PR's
body or files, a Firebase or Cloudflare console step the owner did with you), record it
there the same day: a comment on the related PR or issue, or a line in `PLAN.md`'s status
table when there is no PR. Name secrets, never their values. Details in
`docs/handoff.md` ("Leaving a record").

## Quote what the command printed

In your PR body, every line under `Measured:` gives the command and the line it printed,
both in backticks: `` `npm run grating` → `ok 24/24 …` ``. A verdict ("passed", "clean",
"CI green") is not a measurement, and CI turns a PR from an `antigravity/…` branch red
for one (`npm run checkguard`; the form is in `docs/handoff.md`, "Measured quotes what
the command printed"). Then re-run the failed jobs; no push is needed.

## Never deploy by hand, never commit keys

Never deploy by hand: deploys come only from `main` through CI.

Never commit keys or secrets: they go in repo or Worker secrets, by name only. If one is
already committed, say so on the PR and stop.

## Small PRs, and say which commit

Details in `docs/handoff.md` ("Who takes what", "Small and short-lived", "Ready, review,
merge"):

- Mark the plan through your PR's own log entry, `docs/plan/log/<yyyy-mm>/<dd>-<slug>.md`
  (`Ships:`, the story, `## Found`, `## Notes`; `.agents/rules/plan.md`), never by editing
  `PLAN.md` or a section file: that is what made PRs conflict. A check you need moved or
  written, or a Mac reading you cannot take, is a file in `docs/plan/needs/` (`Need: check` or
  `Need: mac`), not a note in the PR body only: the plan runs read that folder first.
- One plan item per PR, under about 400 changed lines, opened, green and reviewed within
  a day. Merge `main` in once, as the last push before review, not on every new commit
  to `main`.
- The PR body's handoff block starts `Plan item: <id>`, and its `Review owed:` line starts
  `before-merge` or `none`. Since 2026-11-15 only sign-in, keys, payments, licences, the
  Workers and security changes owe a review (`before-merge`, with the `review-owed` label
  when you open the PR); everything else is `none` and merges as soon as it is green.
- Build what has a number to hit: UI with its phone version, presets, settings, GPU and
  shader tuning, and physics only from a Claude brief whose check is red on `main`. Never
  write, loosen or move a check yourself, and leave sign-in, keys, payments, Workers, the
  deploy and CI to Claude Code.
- After a second `CHANGES` on the same PR, label it `handoff` and stop: Claude Code
  finishes it on your branch.
- Your summary comment at the end of each run starts `Pushed #<n> <item> head <sha>`.
- Never post a `READY` line or add `ready-for-review` yourself: when `Checks` goes green
  on the head, `status.yml` adds the label and comments `READY #<n> <item> head <sha>`.
  A review answers `PASS #<n> head <sha>` or `CHANGES #<n> head <sha>` and a numbered
  list.
- A PR that owes a review before merge is merged by the Claude reviewer on its `PASS`,
  pinned to the head it passed; do not merge it yourself. One that owes none you merge
  with `gh pr merge <n> --squash --match-head-commit <the green head>`, after reading its
  labels in the same step: `review-owed` on it is a hold (`HOLD #<n> head <sha>` in a
  comment), and you do not merge it. A comment alone holds nothing; to hold a PR, add
  that label and that line.
- A client's logo, picture or name never goes in the repository or a PR: it is loaded on
  the show Mac (`docs/handoff.md`, "Who takes what").
