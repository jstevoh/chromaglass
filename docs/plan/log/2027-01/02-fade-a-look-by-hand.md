# A look faded in by hand: a bar on the desk, the phone and a MIDI fader

Ships: 10-go-t

Asked by the owner for live shows: a new look should arrive on the music, "and you can fade it by hand". The landing was 10-go; this is the hand.

**What it is.** A bar under Go On in the cue footer, and in the same place on the phone, and **Look Fade** in MIDI learn. The left end is the look playing, the right end the look armed, and the plate is wherever the handle is, for as long as it is left there. All the way in, the look is live as after a Go. Back to the left, the look that was playing is there again and the other is still armed. Go finishes it from where it stands in what is left of Fade, and Back takes it out.

**How.** The settings go through the same `lookFadeStep` and the same overlay a Go's fade uses, at the bar's place instead of a timer's. The dye could not: a Go's handover adopts the new look at its first instant and only goes forward. So the plate has a word of its own, `handBlend`, and a step (`src/engine/frame/stepHandFade.ts`) that thins what is in the dish and lays one look or the other in its place, whichever way the bar went, always to one plate's worth of dye. The plate walks after the hand with a tenth of a second's lag, and while a fader has just taken hold no faster than 1.3% of the bar a tick.

**Measured** (`npm run handfade`, in node, about 8 s, the real hooks, acts and step):

- *Nobody touches it.* A night of Gos, Backs, a stacked look, a mash-up and rolls says 0 of its 35 words to the plate about a hand; against a checkout of main without the bar, 0 of 996 frames and 0 of 35 words differ, on both of the ways a fade is written. The shows planned for this month run on this code.
- *Taking over.* 45 takeovers, from up to 3% away and thrown right across the bar: worst step 1.30% of the bar and 1.95% of any of 86 dials. The pass was 2%. Before the limit held until the plate had caught up, a thrown fader stepped 9.94% and 13.34%.
- *Out and back* to 8, 45, 60 and 97%: 103 to 108 settings moved, 0 left off, 1.000 plates' worth of dye throughout, 0 to 2% of the new look's dye left, the look still armed.
- *Resting on the middle:* 0 changes of side or plate count in ten seconds of a trembling hand, and 0 words to the plate in three seconds of a still one.
- *Go from 40%:* 1217 ms of a 2000 ms fade, never backwards, and the same 487 settings a Go lands on.
- *On the phone* (`npm run phone`, 505 of 505): a real finger that comes down in the middle of the bar and goes 0.4 of its length brings the look to 0.4, not to where it came down; it stays there; back 0.2 reads 0.2; a second finger dragged across it does not move it; Go finishes it.

**What the review before the push found,** all of it once the bar is used and none of it in a show that leaves it alone. Each is fixed, and each has a line in the check that fails without its fix:

- A look laid at once (the library, the remote, a MIDI pad) with the bar part way was overwritten by the blend it replaced: 114 of 487 settings, now 0.
- A brush of the bar, one MIDI step, counted as a look in the hand: the next Go sent the brushed look and not the armed one, Back was spent on it, Shuffle stopped and a Go waiting for the music was called off. Under 5% the bar is nobody's now.
- Preview, with a wall up, stepped the wall by the whole blend going in (98 dials) and coming out (99); now 0 and 0.
- A second finger on the bar threw the look by the distance between the two.
- A pull begun before the last Go had finished jumped to the finger, 6.80% of the bar in a tick; now 1.30%.
- New was undone by a parked bar, and by a Go waiting for the music (10-go-d, closed here).
- Ferrofluid poured while the bar stood part way did not show.
- With Decks on and the front plate dark the bar faded a dish nobody could see; it is grey there and says why.

**A shortcut, said plainly.** A real pair of projectors dissolves by dimming one lamp as the other comes up, each over its own dish, and both dishes go on living. This is one dish whose dye is thinned and laid, so coming back brings the old look and not the picture that was on the glass. 10-go-t-1 is the real thing.

## Found

- **10-go-t-1: a true dissolve between two dishes.** The hand, and Go too, could fade the light of two solvers, each with its own dye, as two projectors do; then coming back is the very picture that was left. It costs a second whole plate for as long as the bar is off its ends, so it wants a reading of the frame time on the show machine first. Decks (51c) already does it where there are two projectors on the wall.
- **10-go-t-2: a second plate's own old dye does not come back.** Past the middle a second plate's old dye goes as the new look's comes, and there is no seed kept to lay it again, so out past the middle and back leaves that plate emptier until the look pours.
- **10-go-t-3: Decks and Focus Dissolve do not ride on the hand.** With either on, Go uses them and the bar fades the front plate in the plain way, and is shut while that plate is the dark one. The bar would suit both better than a timer does.
- **10-go-t-4: the phone remote has no bar.** A phone that plays its own plate has it; a phone steering another screen has Go and Back only. It wants a value in `lib/remoteProtocol.ts`, sent no oftener than a fader's, and `RemoteControl.tsx` is at its size ceiling.
- **10-go-t-5: a stacked look's back plate crosses in two seconds of its own** when the hand passes the middle, however slowly the hand goes.
- **10-go-t-6: on a real plate it is unfilmed** (`docs/plan/needs/10-go-t-hand-fade-on-a-real-plate.md`).

## Notes

- **10-go-a**: `src/lib/midi.ts` now has one byte left under its ceiling (102,399 of 102,400), so the next controller action of any kind wants it split first, a pure move.
- **10-mash-3**: its two MIDI actions go in that same file, so that split comes before it.
