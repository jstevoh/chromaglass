# A release reaches the public downloads by itself
Ships: 19ak-96b

Installed Macs and the site read `jstevoh/chromaglass-releases` since 19ak-96. The files got there by
an hourly job in that repository, reading this one signed out: on the day this repository is private
it gets a 404, and no Mac would hear of a new version again. The road now runs the other way.
`desktop.yml` has a last job, `downloads`, after a release or a promote (never after a held release),
and `scripts/downloads.mjs` sends what is live here to there. Its key, `DOWNLOADS_TOKEN`, can write to
that one repository and to nothing else, and sits in `mac-signing`, which only main may use
(`desktop/README.md`).

It copies a state and not a version, so a failed run is run again, and pointing the feed back at an
older version takes the same road. The feed moves last, once a reader with no key can fetch the .zip
it names. A replaced file goes up under another name and then takes the old one's:
`gh release upload --clobber` deletes first, so an upload that broke off would leave every installed
copy with no feed.

Measured: `npm run downloads -- --selftest`, a stand-in for the two repositories on loopback, 8 s.
Five ways to break on the way from one version to the next each end red with the feed there whole and
on the version before, and the next run mends each. Thirteen rules taken out of a copy, one at a time,
each turn their own line red. `npm run cisecrets` holds the new key as it holds the signing set.

Why not a key to this repository kept in the public one: a leak there would hand out the source.

## Found
- **19ak-96d** (S, open): once a release has gone down this road for real, take the hourly job out of
  the downloads repository. When this repository is private it can only fail, every hour.
- **19ak-96e** (S, open, waits on the owner): `DOWNLOADS_TOKEN` is not made yet. Until it is, the job
  warns and the hourly job still does the work.

## Notes
- **19ak-96**: the job runs while this repository is public, so the road is proven before the switch.
