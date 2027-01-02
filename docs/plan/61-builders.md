# 61. A platform outside builders can build into: gadgets, shared looks, add-ons (asked 2026-12-26)

The owner asked whether people who build with an AI's help, firmware people among them,
could build things into ChromaGlass, then said to do all three ways in, to build on the
assistant's control of the settings (§44), and to give Antigravity as much of it as possible.

**The one idea.** There is already a way for an outside program to play the show without
being able to spoil it: the `assistant` role on the show server and its guard
(`server/assistant.js`: a look change every 4 s, four settings a second, ten gestures a
second, a setting the performer moved is theirs for 10 s, room settings refused, undo ten
deep). Gadgets and add-ons go through that same guard. There is never a second way in,
because a second way in is a second set of limits to get wrong.

**What exists, so nobody builds it again.** The guarded link (44a to 44l-1), OSC in and out
and Art-Net out (`server/osc.js`), pairing by four digits and an Allow (the TV role),
Bonjour (`_chromaglass._tcp`), and import and export of looks, sequences, set lists,
liquids and song shows. `src/app/useShowFeed.ts` sends the colours, sound and bands to the
server 20 times a second whether OSC is on or not, so a feed for gadgets costs the plate
nothing new.

**What is missing.** A role for a gadget on the network (the assistant's is loopback only),
the liquid's motion as numbers (`feedMessages` carries colour, sound, bands and tempo, no
flow), a stand-in show to build against, a wall for a stranger's code, and one page to
paste into an AI.

**Rules for the whole section.**
- Everything is off until the performer turns it on, and one switch stops all of it.
- A gadget listens or plays. It never gets the assistant's Full mode, the room's settings,
  the blackout, the projector or the stream.
- An add-on reads the feed and asks for dial moves and hand gestures. It never draws and
  never touches a shader or a field: the physics stays the core, and no add-on can move or
  flash the whole picture from sound.
- Nothing here changes the show server in the two days before a show.
- The kit is MIT, in its own public repository, but its source stays in this one (`kit/`
  beside `mcp/`) and a script packs it, as 44l-2 already planned: a change to the link and
  to its kit is one PR, and it goes on working when this repository is private.
- The engine, the guard, pairing and the licence check stay here. The kit is named on
  GitHub and omnibrains.org, never on chromaglass.art.
- Lanes: Claude has what lets a stranger in (auth, the guard, the wall) and writes the
  checks; Antigravity has the rest, each against a line already red on main. An Antigravity
  PR that touches the guard, pairing or the wall carries `review-owed`.

The check names below are made by 61a-1 and 61b-1 and 61c-1; none exists yet.

## 61a. Gadgets on the network

- **61a-8. Three examples.** *(M, Antigravity, after 61a-7.)* An ESP32 LED strip, an ESP32
  box of knobs, a one-file web page light. Pass: the page against 61a-7, the two boards'
  code compiled, and their message code run on the host against 61a-7. A fourth, WLED fed by
  the Art-Net we already send, needs no code: WLED's own pages say it takes Art-Net, 170
  lights a universe; not tried here.
  - 2026-12-26, #2467: take `examples` out of the `kit` list.
  - 2026-12-26, #2501: its pull request takes `examples` out of `--owed` in the `browser4` entry, not the `logic` one.
  - 2026-12-27, #2561: Neither ESP32 sketch in its pull request calls `setExtraHeaders`, so neither would have joined from a real board. Its own thread has fixed both.
- **61a-9c** *(S, Antigravity.)* Moiré Gap is called "Moiré Gap (mm)" on the desk and its unit in `kit/dials.json` is `level`, which the contract says means no unit. The contract's list of units has no millimetres. Add it to the list in `docs/link.md`, to `DIAL_UNITS` in `scripts/assistantSettingsTable.mjs` and to `UNIT_OF` in `scripts/kit.mjs`. Pass: `npm run kit -- --only=dials,page`, with the gap in `UNIT_OF` failing first.

## 61b. Looks to share

- **61b-4. Examples.** *(S, Antigravity, after 61b-2.)* Two of each kind, with a line on what
  to change first.
  - 2026-12-27, #2507: the same check; it takes out `examples`. Built after 61b-2, since the command reads them.
  - 2026-12-27, #2525: `examples` stays owed in `scripts/checks.json` (`npm run filecheck -- --owed=examples`) until 61b-4 adds `kit/files/`.
- **61b-5. The gallery.** *(M, Antigravity, after 61d-2.)* A folder in the public kit where
  a look arrives by pull request; the checker and a size limit run before anything is listed.

## 61c. Add-ons

- **61c-2. The file and its dials.** *(M, Antigravity, after 61c-1.)* One file: a name, what
  it does, up to eight dials, the script, and 61e-2's `made` block, which an
  add-on must have. Its dials on the desk and the phone, learnable by
  MIDI like any other. Off when a show opens unless the set list turned it on.
  - 2026-12-26, #2482: the doors are `addonOn`, `addonOff`, `addonsOff` and `subscribeAddons` in `src/app/addonsNow.ts`; why one ended is a   sentence there already (`words`). A dial moved while one is on has no way in yet: `dials` is what it starts with.
  - 2026-12-27, #2527: check written, `npm run addonpanel -- --owed=file,desk,phone,midi,opening,set`; the header of   scripts/addonpanel.mjs lists the names it looks for on the screen. Build `file` first (`readAddonFile` in   `src/lib/addonFile.ts`): 61c-3 and 61c-4 are measured with it. The sandbox gives a script its dials once,   at the start, so it needs one more door in `src/addons/` for a dial that moves, and `npm run addons` holds   that door too. `addonOn` takes four at once and an id of 40 letters with no dots, and a made id may be 80   with dots: the panel gives the server a shorter one, and the luck still starts from the made one. A new   field on a set item goes in `scripts/strangergood.mjs` as well.
  - 2026-12-27, #2506: the panel can ship; the wall's two late holes are closed. The attack scripts live in   `scripts/addonscripts.mjs` (the SCRIPTS table) and the worker lies in `scripts/addons.mjs`   (`wallRows`); a new attack is a row there plus a mutant in `scripts/addonmutants.mjs`.
- **61c-3. Three starters.** *(M, Antigravity, after 61c-2.)* A held note turns the swirl; a
  drum hit drops dye at one place; the dish tilts slowly over a song. All through the guard.
  - 2026-12-26, #2482: `docs/addons.md` is what a script may use, and its example is run by the check.
  - 2026-12-27, #2527: the same check, `-- --only=starters`; it takes out `starters`. After 61c-2's `file`, and   easier after 61c-4. `note` in the feed is a loudness and not a pitch, and drums spill into it, so a held   note is one that has stayed up for longer than a drum rings.
- **61c-4. Trying one without the app.** *(S, Antigravity, after 61c-1.)* `kit try <file>`
  runs an add-on against 61a-7. Pass: the same moves as in the app for the same song.
  - 2026-12-26, #2482: `createSandbox` (`src/addons/sandbox.ts`) runs in Node as it does in the app, with the show's own clock and seed.
  - 2026-12-27, #2527: check written, `npm run addontry -- --only=try`; it takes out `try`. After 61c-2's `file`.   `kit/try.mjs` runs from the kit alone, so what it uses of the app is bundled into it; the guard reads   `assistant-room-keys.json` beside itself, which has to come along.
- **61c-5a**: a fault whose `name` or `message` is a getter that throws now reads back as
  "an error with nothing in it" rather than surfacing the other, non-throwing field. Safe (at most 200
  chars still cross, the slice stays pristine), only less informative in that one adversarial case;
  nothing tests it. A per-field fallback inside `fault` would restore the non-throwing field if it is
  ever worth the lines.

## 61d. The kit's own home

- **61d-1. The pack script.** *(M, Antigravity, after 61a-9; takes 44l-2 with it.)* Builds the
  public repository from `kit/` and `mcp/`: licence, version, tests against 61a-7, the
  Claude Desktop extension, `release.yml`. Pass: a scan finds no private words, no closed
  file and no import from outside the kit. Claude reads the first packed tree.
  - 2026-12-27, #2561: The stand-in printing its reason is new behaviour of `kit/pretend.mjs`; nothing it packs has moved.
- **61d-2. The release.** *(S, Claude, on the owner's go; takes 44l-3 with it.)* The public
  repository, npm, the omnibrains.org card. Before it, an ESP32 is plugged in once: the cloud
  can compile the two boards' code and cannot run it.

## 61e. Makers who charge (asked 2026-12-26)

The owner asked how people could charge for their add-ons. Of three steps, the owner chose
the first, now: makers own what they make and sell it themselves, and no money passes through
us. The other two stay ideas; the file format only keeps room for them.

- **61e-2. Room for a lock.** *(S, Claude, inside 61a-1's contract; built by 61b-3 for the five
  files and 61c-2 for add-ons.)* One optional block on the thing a maker shares,
  `made: { id, version, by, about, maker, terms }`: `id` never changes between versions, so a
  key can name it; `terms` are the maker's own, shown and never interpreted; `maker` is
  reserved for a public key. It is a block because looks, set lists and liquids already use
  `id` for their place on the shelf and `version` for the format's. A gadget's hello carries
  the same block. `lock` stands beside it, reserved. Why now: an app already out would open
  a locked file as if it were free, and no later version can take that back. Pass: a file
  with a `lock` anywhere in it, a look inside a set list included, is refused whole in plain
  words, since no lock is defined yet; the block comes through an import and an export
  unchanged; every old file still opens; nothing in it widens what the guard allows.
  - 2026-12-26, #2467: written into the contract here; its code is 61b-3's.
- **61e-4. A lock a buyer's key opens.** *(Idea, not decided.)* The licence keys are already
  signed, checked without a network and able to carry a bought pack (`server/license-key.js`,
  45a-2), so a maker's own key could sign the same kind of thing. Works for an add-on's
  script. Weak for a look: anyone who can open it can read its dials off the desk.
- **61e-5. A shop that shares the money.** *(Idea, only if makers are already selling.)*

**What the stores and Stripe say (read 2026-12-26; read them again before 61e-4 or 61e-5).**
- [Apple](https://developer.apple.com/app-store/review/guidelines/) (3.1.1): a feature
  unlocked inside an App Store app goes through Apple's purchase, and the app may not use its
  own licence keys. Bought elsewhere is allowed if it is also sold inside (3.1.3b). Scripts
  from other people are allowed (4.7), but we answer for all of them. The Mac app is sold
  outside Apple's store, so none of this binds it.
- [Google](https://support.google.com/googleplay/android-developer/answer/9858738): the same
  for Play, except that an app which sells nothing may open what was
  [paid for elsewhere](https://support.google.com/googleplay/android-developer/answer/10281818).
  The US rules are changing under a court order.
- So paid add-ons belong on the Mac and the web. The phone is a controller and the TV a
  screen: neither sells one, unlocks one or links to a place that does.
- [Stripe Managed Payments](https://docs.stripe.com/payments/managed-payments/eligibility),
  the store planned in 54p-1, does not support Connect platforms, so it cannot pay makers.
  61e-5 would need Stripe Connect as a second setup, where
  [we would be the seller](https://docs.stripe.com/connect/marketplace): sales tax, refunds
  and disputes for other people's work.

## Order

61a-1 first and alone. Then 61a-2 and 61b-1 (Claude) beside 61a-4, 61a-5, 61a-7 and 61b-3
(Antigravity), none of which waits on the other lane once 61a-1 is in. 61a-3, 61a-6, 61a-8,
61a-9, 61b-2 and 61b-4 follow. 61c starts when 61a-2 is on main. 61d last. 61e-1 and
61e-3 went in with this plan, 61e-2 is part of 61a-1, 61e-4 and 61e-5 are not in the order. 26 items: 15 Antigravity, 9 Claude, 2 ideas.

- **61a-10** A hand on a dial inside a gadget's glide (S, after launch): a hand that moves a dial to somewhere on a gadget's glide's own way is taken for the glide's echo and does not stop it,
  as with the assistant's (44d-4). A gadget glides more often, so it will be met more.
  - 2026-12-27, #2555: check written. `npm run devicelink -- --only=hand --no-mutants` takes out `hand`, and   `npm run handglide` takes out `desk` and `phone`; do the server first. In the server: `hand-moved` is answered   before the last lines of the message handler in `server/remote-server.js`, from a display alone, and goes to   nobody; the guard in `server/assistant.js` marks each named setting and drops its glide, and asks neither   `echoOf` nor `quietUntil`. In the page: patches from the link come in by `updateSettings` and `rideSetting`,   the doors a hand uses, so those two are the place to tell them apart; a hand also takes its settings out of   the 50 ms batch in `src/app/useRemote.ts` (without that, eight sliders in eight were left in the wrong place), and   lets go of a step that arrives within about 0.3 s of it, which was on the wire: seen once in 40 hands on a   machine kept busy on purpose, so the check hands the page such a step itself.   The new type goes in `RemoteMessage` in `src/lib/remoteProtocol.ts`, and the switch in `useRemote.ts`   has to know it (not `hands`, which is the plate worker's own message in `src/engine/messages.ts`). Then add four rules to scripts/devicemutants.mjs with `part: 'hand'`: only a display may say   it, nobody else is sent it, it holds during a look change, and it marks as well as stops.

- **61a-11** Play and Stop from a gadget count as look changes (S, after launch): `play` and `stop` of the sequence are paced as dials and not held by the look gap, so a gadget that
  alternates them can change the look up to twice a second. The contract says so today; 61a-6 or a
  version 2 could hold them too.

- **61a-12** Paired gadgets come across to the native Mac app (S, after launch): the Electron app's list of gadgets is not carried to the native Mac app by the handover
  (`Handover.swift`), so a gadget paired there pairs again. None are paired yet.

- **61a-13** (S, open): `scripts/devicelink.mjs` has no line that sends a `lights` report after `devices-on: false` or `device-forget` to prove directly that a turned-off or forgotten gadget receives no further feed; the new mutant removing `turnAway(devices.socketOf(id), reason)` in `turnAllAway` is currently caught by `switched off, every gadget is told and closed`.

- **61b-7a** (S, new): the assistant's import of a sequence (`src/app/editNow.ts`) drops the same settings
  and answers with only the name and the stages. No check covers it.
  - 2026-12-26, #2509: left open; `src/app/editNow.ts` is unchanged.

- **61b-8** (S, open): a look or sequence whose id matches one of yours replaces it without asking. That is right for the same file opened twice and wrong for a stranger's; `made` (61b-3) can tell the two apart.

- **61e-9** A copy should say whose it was. "Start from" a liquid and duplicating a sequence keep the
  original's whole block, `id` included, though `docs/link.md` says an `id` names one thing for good;
  "Save as" of a look drops the maker altogether. What a copy should say (a new `id`, and a line
  naming what it came from) is a question for the contract, to settle in 61e before a lock is built.

- **61b-10** Remember a maker between exports. What a maker types is not remembered from one export to the next, and `id` and `version` can only
  be written by hand in the file. A maker who shares often will want both.
  - 2026-12-27, #2562: check written; the builder takes `remember`, `version` and `phone` out of `--owed`. All five exports   pass through `askMadeExport`, so one function that takes the thing, how to write its file and how to put it back on the   device serves all of them, desk and phone. Compare a print of the file with every `made` and `createdAt` left   out; do not store it in the block, where `readMade` would drop it, but beside the name in `chromaglass-maker`, by id, which is also   what says a thing is yours. `npm run showkit` wants that key in `LEFT_OUT` with its reason. "Save all" with one liquid   on the shelf is one thing, not several. A set's print has to be taken from its file, not from the set, since its looks are in the file.   The contract stands under "Inside the laptop" in docs/link.md, not beside "Who made it": everything above that heading is   copied into `kit/paste.md`, which must not hold a plan item or anything the app does not do yet (`npm run kit` said so).

- **61c-6** An add-on in the website's own page (idea, after launch): it needs the show server for its guard and for the rule its
  worker is served with, so on chromaglass.art one does not start. Hosting could send the header; the
  guard would have to move.

- **61b-11** A set list saved under a second name keeps the first one's id. "Save set" copies the whole set,
  `made` with it, so once 61b-10 gives a set an id, two saved sets can carry the same one, and their versions count
  separately. Small; best decided with 61e-9, since it is the same question as a copy of a look: is it the same thing or a new one?

- **61b-9** (S, new, idea): the app says nothing of its own when it opens a file and leaves something out.
  The command will know; the app could say the same lines. 61b-7 does it for a sequence.

- **61c-7** (S, new, idea): after a page reload or a look change the guard takes every dial that moved as
  the performer's hand, and holds add-ons off it for ten seconds. An add-on turned on just then is refused
  and looks broken. Either the panel says "waiting for your hand", or a look change is told from a hand.
  - 2026-12-27, #2555: once the page says `hand-moved`, the guard no longer has to guess a hand from a report after a reload   or a look change. Whoever takes 61c-7 can start there.
