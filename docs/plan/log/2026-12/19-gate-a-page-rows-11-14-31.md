# 13-native-3a, 13-native-3d, 14s: three page-side rows of the Gate A list

Ships: 13-native-3a, 13-native-3d, 14s-2

Rows 11, 14 and 31 of the Gate A list (PLAN 54n-A) are the three whose work is in the page
and not in a window: what the page says when the system's sound was not heard, whether a
set played from files is heard past its first song, and whether the MIDI ports a performer
chose in the Electron app are still chosen in the native one.

**Row 14, the second song (14s-2).** The row said "unproven, likely deaf at song two", and
it was. The show hears a music file through one media-element source for the page's one
`<audio>` element. Where the engine has `captureStream` (Chromium) the ear is handed the
element's own stream; where it has not (WebKit: the native app, Safari, an iPhone) the
source is joined to a `MediaStreamDestination` and the ear hears that. The destination was
kept for the life of the page, and the ear's change of source stops the tracks of the stream
it was listening to, so the second file played into a destination whose track had ended.
`npm run secondsong` (`scripts/secondsong.mjs`) plays three made tones through the file
picker on three roads (the `captureStream` road; the same build with `captureStream` taken
away, which is WebKit's road in Chromium; and that road with a music context that does not
run until it is resumed, as WebKit's does not) and reads the ear's energy while each plays.
Before the fix, on the first two roads: 10 of 12, the first file 0.8478 and the second and
third 0.0000 without `captureStream`. After, on all three: 19 of 19, every file between
0.83 and 0.85, one element source and three stream destinations for three files on both
roads without `captureStream`. With `--break` (the browser made to behave as if the fix's
two calls did nothing: the first destination handed back again, a resume of the music's
context that resumes nothing) 13 of 19: the second and third file 0.0000 on the plain road
and all three 0.0000 on the suspended one. The fix (`src/app/useSoundSource.ts`) gives the
element's one source a fresh destination when the kept one's track is no longer live, and
resumes the context.

**Row 31, the MIDI ports (13-native-3d).** A port's id is CoreMIDI's unique id in the native
app and Chromium's own hash in Electron, so a saved id from one names nothing in the other.
The store now keeps each chosen port's name beside its id (`src/lib/midiPorts.ts`:
`readSavedPorts`, `settlePorts`, `withChosenPorts`), and `useMidi` settles the saved choice
against the ports it lists: an id that is present stands; an id that is not is found by its
saved name, once, when exactly one port carries that name, and the store then holds the new
id; two ports of one name are never guessed between; a port that is unplugged keeps its
choice for when it returns. `npm run midiports` (`scripts/midiports.mjs`): twenty known
answers in node, then the app with a made `requestMIDIAccess` across a reload in which every
id changes and the names stay, with one pad bound so the app has a light to send: after the
reload the light goes to the chosen controller's port (1 message) and to no other (0). 34 of
34; with `--break` (the hand-over given ids only, which changes what is handed over and not
the code) 28 of 34, the six hand-over lines red.

**Row 11, the system's sound not heard (13-native-3a).** A tap macOS refused runs and
delivers silence, and the page said nothing. The bridge has a new member in both hosts,
`systemAudioStats()` (message `system-audio-stats`): the native app answers
`SystemSound.stats` (running, frames, the loudest sample, the problem it said); Electron's
preload answers null, there only so the two bridges stay one shape. While System audio is
the chosen source the page asks every two seconds (every ten once a sample has been heard)
and, after five seconds in which the tap has delivered no sample that is not zero (or at once,
when the tap names a problem of its own), shows a notice in the Sound panel and in the phone layout's sound sheet
(`SystemSoundNote`). The words say what was measured, because zeros cannot tell a refusal
from a Mac that is playing nothing: nothing has been heard, play something, and if it is
playing, allow ChromaGlass under System Audio Recording Only. `npm run systemheard`
(`scripts/systemheard.mjs`): the reading on known answers in node, then the page with a made
bridge on the laptop and the phone layouts (silent, a tap with a problem, the source let go
and chosen again, one ask the app fails to answer, heard and held past the slow interval,
a problem given after sound was heard, a bridge without the member, a member that answers
null). 59 of 59; with `--break` (a bridge that cannot be asked) 39 of 59, the twenty lines
that need an answer red.

**What the check review found.** One check-skeptic pass over the three new harnesses found
eight ways they could pass on less than they claimed, and one fault in the code. Second
song: the paused line passed with no reading at all, the road control did not count
destinations, the resume was never exercised (Chromium's context runs from the start) and
there was no `--break`; it now reads on a third road whose context is suspended, counts one
source and a destination per file, and has a `--break` that is red on the lines the fix
owns. MIDI ports: nothing read where the lights were sent, the "once" line could pass on a
store that was never settled, and the control could pass with the lights going to the wrong
port; the made ports now count what is sent to them. System sound: nothing held the heard
case past the slow interval, so a watcher that stopped for good at its first heard sample
passed; it is now held twelve and a half seconds with the app still asked once or twice,
and a problem given afterwards must show. The fault: one ask the app failed to answer took
a true notice down and ended the watching until the source was chosen again. Before, with
the new lines: 51 of 59, the notice gone 2.1 s after the failed ask and the app asked once
more in 12.5 s, never again. After: 59 of 59, the notice held and the app asked again ten
seconds on.

`npm run macshell -- --core` was run whole in a cloud session with a Swift toolchain unpacked
beside it: 142 of 142, the bridge's parity lines among them (18 members in Electron's, 17 in
the native one with NDI owed, nothing in the native bridge Electron's lacks) and the calls
line now carrying `system-audio-stats`. `ShowHost.swift`'s new case is compiled by the pull
request's native Mac job when it packs the app; nothing has run it or the new part 3 line
(`scripts/macshell-host.mjs`: the page's own question answered with the tap's count while a
tone plays), which is a Mac's.

## Found
- **14s-2** (S, shipped 2026-12-19): **The second song is heard where there is no
  `captureStream`.** The file road's `MediaStreamDestination` is made again when its track
  has ended, so a set played from files is heard past its first song in WebKit (the native
  app, Safari, an iPhone). `npm run secondsong`. Gate A row 14; the native app's own reading
  is `docs/plan/needs/14s-2-mac.md`.
- **13-native-3a-2** (S, open): **The notice on a phone that is a remote.** A phone driving
  the Mac's show reads the display's state, not its own ear, so it does not yet say that the
  Mac's System audio has heard nothing. The display's count would ride in the remote
  snapshot.
- **13-native-3a-3** (S, open): **A button on the notice that opens the settings pane.** The
  notice names the pane (Privacy & Security, System Audio Recording Only) in words. A bridge
  member that opens it would save the hunt; whether a refused tap needs the source chosen
  again after the switch is turned on is part of the Mac reading in
  `docs/plan/needs/13-native-3a-mac.md`.
- **13-native-3d-2** (S, open): **A store that holds ids only.** A performer whose saved
  choice predates this change has no name beside the id, so the native app cannot find it:
  the name is written the first time the Electron app runs a build with this change with
  the controller plugged in. If the hand-over (rows 9, 29, 30) carries a store that old, the
  pickers read "none" and say nothing; the hand-over could say which choice it could not
  carry.

## Notes
- **14s**: its second-song half shipped as 14s-2 for every engine without `captureStream`.
  Song ID's leaked AudioContexts are untouched and still open.
- **13-native-3a**: the page side and the bridge member are in; the reading with the app
  truly refused is a Mac's (`docs/plan/needs/13-native-3a-mac.md`). An ask the
  app fails to answer leaves the page as it is and is asked again ten seconds on; an answer
  of nothing (the Electron app) ends the asking.
- **13-native-3d**: found by name in whichever app opens second, not only at the hand-over.
  The reading with a real controller across the two apps is a Mac's
  (`docs/plan/needs/13-native-3d-mac.md`) and comes after the hand-over rows.
