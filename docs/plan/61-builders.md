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

- **61a-1. The contract and its red checks.** *(M, Claude, first; everything waits on it.)*
  `docs/link.md`: protocol version 1, the hello, every message out and in with units and
  ranges, what is refused and the words it is refused with. The checks for the rows below
  land with it, each owed line printing its number: `npm run devicelink` (feed, dials),
  `npm run flowfeed` (motion), `npm run kit` (stand-in, examples, page). No app code.
- **61a-2. The device role.** *(M, Claude, after 61a-1.)* A `device` hello on the show
  server, paired like a TV (four digits, Allow on the laptop, its own key, Forget), Listen
  or Play, held by the assistant's guard with its own counters so a gadget cannot spend the
  assistant's allowance. Pass: no key, a wrong key and a forgotten key each get nothing; a
  room setting is refused; a device dropped mid-gesture leaves no finger down.
  The key it needs is Home or Pro, like Claude's control (44l-1; the owner, 2026-12-26).
- **61a-3. The feed to devices.** *(S, Antigravity, after 61a-2.)* What `feedMessages`
  sends, as the contract's JSON, to every device that listens, and each beat at once and
  not on the next tick. Pass: a beat inside 50 ms on loopback, and a device that reads
  slowly is skipped, never queued.
- **61a-4. The liquid's motion in the feed.** *(M, Antigravity, physics lane, after 61a-1.)*
  Mean speed, turning (the sign and size of the curl) and direction for the plate, read from
  the solver's velocity field, at the feed's rate or slower, and into OSC out as well. The
  readback the frame already makes (`src/gpu/readGate.ts`) may carry the flow: read what
  the mirror holds before adding a second one. Pass: a swirl of known speed laid in the
  lab reads that speed within 10% (a guess at the bar) and the right hand of turning; still
  liquid reads zero; no readback when nobody listens. Waits while `plateWorker` is another
  PR's.
- **61a-5. The dials a device may turn.** *(S, Antigravity, after 61a-1.)* Made from
  `mcp/assistant-settings.json`, so it cannot drift: key, words, range, default, unit.
- **61a-6. Devices on the desk and the phone.** *(M, Antigravity, after 61a-2.)* A list with
  Allow, Listen or Play, Forget, and Stop all. `npm run phone`, `npm run desk`, `npm run panel`.
- **61a-7. The pretend ChromaGlass.** *(M, Antigravity, after 61a-1.)* One command with no
  dependencies that speaks the contract, plays a made-up song and draws the dials it is
  sent. Pass: the same script of messages gets the same answers from it and from the real
  server. This is also the stand-in show 44l-2 asks for: build it once.
- **61a-8. Three examples.** *(M, Antigravity, after 61a-7.)* An ESP32 LED strip, an ESP32
  box of knobs, a one-file web page light. Pass: the page against 61a-7, the two boards'
  code compiled, and their message code run on the host against 61a-7. A fourth, WLED fed by
  the Art-Net we already send, needs no code: WLED's own pages say it takes Art-Net, 170
  lights a universe; not tried here.
- **61a-9. The page to paste into an AI.** *(M, Antigravity, after 61a-7.)* Built from
  `docs/link.md` and 61a-5, so it cannot fall behind. Pass: the cold build. A fresh AI given
  the page alone, and nothing of this repository, builds the strip and the knobs, and both
  work first time against 61a-7.

## 61b. Looks to share

- **61b-1. A stranger's file.** *(M, Claude, before 61b-5.)* `npm run strangerfile`: every
  import (look, sequence, set list, liquid, song show) given hostile files: huge numbers,
  huge text, wrong types, unknown keys, markup in names, and room settings. `parsePresetFile`
  holds values to range with `sanitizePatch`, but nothing found in `userPresets.ts` takes
  the room's settings (`RIG_KEYS`, `SETUP_KEYS`) out of a file; whether applying the look
  then moves them is this item's first reading, not yet a bug.
- **61b-2. The formats written down, and a checker.** *(M, Antigravity, after 61b-1.)* A
  schema for each of the five, and one command that says what is wrong with a file in plain
  words. Pass: it and the app agree on a folder of good and broken files. Gives 44a's parked
  formats page its text.
- **61b-3. Who made it.** *(M, Antigravity, after 61a-1.)* 61e-2's `made` block in each of the
  five files: `by`, `about` and `terms` shown when one is opened on the desk and the phone,
  the rest kept through import and export, plain text only; and a file with a `lock` refused
  whole. One PR, because all of it is in the same five readers. Its owed lines
  (`npm run kit -- --owed=byline`, `made`, `lock`) land with 61a-1.
- **61b-4. Examples.** *(S, Antigravity, after 61b-2.)* Two of each kind, with a line on what
  to change first.
- **61b-5. The gallery.** *(M, Antigravity, after 61d-2.)* A folder in the public kit where
  a look arrives by pull request; the checker and a size limit run before anything is listed.

## 61c. Add-ons

- **61c-1. The wall.** *(L, Claude, after 61a-2.)* A stranger's script in QuickJS (WebAssembly)
  inside its own worker: the feed and the clock come in, dial moves and gestures go out
  through the guard, and nothing else exists for it. A memory cap, a time limit a tick, and a
  heartbeat that ends the worker. Why not a sandboxed iframe: a loop in one can hang the page
  it sits in, and the native app's web view is the page. QuickJS exposes nothing by default,
  but its wrapper says it has not been audited, so the worker is a second wall and 61c-5
  attacks both. Pass (`npm run addons`): an endless loop, a memory grab and a flood each end
  with the show's frame rate unchanged and the reason in words.
- **61c-2. The file and its dials.** *(M, Antigravity, after 61c-1.)* One file: a name, what
  it does, up to eight dials, the script, and 61e-2's `made` block, which an
  add-on must have. Its dials on the desk and the phone, learnable by
  MIDI like any other. Off when a show opens unless the set list turned it on.
- **61c-3. Three starters.** *(M, Antigravity, after 61c-2.)* A held note turns the swirl; a
  drum hit drops dye at one place; the dish tilts slowly over a song. All through the guard.
- **61c-4. Trying one without the app.** *(S, Antigravity, after 61c-1.)* `kit try <file>`
  runs an add-on against 61a-7. Pass: the same moves as in the app for the same song.
- **61c-5. The attack.** *(M, Claude, after 61c-1, before any add-on ships.)* A set of
  scripts that try to get out: constructors, prototypes, promises, oversized messages, time.
  Every one is refused, and each removed limit turns its line red.

## 61d. The kit's own home

- **61d-1. The pack script.** *(M, Antigravity, after 61a-9; takes 44l-2 with it.)* Builds the
  public repository from `kit/` and `mcp/`: licence, version, tests against 61a-7, the
  Claude Desktop extension, `release.yml`. Pass: a scan finds no private words, no closed
  file and no import from outside the kit. Claude reads the first packed tree.
- **61d-2. The release.** *(S, Claude, on the owner's go; takes 44l-3 with it.)* The public
  repository, npm, the omnibrains.org card. Before it, an ESP32 is plugged in once: the cloud
  can compile the two boards' code and cannot run it.

## 61e. Makers who charge (asked 2026-12-26)

The owner asked how people could charge for their add-ons. Of three steps, the owner chose
the first, now: makers own what they make and sell it themselves, and no money passes through
us. The other two stay ideas; the file format only keeps room for them.

- **61e-1. The rules for makers.** *(S, Claude.)* `kit/MAKERS.md`: what is theirs, what we
  ask, and that a file sold today can be copied. 61d-1 packs it, and 61a-9's page links to it.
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
- **61e-3. A line in the Terms.** *(S, Claude, on the owner's yes.)* `public/terms.html`
  section 4 says recordings are the customer's and says nothing of looks or add-ons. One
  sentence that they are the maker's too. Before 61d-2, because it is what a maker will check.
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
61a-9, 61b-2 and 61b-4 follow. 61c starts when 61a-2 is on main. 61d last. 61e-1 went in with
this plan, 61e-2 is part of 61a-1, 61e-3 waits for the owner's yes and must be in before 61d-2;
61e-4 and 61e-5 are not in the order. 26 items: 15 Antigravity, 9 Claude, 2 ideas.
