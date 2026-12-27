# Every deploy clears old copies of the site, so the storage does not fill again

Ships: 13-train-10

The hand clean-up of 11:11 AM Pacific on 2026-12-25 (`Free hosting space`, #2304) read 62 stored
copies, kept 10 and deleted 52, and deploys went green again after twenty refused ones (9054cf8 at
10:02 AM was the last out; 5372033 at 11:12 AM the next). Nothing stopped it filling again: every
merge is a release, 14 more went out in the next 100 minutes, and 62 was the full mark.

The owner chose the clean-up in each deploy (2026-12-25). `Build and deploy` now runs
`node scripts/hostingspace.mjs --keep 20 --delete` before it publishes: the same script and rules
as the hand run (the copy being served always stays, only finished versions are touched, it stops
before the first delete when it cannot read what is live). Twenty copies are about a third of what
filled the store. When the clean-up fails the step warns and the deploy goes on, because the
publish is the step that knows whether there is room.

`npm run hostingspace -- --selftest`: 12 of 12, unchanged (no rule moved). `npm run cisecrets`
and `npm run actionlint` pass. The first deploy of this merge prints the real counts (stored, kept,
deleted) in its log; a pull request cannot hold the key.
