# Red checks for the add-on panel, the three starters, and trying one without the app
Ships: none

`npm run addonpanel` and `npm run addontry` fail today on eight things that are not there yet, so they can
be built without a Mac. No app code changes. docs/addons.md has the file, the command and the starters
written down, each marked as not built.

**The panel (61c-2)** is asked of the real page and the real show server: the file and 26 ways to break it,
a lock in eight, the panel on the desk and on the app's phone layout, a dial learned from a made knob, a
show that opens with every add-on off, and a set list that turns on the ones an item was given. A dial that
is moved has to reach the running script: "restart it with the new number" is caught, because a script
that starts again forgets what it was doing.

**Trying one (61c-4)** is held to the app's own reader, sandbox and guard in Node, message for message, on
the pretend ChromaGlass's song. **The starters (61c-3)** are held to what they do to the show and not to
how they are written: a note held against a note plucked, drums that ring in the note's own range, hits at
no steady time, a loud song against silence.

Turned green once by a throwaway build of all of it, which was then taken back: 84 rows for the panel in
about 80 s, 42 for the other two in 5 s. That build was then broken one rule at a time: 37 ways for the
panel and 43 for the command and the starters, and each turns its own line red. Six that are only different
(a slider that runs 0 to 1, a phone card that folds, the dish tilted by its dials and not by hand, another
swirl dial, slower messages, a coloured drop) stay green.

What the throwaway build found wrong in the checks, all changed before this was merged: a phone with no
"stop all" passed, because the button is in two places and only one had been taken out; a command that
left the `type` off a report passed, since only the numbers in it were added up; one whose dials jumped
instead of gliding passed, because nothing looked while a glide was under way; and a good script was ended
as slow when the machine was busy, because a minute of song in three seconds puts a minute of small delays
into three seconds. The last is why the command counts a call in the processor's time.

A second reader then found eight more ways to pass, each now a line of its own and a break of its own: the
panel was never shut, so a knob, a set item or "stop all" could have worked only while it was open; a set
list could turn off what the performer had turned on; a tilt could rock with the beat; a held note could be
answered with a blip, or by loudness of any kind; a drop could be of nothing; the command could fail without
a word when it was not asked for JSON; and four rules were asked by the check and written nowhere, which are
now in docs/addons.md. Shutting the panel had its own trap: the way to shut one shows only under the
pointer, and a panel left open is open again after a reload.

## Found
- **61c-6** (S, new, idea): an add-on's switch and dials on the phone remote (a phone that controls a
  laptop over the network). The panel is on the desk and on the app's own phone layout; the remote has none,
  and only "stop all" is worth having there first.
- **61c-7** (S, new, idea): after a page reload or a look change the guard takes every dial that moved as
  the performer's hand, and holds add-ons off it for ten seconds. An add-on turned on just then is refused
  and looks broken. Either the panel says "waiting for your hand", or a look change is told from a hand.

## Notes
- **61c-2**: check written, `npm run addonpanel -- --owed=file,desk,phone,midi,opening,set`; the header of
  scripts/addonpanel.mjs lists the names it looks for on the screen. Build `file` first (`readAddonFile` in
  `src/lib/addonFile.ts`): 61c-3 and 61c-4 are measured with it. The sandbox gives a script its dials once,
  at the start, so it needs one more door in `src/addons/` for a dial that moves, and `npm run addons` holds
  that door too. `addonOn` takes four at once and an id of 40 letters with no dots, and a made id may be 80
  with dots: the panel gives the server a shorter one, and the luck still starts from the made one. A new
  field on a set item goes in `scripts/strangergood.mjs` as well.
- **61c-4**: check written, `npm run addontry -- --only=try`; it takes out `try`. After 61c-2's `file`.
  `kit/try.mjs` runs from the kit alone, so what it uses of the app is bundled into it; the guard reads
  `assistant-room-keys.json` beside itself, which has to come along.
- **61c-3**: the same check, `-- --only=starters`; it takes out `starters`. After 61c-2's `file`, and
  easier after 61c-4. `note` in the feed is a loudness and not a pitch, and drums spill into it, so a held
  note is one that has stayed up for longer than a drum rings.
