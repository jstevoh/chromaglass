# 59-38: a palm on the clap in Galaxy and Stardust Collapse, and a measure of what a hit moves

Ships: none

The owner, judging round four (59-15): Galaxy against Stardust Collapse, "To fit the music better
there needs to be move movement on the clap"; Saffron Lace, "A little more movement on the beat".
This PR is the clap. Saffron Lace's beat is 59-38c below, and 59-38 stays open for it.

What was wrong. Neither Galaxy nor Stardust Collapse had a cord on the snare (16 of the 69 looks
had none), and what most looks carry there (the snare on Vorticity, the kick on Plate Pressure)
moves nothing a film shows. A second Press cord did not show either: the glass took one hand a
step, the deepest, and in a loud bar the bass's palm is the deepest, so a palm on the clap did
nothing while the bass's was down. Filmed that way, Galaxy's clap over its beat went from 1.01
only to 1.27.

What changed.
- `lib/areaCords.ts` `lay`: Press cords on one spot (the same middle and the same width) are two
  pushes on one glass and their depths are summed, up to `PRESS_MAX`; the gap's own squeeze-film
  law (`stampedDepth`, wgsl/fluid/gap.ts) closes the sum, counted once. One cord alone lays its own
  depth as before, and cords in different places are still one hand, the deepest (38x-3 stands for
  those). The same rule reaches a look change between other looks: where one look's palm is gated on
  the kick and the other's follows the bass (698 of 4,422 ordered pairs), the fade lays both on one
  spot, and they now hold the glass through the fade as either look does (Classic to Comet, both
  0.0040 alone: 0.0040 at the middle of the fade, where the deeper alone let it up to 0.0020).
- `presetsBeat.ts` `CLAP_PRESS`: Galaxy and Stardust Collapse carry a palm on the snare at the
  bass palm's own spot: depth 0.6 (the most `npm run desk`'s fade bar lets a look's own cord
  have), down in 0.02 s, up over 0.12 s. A paddle on the snare broke Galaxy's spiral into strands,
  a slug of dye laid blobs and moved nothing, and a palm that came down somewhere new each time
  left a seam; each was filmed whole in the Mac app before this was chosen.
- Howlround and Scan Relief are laid over Galaxy and leave the palm out (`VIDEO_LOOKS[].without`,
  which now spares the music's hands and takes out only the house look's own cords). It would be
  Howlround's fourth fast cord (`npm run soundpatch`), round five rated both as they are, and
  neither has a film with it: a look takes the palm where its own film shows the clap and the
  look is still itself.
- `npm run beatlock -- films…` (57-4): how far a film's picture is carried in the 0.2 s after each
  beat and each clap against the 0.1 s before it. The slide is solved per 17-pixel window with
  brightness let go, so a lamp flash, a blink or new dye landing is not read as movement, and each
  number says what share of the change a hit makes is a slide. A black, flat or silent film is
  refused. Fifteen known-answer lines on films it draws (`npm run beatlock`, about a minute).
- `npm run appfilm` jobs take `cords`, `pull` and `set`, so a change is filmed before it is
  written, and a before and an after come from one build.

What it measured on the corrected build of the Mac app on the MacBook Pro, the whole song each,
before and after from one build. On a song with a kick on every beat and a snare on two and four:

| | after a clap against just before it | the clap over the plain beat | of what the clap changes, a slide |
|---|---|---|---|
| Galaxy | 1.42x to 3.64x | 1.02 to 2.50 | 41% to 84% |
| Stardust Collapse | 1.24x to 2.29x | 1.02 to 1.86 | 73% to 89% |

The plain beat is as it was (Galaxy 1.39x and 1.46x, Stardust Collapse 1.21x and 1.23x). On the
syncopated song (drop.wav) a clap goes 1.37x to 3.22x in Galaxy and 1.09x to 1.81x in Stardust
Collapse; there the plain beat's number rises too (1.02x to 1.63x), because a clap lands inside
a beat's 0.2 s window: the beats with no clap that soon after read 1.21x before and 1.26x after.
Both looks are still themselves at 10, 25 and 36 s: no seam. Galaxy has a white puff left of the
middle at 25 s on the backbeat song that the before lacks, broken into wisps by 36 s. `npm run musiccords` 10
(the clap's palm: 23 lines) holds the palm's place, its depth alone, two and three palms on one
spot against the film's floor in either list order, palms in two places, and the gate's timing
against the snare.

## Found
- **59-38a** (S, shipped here): Galaxy and Stardust Collapse carry a palm on the clap.
- **59-38b** (S, shipped here): Press cords on one spot add their pushes.
- **59-38c** (M, open): Saffron Lace's beat. Its hands all act in its small soap pool, and a wide
  press (depth 0.5 and up at 0.8 of the plate) wipes the lace to flat yellow, so the answer is not
  the clap's palm made wider. What its hits change now is 24 to 29% a slide: new dye landing, not
  liquid moving. Eighteen ways are listed to film on the MacBook Pro (soft and small kick palms in
  place of the bass's, Beat Squeeze, the kick on the glass, Plate Rock, Sound Drive). The kind and
  cut looks laid over Saffron Lace take whatever it gets.
- **59-38d** (M, open): the palm on the clap for the other looks. Forty-two films are listed (21
  looks, each without and with it) to say which looks it suits; a look gets it only where its
  film shows the clap and the look is still itself.
- **59-38e** (S, open): a palm deeper than 0.6 needs a dial of its own, as Kick Bloom is for the
  bloom, because a look's own cord may not pass 0.6 (`npm run desk`). Films at depth 1 and 2 and
  at twice the width are listed, to see whether a dial is worth making.
- **59-38f** (S, open): Howlround and Scan Relief with the palm, filmed, to say whether either
  should take it (Howlround in place of one of its three fast cords).
- **57-4a** (S, open): `beatlock` cannot follow a slide past 2 pixels a frame at 160 wide (it says
  how much of a film is past that); a coarse pass first would.
- **57-4b** (S, open): the bar grid reads the syncopated test song at about 143 beats a minute
  where it is 107, and in its first 3.5 s the ear calls beats that are not there and misses some
  kicks under a snare. `beatlock` reads the hits themselves, so it is not misled; anything that
  counts bars is.

## Notes
- **57-4**: `npm run beatlock` is in the repository, with its known answers. Still owed: a run on
  the MacBook Pro over the looks as shipped and a bar a look from its spread, and the measure as
  a read in reelreader (sent there as a gap).
- **38x-3**: palms on one spot now add; a look with presses in two places still has one hand.
- **59-38**: on the build after #2054 Galaxy's middle is black where the rated film had a dotted
  disc, in the before and the after alike; the thread that owns #2054 has it.
