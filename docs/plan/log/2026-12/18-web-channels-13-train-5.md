# 13-train-5: two web channels on chromaglass.art, Stable at the root and Latest at /latest

Ships: 13-train-5

**13-train-5.** The owner asked for the web release to go on a schedule too, with a newer build
offered beside a stable one, the way model makers offer a preview beside the release, and chose
Latest at chromaglass.art/latest over a second address. Until now every merge to `main` published
straight to chromaglass.art. Now one Firebase release carries both channels:
`scripts/channelbuild.sh` builds Stable's commit with Vite's base `/` into `dist/` and Latest's with
base `/latest/` into `dist/latest/`, each from its own tree and its own `npm ci`, and writes
`version.json` at both (`{"sha","channel"}`). `deploy.yml`'s `Build and deploy` keeps Stable as the
commit chromaglass.art/version.json names and puts the merge on Latest; it refuses to guess when that
read fails (only a site with no version.json yet, today's, starts Stable at the merge). The new
`Promote to Stable` job (a hand run with `promote=<sha>`, made by the Mac release train at 7 PM after
its review) puts a commit of `main` at the root and main's head at /latest/. Both jobs share the
`firebase-hosting-live` group, so a merge never undoes a promote, and both read the two
`version.json` back until they name the commits. A rollback is a promote of an older sha.

The app learned to live under a base: `src/lib/basePath.ts` (`BASE`, `at()`, `appPath()`) carries
Vite's base to the routes (`/show`, `/play`, `/tv`, `/?remote=1`), the public files the app fetches
(landing films, look stills, music, intro art, the TV logo) and the service worker, whose scope is
its channel and whose caches carry the channel's name; the root worker leaves /latest/ alone.
`firebase.json` sends `/latest` to `/latest/` and every path under it to Latest's index.html. What
both channels share stays at the root on purpose: the TV films and loops, the phone relay, the
legal pages and sign-in. Because both are one origin, sign-in, the Workers and Auth's domains need
nothing new. The Guide (web and phone, one component) says which channel it is on and links to the
other (`src/lib/releaseChannel.ts`, `ReleaseChannelLink`); off chromaglass.art it shows nothing, so
local builds and the Mac app are unchanged. `npm run latestpath` builds /latest/ beside the root
build, serves both with firebase.json's own redirects and rewrites, and walks /latest/ in a browser:
10 of 10 lines pass. Faults planted one at a time each turn a line red: a root-base build served
at /latest/ scores 3 of 10 (85 requests stray to /assets/ and the root worker takes the page),
firebase.json without the /latest/** rewrite 7 of 10, Play or the landing films written without
at() 9 of 10, a root worker that deletes every cache 9 of 10 (it took Latest's), and a TV route read from the raw pathname 9 of 10 (/latest/tv drew the desk).
Its first run found a real stray, the show server's /license-info.json, which stays at the root
because only the Mac app answers it.

## Found
- **13-train-5** (S) Two web channels on chromaglass.art: every merge publishes to /latest/,
  the root (Stable) moves only by a `promote=<sha>` run of `deploy.yml`, made by the release train
  after its review; rollback is a promote of an older sha.
- **13-train-6** (M) A Latest channel for the Mac apps too: the Electron updater's feed and the
  native app's Sparkle appcast each offer only one build today. A setting that opts a Mac into the
  newest build would mirror the web, once the native update round trip (13-train-3) is proven.
- **13-train-7** (S) Both channels share one origin's storage (saved looks, settings, sign-in).
  Good for trying Latest with your own looks, but a setting Latest writes in a newer shape reaches
  Stable too. Settings already load through defaults for unknown keys; a check that Stable loads
  what Latest saved would make that a rule.
- **13-train-8** (S) Each release uploads the public media twice (/ and /latest/, about 80 MB of
  music, press and landing). Hosting stores files by hash, so the second copy should cost no
  upload time; if deploys slow, serve /latest/'s copies of those folders from the root instead.

## Notes
- **13-train-5**: both deploy jobs share one concurrency group, and GitHub cancels a waiting run
  when a newer one queues, so a promote that waits behind a deploy is cancelled if another merge
  lands meanwhile. The release train's promote step reads the run's result and runs it again
  when it was cancelled. Only the merge that adds `scripts/channelbuild.sh` may make itself Stable
  when the root has no `version.json`; any later deploy stops there and a promote sets Stable.
- **13-train-5**: a promote refuses a commit from before this change (its tree lacks
  `scripts/channelbuild.sh`): that build's service worker would delete every cache but its own and
  answer for /latest/. A phone that already has the old root worker gets the new one on its next
  visit and is right from then on.
