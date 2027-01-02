# A Go that lands on the music: the bar, a count of bars, or the song's next section

Ships: 10-go (the Go that lands; its T-bar is 10-go-t, below)

Asked by the owner for live shows: a new look should arrive right on the bar or the chorus. Until now Go started its fade on the frame it was pressed, so a change landed wherever the hand happened to fall, and the only way to hit the one was to feel it and press early by the right amount.

**What it is.** A room setting, **Go On** (`goOn`: Now, Bar, 4, 8, 16, Section; default Now, which is the old Go and takes none of the new code). With anything else, Go arms the look and `GoLander` (`src/lib/goOnMusic.ts`) watches the ear (`songShape()`: the bar grid and the song's shape) until the moment comes, then sends the look through the same `sendLook` as ever, with the fade rounded to whole bars (or beats, when shorter than a bar). It is under Fade in the Perform desk's cue footer and the phone's desk; on the phone a hold on Go lands that one change on the next bar whatever the setting. While a look waits a ring fills toward the landing and the button reads Go now: a second Go sends it at once, Back calls it off. After a landing the desk says for four seconds how it landed (on the one, on a strong beat, on the beat, with the song), which is 54's "mark on the desk when the clock helped". Only Go waits: Send now, set list rows, sequences and Auto-advance are untouched. `landLook(look, seconds, on?)` is exported from `useLookFades` for the shuffle (its thread decides that a change is due and which look; this decides the moment).

**Honest about what the ear knows.** When the ear has the beat but not the bar's count, the landing falls back to the strong beat of four, then to any beat, and says so. With no tempo inside 300 ms of the press, or if the readings stall for 2 s, the look goes at once and nothing is claimed. A section is either a drop, taken on its beat, or any other turn, taken on the first bar line after the ear hears it.

**Measured** (`npm run goland`, 35 lines, the real `BarGrid` and `SongShape` on four made songs at 60 frames a second, the waiting Go played on a show clock offset from the ear's and 1 to 6 ms late each frame): on the bar, 20 of 20 within a frame (16.7 ms) of the grid's one, worst 6.2 ms with fresh answers (−4.3 to 6.2) and worst 11.6 ms with answers one ask old, which is what a plate in a worker gives (0.4 to 11.6). In 4, 8 and 16 bars lands on the fourth, eighth and sixteenth line, six of six each, worst 4.3 ms. At the next section, 15 of 15 within a bar of the ear's section, 12 of 12 that were not drops within a frame of a bar line. The default is the old Go (the check reads the hook's source for the early return). First cut of the timer (2 ms early, asking every 100 ms near the landing): −0.3 to 6.2 ms direct but 4.4 to 15.6 ms through the worker, 1.1 ms inside the bar; asking every 4 ms inside the last quarter second and allowing 6 ms early gave the figures above.

## Found

- **10-go-t: the T-bar.** The other half of 10-go, a hand fade between the plate and the armed look with soft takeover (desk fader, phone slider, a MIDI fader), is not in this PR. It is the owner's "you can fade it by hand" and wants building next; it meets `sendLook`'s ride the same way `landLook` does.
- **10-go-a: Go On from a controller.** A pad that always lands on the bar, and a pad or knob that steps Go On itself, are left out because `src/lib/midi.ts` is 137 bytes under the 100 KB ceiling and a new action or setting row does not fit. The Go pad already follows Go On, so a show is played from the controller once the choice is made on the desk or the phone. Wants midi.ts split first (a pure move).
- **10-go-b: Section lands as late as the ear hears.** On the made songs the ear names a breakdown about 5 s after the song's own section starts (a drop at once). So "at the next section" is right for a drop and a bar or two late for a verse. Wants a quicker section ear, or a look-ahead from the song's form once it has repeated.
- **10-go-c: the landing on a real plate is unmeasured** (`docs/plan/needs/10-go-landing-on-a-real-plate.md`): the ear's own one sits a median 16 to 24 ms from the true downbeat on the made songs, worst 37 ms.
- **10-go-d:** clear the cue while a look waits and the desk's Go button greys out though the look still lands; Space and the pad still send it now. Small.
- **10-go-e: set lists and sequences could land on the bar too** (a row's own Go On), once the owner has tried the Go.
- `src/types.ts` is at 98.4 KB of 100 and `src/App.tsx` about 1 KB under its ceiling: the next setting wants types split first.

## Notes

- 10-go: its pass lines are held by `goland` except "a T-bar" (10-go-t) and the worker plate for real (10-go-c).
- 54 (gig instrument), "a mark on the desk when the clock helped": shipped here as the Landed line.
- 57-95 (looks follow the bar's length): the lander counts the grid's own lines, so a bar of three or five lands on its one without knowing the meter.
