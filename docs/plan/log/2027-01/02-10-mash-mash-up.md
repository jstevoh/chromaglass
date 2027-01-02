# 10-mash: mash up two looks, or re-roll the colours alone

Ships: 10-mash, 10-mash-1

The owner, 2027-01-01, from a comparison with MilkDrop: "Mix parts of two looks, or re-roll just
the colors. Our Randomize rolls everything at once." Randomise (`luckyLook`) draws some eighty-five
settings in one press. There was no way to keep the liquid and change its colours, or to take one
look's light onto another's dish.

**What ships.** Two buttons under Randomise on the desk's Recipe panel (`mash-button`,
`recolour-button`), the same two on the phone's Play sheet beside Stage mode (`play-mash`, `play-recolour`, the second
reading "New colours" for the width) and two
rows in the command palette.

- **Mash-up** picks another look at random and takes whole parts of it onto the plate: its liquid,
  colours, motion, light or music. Between one and four parts come across, always at least one
  that is seen (liquid, colours or light), and the toast says which ("Mashed with “Comet”", "Its
  liquid and light").
- **Re-roll colours** changes the dyes, the two papers and the room's light, and no other setting.
- Both go in as a Go does, not as Randomise does: the liquid on the glass is kept, the plate is
  adopted by the look whose dish it now is, and the dyes are handed over across the fade. Both are
  under the 8 s Undo, and Undo works while the fade is still running (below). A locked palette keeps its colours through a mash-up, and Re-roll colours
  says "Palette is locked" and rolls nothing.

**Why parts and not single settings.** A look is a liquid that could exist. MilkDrop's mash-up
swaps groups of equations; ours swapped setting by setting would give a ferrofluid maze with no
magnet under it, crossed polarisers over plain water (a black plate), a tank lying flat. So
`src/lib/mashup.ts` sorts every one of the 390 settings a look owns into one of five groups that
travel whole (liquid 127, colours 18, motion 49, light 165, music 27), and the 4 stack settings
(how many plates, how they blend) never travel, nor do the room's 94. The dish is one look's in
full: its pours, liquids, areas and opening picture come with its liquid settings, and the engine
is adopted under that look's id. Where the colours are the other look's, its dyes are written by
hand as `lookDyes` (at most 8), which is the setting PLAN 59-54 made for exactly that.

**The check**, `npm run mashup` (new, 9 s, `logic`), written before the wiring and red twice on
the way:

- It found a split the first sorting had: `postBlurRadius` (light) away from `gooeyEffect`
  (liquid), which its own help says it needs. It travels with the liquid now.
- It reads the 50 "Needs …" lines of `CONTROL_HELP` through the learn tables' labels: 48 needs
  name a setting (3 labels name none), and every one shares a group with the control that needs it. 29 pairs the
  physics ties are listed by hand and share a group.
- 38,148 mixes of the 97 built-in looks: every ordered pair with the dish and the colours from
  either side, and all 30 splits on a ring of 30 pairs (the rarest split is mixed 1,194 times).
  Every group is one look's whole, the room and the stack are the first look's, 9,537 of the mixes
  go through the sanitiser unchanged, the dish reads as one look's and the dyes as the other's.
  All 279,360 (every pair, every split) were run once, green, in 59 s; the ten-second subset is
  what runs on every merge.
- One press, 5,000 seeded rolls: never nothing, never everything, a seen part every time; liquid
  55%, colours 57%, motion 48%, light 55%, music 48%.
- Four broken versions, each caught: magnet strength moved to motion (1 line red), the mix not
  writing the dyes (2), the plate adopted after the handover (1), a locked palette rolled anyway
  (1). A mix of one dish setting alone is the check's own control.

`npm run lint` and `npm run sizes` pass; `src/App.tsx` is 3 bytes smaller (142,361 from 142,364)
and no file at its ceiling grew.

**Two other checks, found by `npm run quick`.** `npm run rowfade` counts the changes that dip the
ferrofluid ring for a handoff and was red at 5 against 3: the two part rolls hand the plate over
as a Go does, so they are two more. Its line now asks for 5, and for each of the two new ones to
sit straight after its own handoff (with the re-roll's handoff taken out it is red again,
59/60). `npm run opening` crashed before its first plate, here and on main alike, since 57-70
gave the lay a list of drop moves its stand-in plate did not have; the stand-in has the list now
and the check prints its lines again. `npm run luckyfades` drove Randomise through the hook's old
`triggerLucky`; it drives the plan `roll()` gives now, which is what the buttons reach (33/33).

**A bug the reviewer found, older than this PR.** Undo pressed in the two seconds a roll takes to
fade was undone itself: the settings went back, the fade kept running, and its last tick wrote the
rolled look over them. Randomise had it on main, and so did the phone's random look. An Undo now
stops the fade first (`useLookFades`'s `cutFade`, called in `usePlateUndo`). `npm run luckyfades`
presses Undo a third of a second into each of the three rolls and asks for every setting back: 0
off after each. Its control leaves the fade running, and then 56 settings are off after Randomise,
21 after a mash-up and 4 after a colour re-roll. In the built app, with the stop taken out,
22 settings are off five seconds after the Undo (`npm run mashpress`, red).

**A Go that waits for the bar** (10-go, merged while this was in CI) is called off by both part
rolls as Randomise calls it off, or its look would land on top of the mix up to sixteen bars later;
`npm run luckyfades` counts one call for each of the three (0 for the two part rolls before).

**What else that review closed.** It named eight ways the new checks could pass on a broken roll.
Each is a line now, and the lines below were red on a copy broken that way: the built-in looks
agree on 128 settings, so a mix that took one of those from the wrong look was invisible (two
made-up looks that differ on all 484 settings are mixed every way now, room and stack included);
the plate adopted by the look it came from rather than the one whose liquid it took (40 seeds, 24
of which take the other's liquid); the dyes left as they were; the two command palette rows gone.

**The phone, pressed.** In a page at 390 by 844 the two rolls were first a row of their own under
Randomise, and that row sat 49 px below the sheet's fold. They sit beside Stage mode now, and
a new check presses them there: `npm run mashpress` (the phone's own check is over its size
ceiling and may not grow). On the built app with the show's seed fixed it holds that the settings
stay still unpressed (484 of them, the control), that Re-roll colours changes `lookDyes`,
`ledColor`, `paperA` and `paperB` and nothing else, that a mash-up ("Mashed with “Cyberpunk
Neon”, Its colours and music") changes nothing outside the parts it names and leaves all 45
settings of those parts reading as that look's own, that Undo puts every setting back after
either, and that the phone's two sit in Stage mode's row, 737 to 781 of 844 px, with Randomise
under them, and that Undo pressed while the fade still runs holds five seconds on: 16/16. Before
the last two lines were added (the dyes are the other look's, the early Undo), with the app broken three ways at once (the re-roll and the mash-up each
also moving `bloom`, and the phone's two back in their own row) 4 of the 14 were red, each
naming its fault ("not colour: bloom", "outside the parts: bloom", "play-mash 845..889").

**A shortcut, said.** A mix is physically possible in that nothing in it contradicts: every
part that needs another has it. It is not measured to be a good picture. Two looks' parts can
still make a plate that is legal and dull (a thin pale liquid under a lamp set for a dense one).
That is 10-mash-4.

## Found
- **10-mash** (M, shipped here): Mash-up and Re-roll colours, desk, phone and command palette,
  `src/lib/mashup.ts`, `npm run mashup`.
- **10-mash-1** (S, shipped here): an Undo during a roll's fade did nothing that lasted, for
  Randomise and the phone's random look too. Fixed with `cutFade`, held by `npm run luckyfades`.
- **10-mash-2** (M, open, after the show): pick the mash by hand. Choose the other look, and which
  of the five parts to take, on a small sheet (desk and phone), with the toast's words as the
  preview. Today the other look and the parts are rolled.
- **10-mash-3** (S, open, Antigravity, after the show): the two rolls from the phone remote and
  from a controller. Randomise has both (`'lucky'` in `lib/remoteProtocol.ts` and `lib/midi.ts`);
  the part rolls have neither, because `RemoteControl.tsx`, `PhoneStage.tsx` and `lib/midi.ts` are
  at their size ceilings and a button there is a split first. The check's two lines are written
  and owed: `npm run mashup -- --owed=remote,midi` (docs/plan/needs/10-mash-3-remote-midi.md).
  OSC and the phone's Stage tile go with it.
- **10-mash-4** (M, open, needs a Mac): see the mixes. Film twenty seeded mash-ups and twenty
  colour re-rolls on a real GPU, read them (reelreader), and find which pairs of parts make a dull
  or broken plate; those become rules in `rollMash` (a light that needs a dense liquid stays with
  it) with a line each in `npm run mashup`. No harness films a mash yet: it needs one.
- **10-mash-6** (S, open): Shuffle (14z-8) starts a look's stay again when the look changes, and a
  mash that keeps its own liquid keeps its look, so Shuffle can take the mix away at the old look's
  time, seconds after it arrived. Say whether a mash starts the stay again, with a line in
  `npm run shuffle`.
- **10-mash-5** (S, open): Randomise ignores a locked palette's intent and never rolls the dyes.
  `luckyLook` leaves `lookDyes` alone, so a Randomise keeps the old look's dyes under every other
  setting new, and under a palette lock it still rolls the papers and the room's light. Say which
  is meant, and give it a line in `scripts/luckyfades.mjs`.

## Notes
- **57-70**: `scripts/opening.mjs` had crashed (`dropMoveRef.current` was null in its stand-in
  plate) since the drop moves were wired into the lay, so it measured nothing on main. It is
  `"pr": "own"`, which is why no PR saw it. Fixed here in one line; green.
- **16a-stacks-d**: its check, `npm run luckyfades`, was a script in `package.json` and a name in
  no entry of `scripts/checks.json`, so nothing ran it and it had drifted (it bundled the hook
  without `import.meta.env` and died on its first import once the hook read `src/app/shared.ts`).
  It is an entry now, in the `logic` shard, a few seconds: 33/33.
- **59-54**: `lookDyes` carries a mash's dyes across looks with no new setting; `lookPartsShown`
  read the dish and the dyes back right on all 38,148 mixes.
