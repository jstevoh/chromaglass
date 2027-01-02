# 63-rev: the week's review turned into briefs, each with a check that is red on main

Ships: none

The review of the week of 2026-12-27 (66 merges nobody had read) left a list of faults. The
big ones went to threads of their own (the stage lights' zero frame and blackout, the cast
screens' fades, the Studio page, the pass timings, the lens looks' rebuild). This entry is
what was left: the smaller faults in the stage lights, the fixture importer, OSC query and the
random pick, and Fractal Tunnel's answer to sound. Nothing here is fixed. Each fault now has a
line in a check that fails on main for the reason the review gave, held as an owed line so the
suite stays green, and a brief below that says what to build. By `docs/handoff.md` the brief
and the check are this lane's; the build is Antigravity's.

Two new checks:

- `npm run reviewfaults` (`scripts/reviewfaults.mjs`, logic shard, under a second). Ten fault
  lines and eleven controls. On main without the owed list it prints `11 passed, 10 failed`:
  every fault line fails and every control holds. With the owed list in `scripts/checks.json`
  it prints `11 passed, 0 failed, 10 owed` and exits 0.
- `npm run tunnelsteady` (`scripts/tunnelsteady.mjs` and `scripts/tunnelsteady-entry.ts`, lab
  shard, about five seconds on software WebGPU). It draws the Fractal Tunnel lens through the
  app's own lens pass at one time and seed, once with every sound input at 0 and once with each
  input at 1, and reads the drawn picture. On main: `bass` moves 86% of the pixels and brightens
  the picture by 30.3%, `mid` moves 89%, `energy` moves 36% and brightens by 26.5%; treble,
  level, hit, onset and the spectrum strip move nothing. Both lines fail (`3 passed, 2 failed`);
  owed, `3 passed, 0 failed, 2 owed`.

**How to take a brief.** Each brief is one plan item and one pull request, claimed the usual way (a draft PR with the
item's id at the start of its title). A brief is done when its line passes: take the line's
word out of the `--owed=` list of the check's entry in `scripts/checks.json` (that is the only
edit to a check this lane asks for, and the PR body names it under `Check changes`) and the
check must then print that line as `ok`. Change nothing else in `scripts/reviewfaults.mjs`: if
a line's pass mark looks wrong, say so in the PR and leave it owed. The controls in the same
script must stay `ok`; they are there so a fix cannot pass by breaking the ordinary case.

Two files are busy. `server/artnet.js` and `server/lightsEngine.js` are being changed by the
stage lights' own fix (the zero frame, accents under blackout, the rig echo). The briefs that
touch them (`cmy`, `bind`, `order`, `past512`) start from main after that pull request has
merged.

| Item | Owed word | Fault on main | Pass mark |
| --- | --- | --- | --- |
| 63-rev-cmy | `cmy` | A CMY fixture with no dimmer shows open white at black and at blackout | A c, m, y group at master 0 and at black sends 255 255 255 |
| 63-rev-haze | `haze` | An imported hazer's fog channel is held at 0.3 (77), show up or dark | The fog channel is 0, show up and at blackout |
| 63-rev-bind | `bind` | ArtPollReply writes BindIp and BindIndex five bytes late | Bytes 207 to 210 are the address, byte 211 is 1 |
| 63-rev-matrix | `matrix` | An Open Fixture Library mode's `matrixChannels` insert is dropped | Four RGB pixels between a dimmer and a strobe give stride 14 |
| 63-rev-georef | `georef` | A GDTF `GeometryReference` is ignored | Four references of an RGB geometry give stride 12 |
| 63-rev-order | `order` | A group whose `order` is an inherited name throws or vanishes | `constructor`, `toString`, `__proto__`, `hasOwnProperty` fall back to r g b w |
| 63-rev-past512 | `past512` | Fixtures past channel 512 are skipped without a word | `rigOverflow(rig)` names the group, how many fit and how many were asked |
| 63-rev-oscroot | `oscroot` | OSC query answers only under `/oscquery` | A GET of an OSC address itself answers with that node |
| 63-rev-oscrange | `oscrange` | Every setting's RANGE says 0 to 1 | Each RANGE equals the setting's own range in `LEARNABLE_SETTINGS` |
| 63-rev-tour | `tour` | The random pick's memory gives way at once in a small pool | A pool of 12 does not return to a look within 6 picks |

## Found

- **63-rev-cmy** (S, open, Antigravity): **a CMY fixture goes dark at black.** `server/lightsEngine.js:352-354` writes cyan, magenta and yellow as `255 − colour`, so a black plate or a master of 0 sends 0 0 0, which on a subtractive head is open white: a CMY wash with no dimmer channel floods the room at blackout. Mix the flags against the light that is asked for: with no dimmer slot in the group, black and master 0 send 255 255 255 (all flags closed); with a dimmer slot the dimmer carries the level and the flags carry hue only. Controls that must hold: white sends 0 0 0, red sends 0 255 255, a d c m y group at master 0 has its dimmer at 0. Line `cmy` of `npm run reviewfaults`. Starts after the stage lights' fix to `server/lightsEngine.js` merges.
- **63-rev-haze** (S, open, Antigravity): **an imported hazer never fires unasked.** `src/lib/fixtureLibrary.ts:166-194` gives a fog or haze channel the role `hold` at 0.3, so importing a hazer from the Open Fixture Library starts it at 30% and keeps it there through blackout. A fog, haze or fan channel imports as held at 0; raising it is the operator's act, not the import's. Say so in `docs/guide.md` where the import is described. Control: a plain RGB par still imports as r g b, stride 3. Line `haze`.
- **63-rev-bind** (S, open, Antigravity): **ArtPollReply's BindIp and BindIndex in their own bytes.** `server/artnet.js:135-136` writes the bind address at byte 212 and the bind index at 216. In the Art-Net 4 reply the fields after Style (byte 200) are the MAC (201 to 206), BindIp (207 to 210), BindIndex (211), Status2 (212) and GoodOutputB (213 to 216); the widths add to the packet's 239 bytes only this way. A desk that reads BindIp sees zeros today. Controls: the reply stays 239 bytes with the address at byte 10. Line `bind`. Starts after the stage lights' fix to `server/artnet.js` merges. The offsets were checked against the field order and widths, not against a vendor's table: compare with a capture from a real node or Capture 2026 if one is at hand and say which in the PR.
- **63-rev-matrix** (M, open, Antigravity): **a pixel bar's channels are all imported.** `src/lib/fixtureLibrary.ts:333` skips an Open Fixture Library mode entry of the form `{ "insert": "matrixChannels", … }`, so a four-pixel RGB bar with a dimmer before and a strobe after imports as two channels and every channel after the first is one fixture's worth out of place. Expand the insert from the fixture's `templateChannels` and `matrix` (pixel count or pixel keys, `repeatFor`, `channelOrder` `perPixel` and `perChannel`). Pass mark: stride 14, slots d, r g b four times, shutter. Line `matrix`.
- **63-rev-georef** (M, open, Antigravity): **a GDTF fixture's repeated geometry is imported.** `src/lib/fixtureLibrary.ts:420-458` reads the channels of a geometry once and ignores each `GeometryReference` to it, so a bar described as four references of one RGB geometry imports as 3 channels. Repeat the referenced geometry's channels once per reference, at the reference's `Break` offset. Pass mark: stride 12. Control: a fixture with no repeated geometry stays 3 channels. Line `georef`.
- **63-rev-order** (S, open, Antigravity): **a group's colour order is looked up among its own names only.** `server/lightsEngine.js:194` looks `order` up on a plain object, so `constructor`, `toString` and `hasOwnProperty` find an inherited function ("rawSlots.map is not a function") and `__proto__` drops the group. Look it up with an own-property test (or a `Map`) and fall back to r g b w. Control: `GRB` still gives g r b. Line `order`. Starts after the stage lights' fix to `server/lightsEngine.js` merges.
- **63-rev-past512** (S, open, Antigravity): **a rig that runs past channel 512 says so.** A group whose fixtures do not all fit below channel 513 loses the ones that do not fit, silently. Export `rigOverflow(rig)` from `server/lightsEngine.js`: an array with one `{ id, fits, count }` for each such group (a group start 508, count 3, RGB gives `[{ id: 'edge', fits: 1, count: 3 }]`), empty when all fit. Then show it: one line under the group in the rig editor (`src/components/ui/LightsRigEditor.tsx`), on the desk and the phone alike, from what the server echoes. Add the export to `server/README.md`. Control: the fixture that fits is still lit. Line `past512` covers the export; the editor's line is read by eye in the PR's picture. Starts after the stage lights' fix merges (it changes the rig echo the editor reads).
- **63-rev-oscroot** (S, open, Antigravity): **OSC query answers at the address itself.** `oscQueryRespond` in `server/oscquery.js` answers only URLs under `/oscquery`, but an OSC query client asks for a node at the node's own path (`GET /chromaglass/setting/dimmer`). Answer both, with the same node. Controls: `/oscquery/...` still answers, and `/index.html` and `/latest/` are not answered (the app's own pages must not turn into JSON). Update `docs/guide.md`'s OSC query lines. Line `oscroot`.
- **63-rev-oscrange** (S, open, Antigravity): **OSC query gives each setting its own range.** `SETTING_NODES` in `server/oscquery.js:43` gives every setting 0 to 1, while OSC takes a setting in its own units (`LEARNABLE_SETTINGS` in `src/lib/midi.ts`: `globalSpeed` 0 to 0.3, `plateRock` 0 to 3, `dyeBudget` 0.1 to 1.2, `hueJourney` 0 to 30). A client that trusts the range sends ten times the speed. Carry each setting's true minimum and maximum in `SETTING_NODES`; the check holds the two tables equal, so a range changed in one and not the other is caught. Five of the thirteen learnable settings are wrong on main. Line `oscrange`.
- **63-rev-tour** (S, open, Antigravity): **the random pick keeps a memory that fits the pool.** `src/lib/lookPick.ts` leaves out the last `RECENT` (53) liquids. When the pool has no more looks than that, every look is recent, the filter empties, and the pick falls back to anything but the current look: a set of twelve can come back to a look after two picks. Remember no more than half the pool (`min(RECENT, floor(n / 2))`, or better) so a small pool is toured before it repeats. Pass mark: with 12 looks, over five seeded runs of 400 picks, no look returns within 6 picks. Control: a pool of `RECENT` + 20 never returns inside the memory. Line `tour`.
- **34a-rev-10** (S, open, the thread moving Fractal Tunnel into a cartridge file): **Fractal Tunnel keeps still when the music moves.** Lines `still` and `bright` of `npm run tunnelsteady`: with the time and seed held, no sound input may move more than 25% of the pixels by more than 8 of 255 (after the two pictures are brought to one mean brightness) or change the mean brightness by more than 5%. Not a brief for Antigravity: the file is being moved by that thread, which turns the lines green and takes the two words out of the owed list.
- **34a-rev-10b** (S, open): **the tunnel's `mid` input swings the whole picture too.** The review named `bass` (field of view, brightness). The picture check found that `mid` moves 89% of the pixels and `energy` (the smoothed mid in the app) moves 36% and brightens by 26.5%. Same fix, same check.
- **34a-rev-5** (M, held): **the lens draws at half size under a 4K wall.** The lens pass runs at the picture's full size. Draw it at half size into its own target and scale up in the pass that follows, behind a quality rung so a small plate keeps full size. Held until the lens looks' rebuild merges its first pull request (it changes the pass's inputs); see `docs/plan/needs/34a-rev-lens-pass.md`.
- **34a-rev-3** (M, held): **the lens pass is kept, its pipelines cached and warmed at the open.** A look that turns the lens off and on disposes and rebuilds the pass (a 256² noise texture on the CPU, textures, a shader compile), so the lens pops in late. Keep the pass, cache pipelines by shader text through `PipelineCache`, and add the built-in lenses to the cold-open warm set. Held on the same pull request and on the one that makes the show render the same twice; same needs file.
- **34a-rev-6** (M, held): **no plate draw under a lens at full strength.** At `physicsLens` 1 the lens replaces the plate picture, so the plate shader's whole draw is thrown away. Skip it, or draw it small, when the lens in use does not read the plate picture. Whether a rebuilt lens reads it is only known after the rebuild; same needs file.
- **34a-rev-15** (S, open, needs a check first): **the nematic plate builds a bind group every solver step.** `src/gpu/nematicPlate.ts` makes a new bind group and views each step; the other new passes use `groupOf`. `docs/plan/needs/34a-rev-15-nematic-groups.md`.
- **63-rev-b** (open, needs checks first): the review's smaller stage-light faults that have no check yet: the plate is never cleared when the display closes (`server/remote-server.js:1412`), only blackout feeds the master (`src/app/useShowFeed.ts`), discovery listens on the output socket (`server/artnet.js:478`, hidden by a mock socket in `scripts/lights.mjs`), the Art-Net-in loop guard checks one universe (`server/remote-server.js:1537`, `server/artnet.js:589`), the sACN sender's id is new on every start and multicast names no interface, OSC query's VALUE is always 0 in the running server (`server/remote-server.js:252-262` passes no live values), and an MPE bend is always read as 48 semitones (`src/sim/noteVoicesStep.ts:63`). `docs/plan/needs/63-rev-b-lights-left.md`.
- **63-rev-c** (open, needs checks first): the review's smaller app faults that have no check yet: the TV ear's calibration clock starts before the microphone is allowed and saves over the old profile unchecked (`src/components/phone/PhoneTvEar.tsx:262-291`), the lamp stage applies gain twice on its fallback path (`src/components/LampStage.tsx:137-143`), the TV page's message listener checks no origin (`src/components/TvDisplay.tsx:338-347`), and the speed items (the plate feed sent with Stage Lights off, the rig sent whole on every fader step, zones and motion computed for any listener, the settings copied whole on every overlay change in `src/lib/ride.ts`, the TV's `getImageData` every half second). `docs/plan/needs/63-rev-c-app-left.md`.

## Notes

- **63-6**: the importer's quadratic regex (the review's item 15, 2.9 s on an 80 KB attribute) did not reproduce with a large `Description` attribute on a fixture, a mode or a channel. The trigger is not known, so there is no line for it.
- **63-2**: mutants for the ten lines (`scripts/mutants.json`) can only be proved once each fix exists; each comes with the review of its fix.
- **54x-5**: OSC query has no sign-in and answers any origin (the review's item 21). That is a choice about what the server tells the room's network, so it is not in a brief.
