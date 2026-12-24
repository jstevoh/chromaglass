# 19ak-79: the relay's room keys regenerated, and what a cloud session cannot run

Ships: none

`npm run assistant` was red on main: the relay's list of room keys
(`server/assistant-room-keys.json`) held 91 keys and the page's `RIG_KEYS` and `SETUP_KEYS` 92.
#2063 (2026-12-23) added `logoRevealKeep` to the page's list and left the relay's behind. The
relay refuses a room key outside Full mode by looking it up in that list, so by reading
`server/assistant.js` a linked assistant in Play could have moved Logo keep, which only Full
should.

The fix is `node scripts/assistant.mjs --write`: one line, `logoRevealKeep`. Without the mutants
the check read 240 pass and 1 fail before (91 against 92) and 241 pass after. The whole check,
mutants included, read 391 pass and none fail in a cloud session, in under nine minutes.

## Found
- **19ak-79** (S, open): `npm run lampzero` does not finish in a cloud session, so a cloud
  `npm run quick` that reaches it shows it red. Read in another cloud session on untouched main at
  7c9703c: the lab page dies after six to seven minutes with "page.evaluate: Execution context was
  destroyed, most likely because of a navigation" (`scripts/lampzero.mjs:64`). Not re-run here.
- **19ak-80** (S, idea): the room-keys comparison needs no browser, but it lives in a check that a
  PR's CI does not run, so the PR that adds a room key stays green. A node harness with that one
  line would turn it red on the PR.
