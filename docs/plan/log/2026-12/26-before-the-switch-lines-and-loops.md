# Before the repository is private: the Mac's line, weighed, and the downloads' last steps

Ships: 19ak-96d, 19ak-96e

**The downloads road is proven.** `DOWNLOADS_TOKEN` is in `mac-signing`, and the first release after
it (1.3.3896) went down the road by itself: `desktop.yml`'s `downloads` job ended green two minutes
after the promote, the feed in the downloads repository names 1.3.3896, and the feed's .dmg, the
versioned .zip and the versioned .dmg each answered a reader with no key. The hourly copy job is out
of that repository the same evening, so nothing there reads this one any more.

**Does the Mac's line hold the switch? No, and here is why.** What was reported after 50h-21: a
GitHub job that draws holds the Mac by a mark, which goes ahead of the whole line, and on the Air a
one-second job that was first in line waited 2 h 5 min. Its 125 one-minute waits were read: nearly
all were behind the other project's runner on that Mac, whose jobs neither read this line nor give
it a turn. That project's tests moved to GitHub's machines the same afternoon. Its latest six runs
on main used no Mac of the owner's. What is left are this repository's own five Mac shards, and each
of those already gives the line a turn before it starts (`filmturn.mjs`: 15 minutes, 45 for a show
job or a reading).

What a pull request or a publish needs is not in that line at all: both run on the light runners,
which draw nothing and never take the lock. So a long line can make a drawing check late, or red as
"stayed busy", and cannot hold up a merge or the site.

The line matters more in the other direction, which nobody had written down: 50h-32 below.

## Found
- **19ak-96d** (S, done): the hourly job is out of the downloads repository.
- **19ak-96e** (S, done): `DOWNLOADS_TOKEN` is made and used. It lasts a year, and each release warns
  from 45 days before its end.
- **19ak-96f** (S, open, before the first new film or loop once private): the road carries the apps
  and nothing else. A new TV loop or film is put on a release here, and the site's `/loops/` and
  `/films/` read the downloads repository, so once this one is private a new one would be a 404 for
  everybody. The ones already there are safe. Either `scripts/downloads.mjs` carries those releases
  too, or whatever uploads them writes there directly.
- **50h-31** (S, open): a GitHub job that draws goes ahead of the whole line by its mark, and one of
  another repository gives no turn. Nothing does that today. Before any other repository draws on
  one of these Macs again, its jobs take the lock (`maclock run`) and not a mark; and a week after
  the switch, read `~/cg-scratch/film-holds.log` for short jobs that waited over ten minutes behind
  a mark.
- **50h-32** (S, open, read at the full sweeps before the switch): the parts that draw under
  `maclock` (`lab…`, and `browser…` once private) stand at the back of the line, as a film does, and
  give up after 90 minutes, red as "the owner's Mac stayed busy". The MacBook Pro had one job
  running and twelve waiting on the evening of 2026-12-26. Today GitHub's Linux draws them as well,
  so a part that gave up loses nothing; once private there is no second copy and its checks went
  unmeasured. If the sweeps lose parts this way, main's parts wait longer or go ahead of films that
  nobody is waiting for. Neither is changed on a guess.

## Notes
- **50h-21**: the short jobs' turn is live on both Macs, and the gap it left behind marks is 50h-31.
