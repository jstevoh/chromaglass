# Red checks for the shared files written down, the command that checks one, and the examples
Ships: none

`npm run filecheck` fails today on four things that are not there yet, so they can be built without a Mac:
the five schemas, the page, the command and the examples, all in `kit/`. No app code changes, and nothing
here publishes the kit.

A maker with no app to look in is told nothing when a setting is misspelt or a number is past its end: the
app drops the one and moves the other. So the check has no list of its own of what a file may hold. It
spoils a good file of each kind in every place there is (4,082 files, 400 settings with two ends), asks the
app what it kept, and holds the command, the schemas and the page to that answer: nothing missed, and
nothing complained of that the app keeps. The command runs from a copy of `kit/` in an empty folder, so it
cannot lean on the app's source or on a package.

Turned green once by a throwaway build of all four (75 lines, 19 s), which was then taken back. That build
was then broken 32 ways, one at a time, and every one turns its line red; three builds that are only
different (another schema draft, an editor's own keywords, "±1" for "−1 to 1") stay green.

The first version of the check was not that good. A page that said a cord's depth goes from −100 to 90
passed, because −100 was read as saying 100. A reviewer then found six more ways to pass it with a bad
build: a schema or a command that turned away files the app keeps (only one good value of each setting was
tried, now every word of every list and a value on every step); a command whose plain words differed from
its `--json`; one that stopped at the first fault of a list; one that said only "is not right"; a page with
the ends of two fields swapped, or with a field the app does not have; and two examples that were the same
thing twice. Each has its own line now.

The throwaway build also found what was unfair in the check, all of it changed before this was merged:
taking out `advance` loses `advanceSection`, and either is now a fair place to name; a song used in two
places of a good file was one thing in memory and was spoilt in both; and a song show's `value` has no two
ends of its own to print.

## Found
- **61b-9** (S, new, idea): the app says nothing of its own when it opens a file and leaves something out.
  The command will know; the app could say the same lines. 61b-7 does it for a sequence.

## Notes
- **61b-2**: check written, `npm run filecheck -- --owed=schema,page,checker,examples`; it takes out
  `schema`, `page` and `checker`. The schemas have to be written by the build from the app's own tables, as
  `kit/dials.json` is, or each new setting turns this red by hand. `kit/dials.json` leaves the room's dials
  out, and a look may carry those, so their ends come from the app's tables too. Steps are the command's
  alone: a schema does that sum badly (0.1 is not a whole number of 0.01 to it). The app keeps the first
  eight colours, eight liquids, six ways of pouring and 32 cords of a look and drops the rest without a
  word; no document says so, and the check asks for it on the page.
- **61b-4**: the same check; it takes out `examples`. Built after 61b-2, since the command reads them.
