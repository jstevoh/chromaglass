# Red checks for a hand on a dial inside a gadget's glide
Ships: none

A gadget, an add-on or the assistant glides a dial, the performer puts that dial's slider somewhere the
glide has yet to pass, and the glide carries on over it. Eight sliders out of eight on the desk, a knob on a
controller and a slider on the phone layout, all measured on today's app. The show server hears of a hand
from the settings the page reports, and takes any value between a glide's two ends for the glide's own. It
cannot tell them apart from the value, so the page has to say so: a new message, `hand-moved`, written down in
docs/link.md under "Inside the laptop" and marked as not built.

Two checks ask for it, and no app code changes. `hand` in `npm run devicelink` (scripts/handrows.mjs, 13
lines, 25 s) holds the server to its half from a stand-in page. `npm run handglide` (26 lines, 55 s) is the
built app with a paired gadget. Today 10 of the first and 18 of the second fail, because nothing says the hand was there.

Turned green once by a throwaway build of 27 lines, which was taken back. That build was then broken 13 ways
in the server and 14 in the page, and each is caught by a line that names it. Five got past an earlier draft,
and are why these lines are there: a hand that takes hold of a dial exactly where it is was
stopped but not kept for ten seconds, which no report from the page could show since the value never changed; a
page that held to ten a second by dropping the last place of a drag passed by luck; one that kept only the newest
of several dials moved together passed, since no two ever moved within a tenth of a second; a step that
goes by Input Delay's own door instead of the batch was never sent; and a page that waited for the finger to
stop said only a drag's first and last places, so a drag must be heard at least three times a second.

`stop()` in scripts/addonshow.mjs and scripts/devicelink.mjs waited for ever on a server that had already gone
(its port taken by another run). It now ends at once, so the run says what went wrong.

## Notes
- **61a-10**: check written. `npm run devicelink -- --only=hand --no-mutants` takes out `hand`, and
  `npm run handglide` takes out `desk` and `phone`; do the server first. In the server: `hand-moved` is answered
  before the last lines of the message handler in `server/remote-server.js`, from a display alone, and goes to
  nobody; the guard in `server/assistant.js` marks each named setting and drops its glide, and asks neither
  `echoOf` nor `quietUntil`. In the page: patches from the link come in by `updateSettings` and `rideSetting`,
  the doors a hand uses, so those two are the place to tell them apart; a hand also takes its settings out of
  the 50 ms batch in `src/app/useRemote.ts` (without that, eight sliders in eight were left in the wrong place), and
  lets go of a step that arrives within about 0.3 s of it, which was on the wire: seen once in 40 hands on a
  machine kept busy on purpose, so the check hands the page such a step itself.
  The new type goes in `RemoteMessage` in `src/lib/remoteProtocol.ts`, and the switch in `useRemote.ts`
  has to know it (not `hands`, which is the plate worker's own message in `src/engine/messages.ts`). Then add four rules to scripts/devicemutants.mjs with `part: 'hand'`: only a display may say
  it, nobody else is sent it, it holds during a look change, and it marks as well as stops.
- **44d-4**: the same bug from the assistant's side; the same build closes it, and `hand` has its line.
- **61c-7**: once the page says `hand-moved`, the guard no longer has to guess a hand from a report after a reload
  or a look change. Whoever takes 61c-7 can start there.
