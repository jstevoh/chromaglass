# The site's storage filled up and no deploy could publish

Ships: none

From 10:10 AM Pacific on 2026-12-25 every `Build and deploy` ended red at its publishing step:
Firebase Hosting answered 429, "You have exceeded the Hosting storage quota for your Firebase
project, so you cannot deploy to your site". The live site stayed up, on the last commit that got
through. Hosting keeps the files of every release until a limit is set in its console or they are
deleted, and every merge here is a release.

Nothing needs the old copies: a rollback is a promote, which builds the older commit again. So
`scripts/hostingspace.mjs`, run by hand as `deploy.yml`'s `Free hosting space` job, lists them and, only
when told to, deletes all but the newest ten. It keeps whatever any channel is serving, whatever
its age (Stable and Latest are one copy), reads that again as it goes, and stops before the first
delete when it cannot read it. Deleting is for good, so nothing starts it by itself and the owner
approves each one.

`npm run hostingspace -- --selftest`: 12 known answers against a stand-in for the API; five faults
planted in the rules (serving ignored, `--delete` ignored, no second read, uploads counted, no
floor) each turn it red. It has not read the real site yet.

## Found

- **13-train-10** Old copies pile up again after a clean-up, as every merge adds one. A lasting answer is a release limit in Firebase's console (Hosting, Release History, Release storage settings) or a clean-up in each deploy; both delete without asking, so the owner picks.
