# 19ak-96: the downloads come from a place that stays public
Ships: 19ak-96

The Mac apps, their update feeds and the TV's films and loops were all served from this
repository's releases. An installed app, a TV and a visitor ask for those signed out, so the day
this repository is private each one gets a 404: the site's Mac download, `/films/` and `/loops/`
stop, and an installed app can no longer see its feed, so it can never be told of a new one.

They now live in `jstevoh/chromaglass-releases`, which holds finished downloads and no source. Its own
job (`copy.yml`) copies each release over and checks every file's SHA-256. This change points at it:
the site's download link, the two redirects in `firebase.json`, the native app's feed
(`FEED_URL`, `scripts/macpack.mjs`), the earlier app's updater, and the scripts that upload or read
films and loops.

Measured on the copies, signed out: the new feed names 1.3.3739 and its own copy of the .zip, which
is the length the feed gives and passes the signature check against the app's public key (with one
byte changed it fails). `npm run updates` holds the new address and now also refuses a link to the old
one; `npm run presskit` holds both redirects.

## Found
- **19ak-96** (S, done): this change.
- **19ak-96b** (M, open): the release jobs in `desktop.yml` still publish here and the downloads
  repository copies from here. Once this repository is private that copy cannot read it, so
  publishing has to go straight there, with a token that can write to that one repository.
- **19ak-96c** (S, open): links to `docs/guide.md` and `docs/osc.md` in the app, the Mac app and
  `pro.html` will not open for anyone else once the repository is private.

## Notes
- **19ak-96**: native versions up to 1.3.3896, and every version of the earlier app, read the old address. A copy that has not
  updated past them before the repository is private has to be downloaded once by hand.
