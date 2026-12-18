# 13-train-1: Mac releases can wait in drafts until a check passes

Ships: 13-train-1

**13-train-1.** The owner asked for a Mac release twice a week (Tuesday and Friday evenings, Pacific
time), each one checked on a real Mac before any installed copy can take it, with a review page in
front of the owner a few hours before it goes out. The gap was in `desktop.yml`: a release run
published straight to both update feeds (the Electron app reads GitHub's latest release, the native
app reads the `native-feed` appcast), so the check would have come after the apps could already fetch
the build, and an update an app has fetched cannot be called back. Two new dispatch inputs close it.
`hold_feed` (with `release` and/or `native_release`) publishes both releases as drafts, the native one
now carrying its own `appcast.xml`, and leaves both feeds alone. `promote=<version>` is a job of its
own (ubuntu, no signing secrets, main only) that makes a held release live: the Electron release
undrafted and marked latest, the native release undrafted and its appcast and dmg copied onto
`native-feed` after checking the appcast names that version. Promoting a version that is already
live points the feeds back at it, which is the rollback: it stops more Macs taking a bad build
(those already updated need a fix-forward release). A plain release run without `hold_feed` behaves
as before, so a hand release or a hotfix is unchanged. `node scripts/cisecrets.mjs`: all passed (the
workflow's trigger rule, keys kept in the `mac-signing` environment, pinned actions); the YAML parses
to jobs build, release, native, native-release, promote.

The train itself (which commit, when to skip, the smoke run, the review page) is driven from the
project's scheduled run, not from this repository, since it needs the owner's Macs.

## Found
- **13-train-1** *(S)* Mac releases can wait in drafts (`hold_feed`) until a smoke run passes,
  then go live with `promote=<version>`; promoting a live version again is the rollback.
- **13-train-2** *(S)* A script for the smoke run on a held release: download the drafts, run the
  packed Electron app (`npm run soak -- --packaged`), and an update round trip from the draft's
  `latest-mac.yml` through `CHROMAGLASS_UPDATE_FEED` on a local server, printing ok/FAIL per line.
- **13-train-3** *(S)* The native app's half of that round trip waits on 13-native-4e (an update
  round trip proven on a real Mac): there is no tested way yet to point an installed native app at a
  draft appcast (`SUFeedURL` is read from Info.plist; a `defaults` override is untried).
- **13-train-4** *(S)* Releases from before this change carry no `appcast.xml`, so `promote` cannot
  roll the native feed back to one of them; the first held release is the earliest native rollback
  point.
