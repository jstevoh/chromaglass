# 57-32g: air you can see from a chair
Ships: 57-32g

The owner, 2026-12-27, on the films of 57-32: "Honestly, I can barely tell the difference. Make it a bigger change".
57-32 changed where the air goes, not how hard it blows, and the lab says why nobody could see it: at the drop on Comet
River the breath moved a fifth of the picture's liquid faster than 20 mm/s, and a snare's puff a spot a sixteenth of
the dish across. So the air is now harder, wider, and at the drop it is a front that crosses the whole dish.

- **Harder.** A Blow cord's full depth is 56 m/s where it was 35 (`PUFF_FULL`, src/lib/areaBreath.ts), which is 2.56
  times the drag on the liquid. Comet River and Solar Flare blow at 45 m/s for 28, Oil & Water and Fizz at 28 for 17,
  Aurora Borealis at 24 for 15, and Comet River and Aurora Borealis hold each puff longer. The dent under the air is no
  deeper for it: past four times a firm breath the air lands flatter (57-20b), so the push into the film stays 11.5 Pa.
- **Wider, by what the song is doing.** A look's own snare is blown from the lips (1.2 straws). A build opens the
  mouth as it climbs, to two straws on its last gust, four times the liquid under it. A cord patched by hand keeps the
  straw it had.
- **The drop is a front.** It was a spot of air swept over the middle. Now the mouth stands out by the dish's rim,
  blows one way, down the throw, for the whole bar, and is carried along the rim across the dish's width, as a card
  is fanned across a table.
- **Held where they were:** Roy, Embers, Edge Light, Louche and Night Sea (its air came with 57-31g while this waited: 0.15 to 0.09, 5.0 m/s for 5.25) keep the air speed they had (their rows are rescaled),
  each for a reason in its comment. Nothing to set, so the phone has all of it too.

| the drop on Comet River, in the lab (128 cells, the club song's drop bar) | mean speed | faster than 20 mm/s | moving one way together | colour kept |
|---|---|---|---|---|
| before (57-32) | 16 mm/s | 19% of the picture | 50% | 100% |
| the trial that filmed well: a spot, 1.8 straws wide, at this strength | 80 | 58% | 65 to 70% | 84% |
| a front three straws wide | 197 | | 94% | 38% |
| three straws at half the drag | 98 | 72% | 93% | 80% |
| two straws | 116 | 93% | 84% | 77% |
| **shipped: 1.8 straws** | 100 | 91% | 81% | 85% |

The build's last gust, two straws wide at full strength: 54 mm/s mean and 52% of the picture over 20 mm/s, where it
was 7 mm/s and 5%, with 99% of the colour kept.

**Why the front is no wider.** The first build blew it three straws wide, and it emptied the dish: colour carried to
the rim is lost there (57-32h), 62% of it in one bar. Width was traded against that loss until it matched the trial's,
whose film kept its colour.

**Roy.** Its test puff is turned outward from 0.63 of the radius, and at the new strength `npm run airbeat` went red
on it: 27% of the colour in its lee gone in one snare, all of it at the rim. Its row went from 0.5 to 0.31, the 21 m/s
it had, and the line is green on the same bar.

| checks | |
|---|---|
| `npm run airbeat`, three new lines | the snare 1.20 straws wide, the build's last beats 2.00, a hand's cord 1 to 1 over 3,807 frames; the front 1.80 straws wide, 0.78 of the radius out, its way within 0.0 degrees for 0.87 s, carried 0.70 of the radius across |
| `npm run blowrange`, one new line | passing the cells off a jet's side changes nothing laid: 0 values differ over 194,674 cells, at one straw and at two; 6.6 and 10.6 ms a step on a 1024 grid |
| `npm run airdent` | its line "the depth the push can hold" had 9 degrees written in; it now asks the slant the puff lands at, which is the same number at or under four firm breaths. Comet River's puff went past that, and the line asked 1.596 mm of a dent held at 0.394 mm |
A review of those lines (2027-01-01) found eight holes, and one of them was the product's. The new lines were read on
a dish nobody rocked, which was the whole picture, against the product's own constants: three broken products passed
them all (the gusts and the front one straw wide whenever the dish is rocked, the mouth not carried when it is rocked,
a front that follows the lean all bar and turns right round mid-drop). And in the picture the show draws the front did
not stand where the bare dish put it. A puff's place and its way are each squeezed to the picture by themselves, and on
a 16:9 wall or a phone held upright that parted them: in six of twenty-four drops (three songs, rocked, swayed, swirled
and still) the mouth began level with the middle of the picture or as far as 0.21 of its half downwind, so the upwind
half of the wall had no air for the front's hardest half second. `puffAt` now places a front by what the wall shows:
never less than 0.14 of the picture's half upwind over the same drops. The lines:

| checks, after the review | |
|---|---|
| `npm run airbeat`, five lines more (scripts/airbeatFront.mjs) | rocked, swayed and still: a snare 1.20 straws, the build's fifth bar 1.20 to 1.29 and its last beats 2.00, the front 1.80, with the numbers written in; a snare cord patched by hand 1 straw over 1,817 frames; the front's way within 0.0 degrees, carried 0.70 of the radius across, over two songs; on a wall and a phone never less than 0.14 of the picture's half upwind and carried 0.27 of its half across at the least, over twelve drops. Seven broken products, each red on one of them |
| `npm run airdent` | the held depth's angle is worked out by hand (asked of the product's own law, a wrong law passed at 0.084 mm); 70 m/s joins 28, 35 and 56 in the push line (11.5 Pa at each); a new line for 56 and 70 m/s, 0.300 and 0.222 mm to a puff's 0.623; and the lab's "drop's breath" is a quarter faster than the puff again (56 m/s), where the harder puff had left it softer than the puff (35 to 45). Its control, the old bowl laid in the lab, read red under the 45 m/s puff (100% darker, 2.8 times as long as wide, on a line that runs on main only) and is laid at the 28 m/s the fault was seen at |

## Found
- **57-32g** (M): the air of 57-32 could barely be seen. Harder, wider, and a front at the drop (this entry).
- **57-32h** (M, new): colour carried to the dish's rim is lost there. None is found past the rim and the total falls:
  Roy's outward puff at 34 m/s lost 27% of the colour in its lee in one snare, and the drop's front loses 15% on Comet
  River in one bar. It is what limits how hard and how long air may blow one way; a rim the liquid piles against and
  runs back from would let the front be wider.
- **57-32i** (S, new): at the drop about eight tenths of the picture's liquid moves one way for a second. It is the
  liquid and not the frame (`npm run steadycam` reads the frame), but the owner's rule is about what the eye takes for
  the whole picture moving, so it wants his own judgement on the film (docs/plan/needs/57-32i-drop-front-comfort.md).
- **57-32j** (S, new): a build's gusts alternate sides with the lean. Wide and hard, they may read as a shake and not
  as gusts; if the film says so, blow a build's gusts from one side and let only the last cross.
- **57-32k** (S, new): a Blow cord patched by hand blows 1.6 times as fast at the same depth as it did. No look ships
  one, but a saved show with one keeps its depth and so blows harder. Said here so nobody hunts for it; a show's
  saved depth could be rescaled on load.

## Notes
- **57-32**: its films showed where the air goes and not that it blows. This is the strength it lacked.
