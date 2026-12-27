# Somebody else's script runs beside a show and cannot stop it
Ships: 61c-1

A script a stranger wrote can now be run inside a show, walled off, and nothing in the app turns one on
yet: there is no file to share one in and no panel (61c-2), and the attack on it comes first (61c-5).
It runs in QuickJS, a small JavaScript engine compiled to WebAssembly, in a worker of its own. It hears the
feed and the beat, and `send` is the only thing it can do. What it sends goes to the show server's guard as one
more gadget's, with a gadget's dials, paces and refusals, and the performer's hand first.

`npm run addons`: 24 scripts that would do harm, each ended for its own reason: a loop, a memory grab, a flood,
a loop inside a promise, a pattern that never matches, JSON nested a hundred thousand deep. Longest
tick 76 ms on a busy machine (cut at 20), most memory 30.6 MB of 32. In Chromium the page alone draws 60.0 pictures a second, and 60.0 with each of a
loop, a memory grab, a flood and a hang kept going for three seconds, the longest wait 17 ms; a page
that really is held up reads 41 there. Each of the 42 rules, taken out of a copy, fails its own line.

With no add-on on, the page asks for none of their files (0 of 90) and sends no message of theirs
(0 of 71).

Four things the first version let by, found by its own check and fixed: a script that throws when its error
is read, an engine that broke inside JSON and was called again, one QuickJS built-in that never came
back (the page ends the worker after a second), and a loop inside a promise, which was cut off every tick
and never counted, because the cut became a rejection nobody heard.

No screen changes, so there is no phone version: turning one on, on the desk and the phone, is 61c-2.

## Notes
- **61c-2**: the doors are `addonOn`, `addonOff`, `addonsOff` and `subscribeAddons` in `src/app/addonsNow.ts`; why one ended is a
  sentence there already (`words`). A dial moved while one is on has no way in yet: `dials` is what it starts with.
- **61c-4**: `createSandbox` (`src/addons/sandbox.ts`) runs in Node as it does in the app, with the show's own clock and seed.
- **61c-5**: add rows to `scripts/addonscripts.mjs`; the four walls and which stops what are in `src/addons/README.md`.
- **61a-3**: `feedOf` (`server/deviceFeed.js`) makes the contract's feed from the page's report. Send the same to gadgets.
- **61c-3**: `docs/addons.md` is what a script may use, and its example is run by the check.

## Found
- **61c-6** An add-on in the website's own page (idea, after launch): it needs the show server for its guard and for the rule its
  worker is served with, so on chromaglass.art one does not start. Hosting could send the header; the
  guard would have to move.
