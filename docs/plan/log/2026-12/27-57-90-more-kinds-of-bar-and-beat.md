# 57-90: more kinds of bar and beat, each with a known answer before it is built

Ships: 57-90

The owner, having seen the looks press on the heavy beat and answer on the off-beat (57-33, 57-34): "Let's expand the menu of music types and time signatures that we can detect and take advantage of."

The ear hears three beats or four, the one, and the half beat the low end lands hardest on. It does not hear a bar of five or seven, a beat split in three, a backbeat at half or twice the usual pace, a kick level on every beat, or more than one heavy place. This entry settles what is added, how each is heard, and the check each is built to. It builds none of them: the building goes to Antigravity one piece at a time, and each piece takes its group's name out of the check's owed list.

**The list is measures, not style names.** Telling styles apart by their drum pattern was tried in 57-33 and failed on recordings. What works is measuring one thing a hand can use. So the new reading (`GrooveNow`, `src/lib/groove.ts`) holds eight things, and each style a listener would name is a few of them together:

| Field | What it is | Styles it covers |
|---|---|---|
| `beats`, `groups` | the bar's length, and where it is stressed inside | five as three and two, seven as four and three, with three and four said when sure |
| `split`, `swing` | the beat in two or in three, and where the "and" falls | shuffle, swing, twelve-eight blues, six-eight |
| `feel` | the backbeat's pace against the beat | half-time (trap, dubstep), two-beat (polka, punk, bluegrass, ska) |
| `floor` | a kick as hard on every beat | house, disco, techno |
| `strikes` | every place the low end lands, heaviest first | tresillo (son, afrobeats, reggaeton's bass), one-drop |
| `phrase` | bars to the phrase | how long a hold after a drop lasts |

**Unsure is said, not guessed.** Every field is null by itself until it is heard, and null means "do as before". The check holds that three ways: a song with no beat must leave every field null, no song may be called something it is not for more than 2 % of its length, and a wrong answer may stand for no more than 5 %.

**The check**, `npm run groove`: nineteen made songs through the real analyser and bar grid. Fifteen are new (`scripts/groovesongs.mjs`, places in any fraction of a beat so a triplet has somewhere to fall) and four are borrowed from `scripts/rhythmstyles.mjs` for what must not be heard in them. Today: all 141 standing lines pass and 102 are owed, one or more in each of eleven groups. Three made ears show what the lines are worth: an ear told the truth passes all 220; an ear that says nothing fails all 101 answers and none of the 119 lines that ask for silence; an ear that always says "four, straight, backbeat on two and four" gets 31 answers wrong and is caught on all 15 unusual songs. One review of the check (a skeptic's pass, before the first push) found nine ways a lazy ear could have passed the first draft, and each is closed: every field a song makes plain is now asked of it, the fives and sevens come grouped both ways and are compared in order, a half-time song at 84 needs the answer "half" (the one at 140 is fairly counted at 70, where "even" is right), a phrase of eight comes with and without a level kick, "not level" has to be said and not only left unsaid, the strikes are asked of funk, half-time and the level kicks as well as the tresillo, a swing has to be within 0.03 (straight 0.5, the ride 0.6, a triplet 0.667, so no one number passes for two), and a mistyped `--only` stops the run.

**What was measured to choose the methods** (a scratch run on the same songs, numbers from what the ear already keeps):

- Five and seven show in the likeness of each beat to the ones before it, which three-or-four already uses. A bar of five is like itself 5 and 10 beats back (0.37, 0.42) and nowhere else (at most 0.09); seven at 7 back (0.38; at most 0.14 elsewhere); rock at 4, 8, 12 (0.16, 0.38, 0.22). Seven has one lag inside the twelve kept, so its ear wants fourteen.
- The beat in three shows where the high end rises inside the beat, folded into twelfths. Straight songs rise half way (17 to 23 % of all the rise) and not at a third or two thirds (under 5 %). A shuffle rises at two thirds (23 %) and not half way (0 %); twelve-eight at one third and two thirds (41 %, 16 %); a jazz ride's skip note falls between the seventh and eighth twelfth (0.61 of the beat, played at 0.62).
- The grid already finds the beat of eighteen of the nineteen songs for 100 % of their length, and on five and seven it says "Hearing the beat, not yet the bar", which is the right thing to say.

Domains: `src/lib` (new module, no caller yet), `scripts`. Phone: nothing is shown or changed yet; the Sound sheet's line is part of 57-95.

## Found

- **57-90** (M): the ear knows three or four beats and one heavy place, and nothing of five, seven, triplets, half-time, a level kick or a tresillo (the owner, 2026-12-27). Shipped here: the reading's shape (`Groove`, `GrooveNow`, always unsure), twelve made songs, and `npm run groove` with every group owed.
- **57-91** (M, open): **hear a bar of five and of seven, and their groups**, and say three and four when sure. From the likeness at 5 and 10 beats back, and 7 and 14 (keep fourteen), against four's, with a high mark so a song in four is never called five; the groups from where the kick and bass start again inside the bar. Groups `five`, `seven`, `three`, `four` of `npm run groove`. The fast five (172, counted at 86 because half its tempo is inside the range, so the bar is two and a half beats) is group `five-fast`: the high end rises as much half way through the beat as on it (38 % and 37 %), which a true 86 does not; it may stay owed with its numbers.
- **57-92** (M, open): **hear the beat in three, and the swing.** The high end's rise folded into twelfths of the beat: a third and two thirds against a half; `swing` is where the "and"'s rise is centred. Groups `split`, `swing`.
- **57-93** (M, open): **hear the backbeat's pace, a level kick, and every strike.** `feel` from how many beats apart the snare band repeats (one, two or four); `floor` from the kick's rise on every beat being level (within a quarter of each other) and present; `strikes` from the low end's fold the grid already keeps (`heft4`), every place over half the heaviest. Groups `feel`, `floor`, `strikes`.
- **57-94** (M, open): **hear the phrase's length**, from the twelve notes repeating every 4, 8 or 16 bars. Group `phrase`. Asked for by the drop moves: a hold lasts one phrase.
- **57-95** (M, open): **the looks use the bar's length.** `Groove` listens beside the grid in the engine; the grid's `beats` takes five and seven, so Sway and Swirl turn once a bar and the accent falls on the one and, lighter, on the second group's start; the phone's Sound sheet says "in five" or "in seven". Needs its check first (`docs/plan/needs/57-95-groove-uses-checks.md`).
- **57-96** (S, open): **the off-beat hand follows the swing.** `OffbeatEar` listens half way through the beat; on a shuffle the answer is two thirds of the way, so the hand is early or misses. Needs its check first (same file).
- **57-97** (M, open): **the slow hands follow the backbeat, and a level kick and a tresillo get their own press.** Plate Rock and a drop's hold go by `feel`; with `floor` every kick is pressed alike on purpose and the "and" breathes; with three strikes the press goes to each, the heaviest hardest. The drop moves read `feel`, `strikes`, `beats` and `phrase` (their thread's order of use), and fall back to their fixed bars while a field is null, so nothing of theirs waits. Needs its check first (same file).
- **57-98** (M, open): not listened for yet. Fast uneven bars counted in eighths (7/8 as two, two and three; aksak), whose beats are not one length; a clave's two-bar pattern; a tresillo at twice the speed (three, three and two sixteenths over half a bar, the dembow), whose made song is 57-36's.
- **57-99** (M, open): score the new fields on recordings. The private sets of 57-33 have 4 recordings and 2 drummer takes in five, 4 takes in six-eight and none in seven, and their scorer knows three and four only; the genre marks (blues and jazz against disco and metal) can score `split` and `floor`. Split the clips in two before tuning: 57-33's constants were chosen looking at every clip.
- **57-100** (S, open): a drop that comes out of a silence or a fill (the last beat or bar before it empty of low end) wants its throw exactly on the one, where being late shows most; `SongShape` does not say which kind of drop it was. Asked for by the drop moves.

## Notes

- **57-36**: its six made songs (5/4, 7/8, samba, dembow, drum and bass, a slow six-eight) are rows of `scripts/rhythmstyles.mjs` for `npm run barweight`, which asks where the press lands. They stay as they are: `npm run groove` has its own songs in its own file, so the two do not collide, and 57-91 is what makes a row of five pass there.
