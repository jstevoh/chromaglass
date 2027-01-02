# Red check for remembering a maker between exports
Ships: none

A maker who saves ten looks to files types their name and terms ten times, and nothing they save can say
which version it is: `id` and `version` are kept when a file already has them, but only a text editor can write
them. docs/link.md, "What the app remembers of a maker", now says what the app is to do, marked as not built: name and terms fill
themselves in, the first save gives a thing an id, a Version box counts up by itself when the thing has changed,
and the block is put on the thing on the device as well. Someone else's thing keeps its own words, and is never taken for you.

`npm run makermemory` (scripts/makermemory.mjs) asks for it: 45 lines in about 22 s, a look, a sequence, a set,
a liquid and a song show saved with the desk's own buttons and the phone's, their files read, the things changed,
the page loaded again and all of them saved again. No app code changes. Before the app does it the check waits as
owed; without `--owed` 33 of the 45 fail: 11 of 20 for the name,
18 of 20 for the id and the version, 4 of 5 on the phone.

Turned green once by a throwaway build (nine files, 68 lines), which was taken back. That build was then broken
26 ways, and each is caught by a line that names it: a name kept only until a reload, one kept on Cancel, one taken from someone else's
look, one that goes along in a backup, an id that is dropped because the name is Japanese or 119 letters long, 1.9 followed by
2, a set that counts up because a look in it was signed, and a Version box too small for a finger among them.

A second reader then found 11 more wrong builds that the first 39 lines let through, and lines were added until each of those failed as well:
a stranger's look taken for yours because it has no id, an id counted up on one device so that two makers' first "Silk" are both `silk`,
a name put right later and forgotten, two songs in one file signed with your name, a later date taken for a change, a stranger's
thing made yours by typing a version on it, and the block put back on a look but not on the other four kinds among them.

## Found
- **61b-11** A set list saved under a second name keeps the first one's id. "Save set" copies the whole set,
  `made` with it, so once 61b-10 gives a set an id, two saved sets can carry the same one, and their versions count
  separately. Small; best decided with 61e-9, since it is the same question as a copy of a look: is it the same thing or a new one?

## Notes
- **61b-10**: check written; the builder takes `remember`, `version` and `phone` out of `--owed`. All five exports
  pass through `askMadeExport`, so one function that takes the thing, how to write its file and how to put it back on the
  device serves all of them, desk and phone. Compare a print of the file with every `made` and `createdAt` left
  out; do not store it in the block, where `readMade` would drop it, but beside the name in `chromaglass-maker`, by id, which is also
  what says a thing is yours. `npm run showkit` wants that key in `LEFT_OUT` with its reason. "Save all" with one liquid
  on the shelf is one thing, not several. A set's print has to be taken from its file, not from the set, since its looks are in the file.
  The contract stands under "Inside the laptop" in docs/link.md, not beside "Who made it": everything above that heading is
  copied into `kit/paste.md`, which must not hold a plan item or anything the app does not do yet (`npm run kit` said so).
