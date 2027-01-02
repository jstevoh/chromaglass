import type { Preset } from './presets';
import { kickSqueeze, PRESS_ATTACK_S, withMusicHand } from './lib/musicCords';
import type { AudioFeature, SceneMapping, VisualizerSettings } from './types';
import { STACK_BASE } from './presetsStacked';
import { KIND_BASE, KIND_LOOKS } from './presetsKinds';
import { VIDEO_BASE } from './presetsVideo';

/*
  The looks that ride the beat (PLAN 57-2 to 57-4, 2026-12-10).

  What was reported. The reel "Ways the music moves the liquid" (PLAN 34a-9)
  filmed ten hands a projectionist used on a real liquid light show, each wired
  to the beat, and read how tightly each look's motion locked to the kicks.
  Seven looks shipped with Sound Drive at 0, so none of the music's hands
  played on them (Classic, Lava Lamp, both foams and three of the moiré
  pack's), and five hands read clearly on the beat: the clock glass squeezed
  on the kick (Splodascope), the dish shaken on the kick so standing waves rise
  and fall (Night Sea), the lamp flicked on the snare (Cyberpunk Neon), a
  paddle folding the liquid on the kick (Acid Trip), and drops on the kick.
  Acid Trip's paddle waits for a music role of its own (PLAN 57-5): a paddle
  on the whole plate that is not one of the music's hands is a hand no one can
  find on the desk (`npm run musiccords` 2).

  What is here, laid in two halves around the music's hands
  (presetsLay.ts): `prepBeatLooks` before them, `finishBeatLooks` after.

  The silent looks get the squeeze and nothing else. Each went silent because
  the music's pours flooded or tore what the look is (Classic's oil cells,
  Foam Cells' and Foam Light's foam, Lava Lamp's wax, the moiré sheets' clear
  field), and Sound Drive was the only master that turned them all off at
  once. The press pours nothing: it is the palm on the cover glass, and the
  flow it makes is the squeeze film's, the liquid run out from under the glass
  as it comes down and drawn back as it lets up (lib/musicCords.ts). (Lava
  Lamp went back to silence on 2026-12-23, PLAN 59-37: Sound Drive brought
  the mids' stir and the drums' drops with the squeeze, and those tore its
  wax. Its kick is on the bulb, below.) Pressed
  on the kick, a foam's cells slide past each other where the glass bows
  (the T1 rearrangements a squeezed foam makes), the clock glass's oil cells
  spread and gather. So
  these looks are given Sound Drive (PRESS_ONLY, each look's own) and their
  press on the kick. The music's always-on pours (the stream on the mids, the
  swell on the energy: `POURS`) are taken out, since they feed dye between
  the beats and that is what flooded these looks. The kick's two droppers
  (the pulse and the bloom) stay, as every look has them, for a reason the
  desk measures: a change of look crosses each patch's depth over in a second
  (lib/lookFade.ts), and a look with no kick pour beside one with three (the
  bloom, the pulse and a bottle's dose, 1.45 of a depth) would turn the kick's
  pour up 0.07 a tick, past the 0.03 `npm run desk` holds a fade to. On the
  two foams, whose Kick Bloom is already 0 (47z-9: a dropper breaks the foam
  up within twenty seconds), the pulse rides Kick Bloom as well, so both kick
  droppers are laid and silent there and the dial brings them back. A
  performer who wants a pour on one turns it up on the desk, as on any look.
  Their stir cord is laid from the Sound Drive they now have, as every look's
  is (lib/stir.ts, one rule for every look).

  Two looks take the hand that read best on them, at the reel's own numbers
  where they held (MOVES-DONE.md of 2026-12-09). Splodascope took a third,
  its squeeze pressed harder (0.6), and gives it back (PLAN 57-14): the reel
  read the harder press on the kick's gate, and since 57-12 every look's press
  follows the bass's level, where 0.6 drowns its own beat. On the MacBook Pro
  (Raving Energy at 122 bpm, seed 1) Splodascope's beat lock was 0.08 at 0.6
  on the level and 0.23 at the 0.5 every look is laid with, its lock before
  57-1. Why the deeper level press loses the beat is not measured yet; the
  likely reading is that a press half again as deep holds the glass low
  through the bar, so less of its travel is left for the kicks.
    - Night Sea: the dish on its speaker shaken on the kick (Faraday's
      standing waves, lib/faraday.ts: a burst of drive past threshold grows
      them for the few cycles the gate is open, and the liquid's own damping
      lays them down when the kicks stop), with the bass's follow kept under
      it, and the waves' light at real water's (Strength 1). The reel laid
      the projector's throw at 6 so they bent light enough to read at a
      distance; the owner saw that as "a cross-hatch over the image"
      (2026-12-10): the solver steps the waves on the plate's square,
      wrapped, so the lattice that stands is one crystal over the whole
      picture, the same across the round dish and past its rim (the dish's
      wall is PLAN 48f-3, with the two tries of 2026-12-10), and at six
      times real water's bend it read as a screen laid over the liquid. At 1
      the beat lock measured 0.22 against 0.24 at 6 (MacBook Pro, Raving
      Energy, seed 1, PLAN 57-15): the kick lives in the shake, not the
      lens. The kick's shake is 0.6 g: at 30 Hz on this layer
      the threshold is 0.084 g and 0.63 g grows the waves 1.3 e-folds in the
      gate's quarter second (1.03 g: 2.3), so they build over two or three
      kicks and hold through a bar. 1 g read stronger on the reel, but no
      other look has a kick on Shake, and a change of look crosses the
      patch's depth over in a second (lib/lookFade.ts): 1 g would turn the
      shake 0.05 g a tick, past the 0.03 of a depth `npm run desk` holds a
      fade to.
    - Cyberpunk Neon: the lamp flicked on the snare (Hot-Spot, the lamp's
      lever, lib/projectorBank.ts's lamp: light, not motion; no frame moves),
      at 0.55, the most the one-second fade bar allows a cord no other look has.
*/

/** The music's always-on pours, which the silent looks do without. */
export const POURS: readonly string[] = ['stream', 'swell'];

/** The silent looks given the squeeze: their Sound Drive (the press's master). */
const PRESS_OWN: Readonly<Record<string, number>> = {
  classic: 0.5,
  'foam-cells': 0.35,
  'foam-light': 0.35,
  'moire-star': 0.5,
  'moire-waves': 0.5,
  'moire-tunnel': 0.35,
  // Its pours would sum its eight dyes to one brown (presetsTide.ts finishTidePool, which adds the rest of its hands).
  'tide-pool': 0.3,
};

/*
  A stacked look (presetsStacked.ts) plays its front plate's settings, hands
  and all, so it rides the beat as its front look does, and one in front of a
  look that is squeezed and pours nothing does the same. Named here by its own id, so every reader of PRESS_ONLY (the music's checks, Bass Boost)
  sees the stack as the look it is in front, not as a look with every pour.
  A video look (presetsVideo.ts) and a kind look (presetsKinds.ts) are their
  house look the same way.
*/
export const PRESS_ONLY: Readonly<Record<string, number>> = {
  ...PRESS_OWN,
  ...Object.fromEntries([...STACK_BASE, ...VIDEO_BASE, ...KIND_BASE].filter(([, front]) => PRESS_OWN[front] !== undefined).map(([id, front]) => [id, PRESS_OWN[front]])),
  // And the mandalas the music only presses (finishKindLooks), at the Sound Drive their house looks have.
  ...Object.fromEntries(KIND_LOOKS.filter(k => k.still && PRESS_OWN[k.from] === undefined).map(k => [k.id, 0.5])),
};

/*
  A gate on a hit, opening at once and let go over `release`. At once and not
  over the reel's 0.01 to 0.02 s: a speaker's drive and a lamp's lever answer
  within a frame. A bulb does not, so a cord on one names its own `attack`:
  the filament has to warm, and light that steps up between two frames over a
  whole wall is a flash (Lava Lamp, below).
*/
const onHit = (feature: 'kickHit' | 'snareHit' | 'hatsHit', setting: SceneMapping['setting'], depth: number, release: number, attack = 0): SceneMapping =>
  ({ source: 'hits', feature, setting, depth, mode: 'gate', threshold: 0.3, attack, release });

/**
 * How long a tungsten bulb's filament takes to follow its lever up, seconds: a
 * tenth to a quarter, by its size. The slow end, because a projector on a
 * 30 Hz link shows two of the plate's frames as one step: at 0.15 s that was a
 * step of 6.5% in the wall's mean light on a kick (2026-12-24).
 */
const FILAMENT_WARMS = 0.25;

interface BeatLook {
  /** Settings set on the look (the reel's patch, where it held). */
  set?: Partial<VisualizerSettings>;
  /** Color route override laid before musicCordsFor (34a-9i-6: walk all bottles instead of pinning timbre). */
  color?: AudioFeature;
  /** The press's depth (the music's hand, `withMusicHand`), where the look presses harder than laid. */
  press?: number;
  /** Cords added to the look's own. */
  add?: SceneMapping[];
  /** Cords taken out first (by setting and feature): the look's own where an added one replaces it, or the music's stir it does without (PLAN 34a-9i). */
  drop?: { setting: string; feature: string }[];
}

/*
  The music's stir traded for a stir on the kick (PLAN 34a-9i, 34a-9i-2, 34a-9i-6):
  the mids on Turbulence dropped, a hit's cord on Turbulence in its place.
  `KICK_STIR` stays ungated for the still mandalas (`finishKindLooks`,
  `npm run kindlooks`), while the fixed looks in `BEAT_LOOKS` use the gated
  `FIXED_KICK_STIR` (threshold 0.3, release 0.08 s): at 128 bpm (0.47 s/beat)
  an ungated 0.25 s tail stayed above zero on 87-88% of all frames, putting
  the stirring stick right back in the water between beats and collapsing hues
  over three minutes (Cyberpunk 28.5° → 3.3°, Acid Trip 77.6° → 14.4°, Macro
  Bead 76.6° → 18.6°).
*/
const MIDS_STIR = { setting: 'turbulenceScale', feature: 'mid' } as const;
const KICK_STIR: SceneMapping = { source: 'hits', feature: 'kickHit', setting: 'turbulenceScale', depth: 0.25 };
const FIXED_KICK_STIR: SceneMapping = onHit('kickHit', 'turbulenceScale', 0.18, 0.08);

/*
  The palm on the clap (PLAN 59-38, 2026-12-24).

  What was reported. The owner, judging Galaxy against Stardust Collapse to one
  song: "To fit the music better there needs to be move movement on the clap".
  Neither look had any cord on the snare (16 of the 69 looks did not), so the plate
  moved as much on a plain beat as on a clap: `npm run beatlock` reads the
  clap over the beat at 1.02 on Galaxy and 1.03 on Stardust Collapse.

  What was tried, each filmed whole in the Mac app to the same song. A paddle
  (Classic's hand on the snare) moves the most liquid and keeps it moving: big
  enough to see, it broke Galaxy's spiral into strands and left a scribble in
  Stardust's middle. A slug of dye let go on the clap laid blobs and straight
  seams and moved nothing more. A palm that came down somewhere else each time
  left a seam down Galaxy's disc, because the glass has one hand on it
  (lib/areaCords.ts) and a hand that jumps lets everything up in the old place
  at once. So this is the hand the look already has, the bass's palm at the
  middle and as wide (0.42), brought down once more on the clap: within 0.05 s
  as far as the clap was hard (0.02 until 59-57k: one frame took 83% of it and the
  picture jumped, musicCords.ts PRESS_ATTACK_S), and let up over 0.12 s once the hit has died
  away, so it is off the glass before the next beat.

  On the bass's own spot, because there the two palms are two pushes on one
  glass and their depths add (areaCords.ts `lay`). Until they did,
  the deeper palm was the hand and the other did nothing, and in a loud bar
  the bass's palm is the deeper: this same cord took Galaxy's clap over its
  beat from 1.01 only to 1.27.

  What it measured, before and after from one build, each film the whole song
  (a kick on every beat, a snare on two and four). After a clap against just
  before it, Galaxy is carried 1.42x -> 3.64x as far and Stardust Collapse
  1.24x -> 2.29x; the clap over the plain beat 1.02 -> 2.50 and 1.02 -> 1.86;
  the plain beat is as it was (1.39x and 1.46x, 1.21x and 1.23x). Of what the
  clap changes in the picture, 84% and 89% is the liquid sliding (outward from
  the palm's middle), where before it was 41% and 73%. Both looks are still
  themselves at 10, 25 and 36 s (Galaxy has a white puff left of the middle at
  25 s that the before lacks, broken into wisps by 36 s; no seam).

  On a song with claps off the beat (drop.wav) the beat's number rises too,
  because a clap that lands a sixteenth after a beat is inside the beat's 0.2 s
  window: of the beats with no clap that soon after, Galaxy reads 1.21x before
  and 1.26x after.

  0.6 is the most the one-second fade bar lets a look's own cord have
  (`npm run desk`). A cord following the snare's level in place of the gate
  read the same (2.96x and 2.14x), so it is the gate every other hit has.
*/
const CLAP_PRESS: SceneMapping = { ...onHit('snareHit', 'areaPress', 0.6, 0.12), attack: PRESS_ATTACK_S, size: 0.42, masters: ['audioImpact'] };

/*
  The breath on the snare (PLAN 57-20, 2026-12-27, lib/areaBreath.ts has the
  physics).

  Every look answered the drums by pressing the glass and pouring, so the looks
  here, whose answers were presses, pours and dials and no hand of their own,
  get a straw: a puff of air across the liquid on each snare, from where that
  beat stands round the dish (lib/airSong.ts, 57-31). The snare because the kick is taken on all of them (the pulse,
  the bloom, a dial), so the bar has two hands that do two different things.

  Each has its own breath. Comet River's is a firm gust across the stream, 28
  m/s with the look's Sound Drive. Aurora Borealis's is a sigh at half that
  speed, a little over a quarter of the drag, what stirs a curtain. Comet
  River's was a fifth weaker and half as long until filmed: the push was hard
  to find. Oil & Water and Roy came with the second film (57-31): the drop's
  long breath stretches Oil & Water's big drop into an S, and Roy's outlined
  shapes bend at each puff (the jump in motion at a snare 4.3% to 8.3% of the
  picture's width a second). Microscopic Chaos hides any puff behind what it already
  does (7.2% to 8.0% at a snare, 7.7% to 6.7% away from one) and has none.
  Solar Flare hides its snares too and keeps its straw for the drop, whose long
  breath bends the gold band at its edge into an S when the band lies in its
  way: seen in one of two takes, where none of three takes without air had it,
  and nothing lost in the other (brightness within 2%). On its snare a drop of soap (57-21), the same at twice the dose and a palm were filmed in
  its place, and a snare moved the picture no more than a moment without one in
  any of them (12.7% to 15.1% against 14.1% to 15.4%): the middle of its plate is
  one even red for most of a song, so there is no edge of color for a push to
  move. What would be seen on the snare there is light and not motion (57-31f).
  Splodascope had one too, until `npm run kindlooks` said what that
  meant: Bead Mandala is Splodascope through an eight-way mirror and takes its
  hands, and a mirror shows a puff off to one side eight times over, all
  blowing at the middle at once. Its own hand will be bubbles (57-25), and no
  look with a mirror has a straw. Each rides Sound Drive as every hand of
  the music's does, and none is past 0.6 of a depth, the most a cord no other
  look has may have (`npm run desk`). Solar Flare's blew outward at first, a
  depth of -0.6, and that bar said no: a fade from Comet River's takes the
  straw from half full one way to more than half the other in a second, 0.055
  of a depth a tick against 0.03, which is a hand jumping. So a look's straw
  blows in, and outward is there for whoever turns the depth below nothing.

  Harder, 57-32g. The owner, shown these with the air aimed by the rocking
  beside the same looks without: "Honestly, I can barely tell the difference.
  Make it a bigger change". A full depth went from 35 m/s to 56
  (areaBreath.ts `PUFF_FULL`), so the rows that kept their number blow 1.6
  times as fast and drag two and a half times as hard: Comet River and Solar
  Flare 45 m/s where they were 28, Oil & Water and Fizz 28 for 17, Aurora
  Borealis 24 for 15, and Comet River and Aurora Borealis let go more slowly.
  Roy's row came down to hold its 21 m/s: turned outward at 34, as
  `npm run airbeat` turns it, its puff carried the colour in its lee to the
  dish's rim, where the solver loses it (27% of it in one snare, 57-32h), and
  at 21 it stops short and none is lost. The other rows blow in, across the
  middle, where Comet River's at 45 loses none.
*/
const puff = (depth: number, release: number, size: number): SceneMapping =>
  ({ ...onHit('snareHit', 'areaBlow', depth, release), attack: PRESS_ATTACK_S, size, masters: ['audioImpact'], role: 'blow' });

/*
  The air stone on the hats (PLAN 57-25, lib/airStone.ts has the physics).

  The three here are dishes of round things, and none of them had a hand on
  the hats that moves anything: Foam Cells is a crowd of oil cells, Splodascope
  round splodges, Clock Glass a slow dish of oil over water. So each gets a
  stone in the dish and the hats on its valve: a few balls under a millimetre
  from one place, carried off in a line by whatever the liquid is doing, and
  gone back into it some ten seconds later. The hats because the kick and the bass
  are taken on all three, and because they are the one drum that comes often
  enough to make a stream rather than an event.

  They differ in where the stone lies and how far its valve opens: half way
  out in Foam Cells, nearer in on Splodascope, and close to the middle of Clock
  Glass, whose Sound Drive is twice Foam Cells's and so needs the least. None
  is past 0.6 of a depth, the most a cord no other look has may have (`npm run
  desk`), and each rides Sound Drive as every hand of the music's does.

  Splodascope lends its hands to Bead Mandala, which shows this eight times
  round. That is why it has no straw (above), and it is no trouble here: a
  puff is one blow at the middle, and eight at once are a pattern no dish
  makes, where eight thin streams are only what a mirror does to a stream.
  Broken Signal is made from it too and is a clean plate, so it has none
  (presetsVideo.ts).
*/
const stone = (depth: number, size: number): SceneMapping =>
  ({ ...onHit('hatsHit', 'areaStone', depth, 0.12), size, masters: ['audioImpact'], role: 'stone' });

/*
  A held note's draught (PLAN 57-31, 57-28): the straw with no drum on it.

  A singer or a synth holds a note, and somebody at the dish breathes out for
  as long as it lasts, the straw walked slowly round. `held` (lib/hitSource.ts)
  has its own rise and fall, a third of a second before it begins and half a
  second to let go, so the cord has no attack and no release: either of those
  is a gate (areaCords.ts `gated`), and a gate made of this rise a run of
  strikes, the straw thrown round the rim in a second and then stopped
  (`npm run airbeat` found that). For a slow look whose drums have hands enough
  and where a gust on every snare would be somebody else's dish.

  Louche alone, of three that were filmed on a real GPU (2026-12-27). Its
  ribbons fold while the note holds and settle in the gap after it, the
  picture's motion 1.9% of its width a second without the air and 3.8% with it.
  Classical Vibe moves 11.8% by itself and moved 11.8% with a breath of 9 m/s on
  it. Night Sea went from 0.9% to 23.8%, a slow blue swirl turned into
  flickering stripes within ten seconds that stayed when the note ended, and
  had no air until what the wind did to it was known (57-31g). It was not the
  wind. The look is water with Turbulence up, and on that morning's build a
  flow that fast fed itself: the solve that closes the momentum carry on the
  dish lagged behind it (PLAN 62-2f, gpu/fluid/carryClose.ts, mended the same
  afternoon for Embers). Run again in the lab at the look's own numbers, four
  seconds of that breath: on the old solve the water's speed went from 32
  cells a second to 67 under the air and was 88 a second after it stopped,
  combed from cell to cell; on the mended one it holds 18.7 and is down to 1.6
  a second after (`npm run nightair`, which keeps it so). At 0.15 it was
  smooth on the old build too, and that is the breath a night look wants: a
  third of the speed of the one that was filmed, a ninth of its push.

  Louche's 0.22 is the 0.35 it was filmed at, and Night Sea's 0.09 the 0.15
  in the paragraph above (5.0 m/s for its 5.25): a full depth is faster since
  57-32g (areaBreath.ts `PUFF_FULL`, 2.5 firm breaths to 4), and a breath held
  for a whole note was not what the owner asked to be bigger. Left at 0.15
  Night Sea's would have been 8.4 m/s, which nobody has filmed.
*/
const draught = (depth: number): SceneMapping =>
  ({ source: 'hits', feature: 'held', setting: 'areaBlow', depth, size: 1, masters: ['audioImpact'], role: 'blow' });

export const BEAT_LOOKS: Readonly<Record<string, BeatLook>> = {
  'night-sea': {
    drop: [{ setting: 'faraday', feature: 'bass' }],
    add: [onHit('kickHit', 'faraday', 0.6, 0.25), { source: 'sound', feature: 'bass', setting: 'faraday', depth: 0.1 }, draught(0.09)],
  },
  /*
    The snare's lamp in place of its hats on Beads, so it keeps three answers
    to the drums (`npm run soundpatch` 2, PLAN 28i-3b). And no music stir
    (PLAN 34a-9i): its five neons are dyes in one water, and the sound's mids
    on Turbulence kept the stirring stick going whenever the band played,
    which blended them to one violet in about half a minute (the hue's spread
    26° → 9.7° at 30 s of Cyborg Ninja). Its stir is on the kick (its own
    cord), so the water is churned on the beat and left alone between, and
    the colours hold for a song (26° → 15° over three minutes with the stick,
    the pull and the heat lift off and both Turbulence cords pulled).
  */
  cyberpunk: {
    /*
      34a-9i-6: lie flat on the projector stage (plateUpright 0, as Fractal Dream
      and Aurora Borealis in 34a-9i-2: 0.25 drove a downhill gravity-current
      conveyor that collapsed hues 28.2° → 6.7° even in silence), walk all five
      neon bottles on treble instead of timbre pinning 51% to bottle 0, and gate
      the kick's stir so the stick leaves the water between beats.
    */
    set: { plateUpright: 0 },
    color: 'treble',
    drop: [{ setting: 'beads', feature: 'hatsHit' }, MIDS_STIR, { setting: 'turbulenceScale', feature: 'kickHit' }],
    add: [FIXED_KICK_STIR, onHit('snareHit', 'lampHotspot', 0.55, 0.25)],
  },
  /*
    The other looks whose colours are dyes in one water and went to one
    colour as Cyberpunk Neon did (PLAN 34a-9i-2). Read on the owner's Air
    with `npm run neonmix -- --survey all` (silent, 384², seed 1: the circular
    spread of the dye's hue over the dish, after a minute against the start),
    then each motor pulled in turn and the pulls repeated (the same patch read
    twice landed within 4 points):

      - Acid Trip kept 9% of its spread (67.7° → 6.1°). The stirring stick at
        0.8 is most of it (74% kept with it off); Centre Gravity's pull to the
        middle and Buoyancy's heat lift are the rest, and only together (all
        three off: 87%, 83%; any two: 67-77%). Its stir is on the kick
        already (presets.ts).
      - Macro Bead kept 23%: the stick (0.45) alone, 91% with it off, twice.
        Its small Centre Gravity stays; it is what keeps that plate moving
        (72% of its dye moved in the minute with it, 18% without).
      - Stardust Collapse kept 39%: the stick, the heat lift, and the pull
        that is the look ("spiral into the centre"), which mixes in the
        measure of its weight: at 0.55, 0.2, 0.1 and 0 it kept 73%, 82%, 89%
        and 96%. The motes still spiral in, at 0.1.
      - Fractal Dream kept 44%, and with the three motors off still 57%:
        the plate was tipped 15° (Plate Upright 0.25). Dyed water is denser
        than clear, so on a tipped plate it runs downhill as a gravity
        current and turns the layer over all the time, a conveyor like the
        heat lift (Rain Drip and Vibration pulled the same way changed
        nothing). Flat, 80%; flat and no stick, 97%. A real show's dish
        lies flat on the projector's stage.
      - Aurora Borealis (presets.ts only): the same tilt and nothing else,
        57% → 96% laid flat. Its stick and the music's stir stay.

    Mushy Mushy (the owner's look, 24° of spread, 61-64% with every motor
    and the tilt off) and Ferro Paint (56%, 69% calm) mix by something not
    found yet (34a-9i-5).
  */
  /*
    34a-9i-6: lie flat on the projector stage (plateUpright 0, removing the 15°
    downhill conveyor), gate the kick's stir so the water rests between beats,
    and trigger surfactant soap bursts on the snare instead of running
    continuous level-driven Marangoni shear across quiet passages.
  */
  'acid-trip': {
    set: { plateUpright: 0 },
    drop: [MIDS_STIR, { setting: 'turbulenceScale', feature: 'kickHit' }, { setting: 'surfactantFlow', feature: 'level' }],
    add: [FIXED_KICK_STIR, onHit('snareHit', 'surfactantFlow', 0.25, 0.12)],
  },
  /*
    Lava Lamp: the bulb on the kick, and no hand on the bottle (PLAN 59-37).
    It had the squeeze (Sound Drive 0.35), and with it came the mids' stir at
    0.28 and the drums' drops: presets.ts says why a lamp's Turbulence is 0
    and its Sound Drive is 0 (a stir tears the wax into beads, a pour lays
    dye in a sealed bottle), and this table had put both back. Now the kick
    turns up the bulb under the wax, which is the one thing a player at a real
    lamp has, and lets it down slowly, as a filament cools.

    And it warms as a filament does, and less far (the owner, 2026-12-24, on a
    projector: "flickering a bit", "seems like seizure risk"). It was 0.25 with
    no rise, so a full kick took Wax Glow from 0.75 to 1 between two frames:
    1.67 times the light over the whole picture through the plate's own shader,
    about once a second in the films. Now a full kick is 0.1 over 0.25 s, 1.26
    times at its top. `npm run soundpatch` 6 holds it, for every look that puts
    a drum on this light.

    And its cord from a held chord to Hue Journey goes (PLAN 59-37b). Filmed in
    the Mac app, 2026-12-24: at 19.97 s every blob of wax turned from red to
    gold in one frame (the frame's mean colour stepped 25 of 255, where its
    largest step otherwise is 21). The wax is drawn in the look's first dye
    (wgsl/plate/wax.ts), a palette colour, so a step of the journey recolours
    all of it at once, and that cord had cut the journey's three minutes to
    about eighteen seconds on a steady song. A lamp's wax is one colour for as
    long as the lamp is on; presetsRetune.ts stops the journey itself. Dropped
    here and not in presets.ts, because Zoom Tunnel is laid from this look
    first (presetsMoire.ts) and counts that cord among its two (`npm run
    soundpatch`).
  */
  'lava-lamp': { drop: [{ setting: 'hueJourney', feature: 'tonalMid' }], add: [onHit('kickHit', 'waxGlow', 0.1, 0.5, FILAMENT_WARMS)] },
  /*
    Each keeps three answers to the drums (`npm run soundpatch` 2), so the
    stir on a hit takes the place of one: on Stardust Collapse and Fractal
    Dream it is their Vorticity Confinement on the same drum, a swirl the
    solver adds back by hand where the flow already curls, traded for a real
    stir of the water; on Macro Bead its one answer that is not on a drum
    (the tonal mids on Oil Tension), so its kick's cells and snare's lacing
    stay.
  */
  'macro-bead': { color: 'treble', drop: [MIDS_STIR, { setting: 'oilTension', feature: 'tonalMid' }], add: [FIXED_KICK_STIR] },
  'stardust-collapse': { set: { turbulenceScale: 0 }, drop: [MIDS_STIR, { setting: 'vorticityConfinement', feature: 'kickHit' }], add: [FIXED_KICK_STIR, CLAP_PRESS] },
  galaxy: { add: [CLAP_PRESS] },
  'oil-and-water': { add: [puff(0.45, 0.5, 1)] },
  roy: { add: [puff(0.31, 0.4, 1)] },
  louche: { add: [draught(0.22)] },
  comet: { add: [puff(0.6, 0.65, 1)] },
  'aurora-borealis': { add: [puff(0.32, 0.6, 1)] },
  'solar-flare': { add: [puff(0.6, 0.4, 1)] },
  'foam-cells': { add: [stone(0.5, 1)] },
  splodascope: { add: [stone(0.4, 0.8)] },
  'clock-glass': { add: [stone(0.35, 0.5)] },
  /*
    Saffron Lace on the beat (59-38c). The owner's note on it in the rating round of 2026-12-23
    was "a little more movement on the beat". Its hands all act in its small soap pool, and the
    kick's own cords (Plate Pressure, the bottle's bloom) move next to nothing a film can see:
    what changed on a hit was mostly new dye landing. So it takes a second palm, on the kick, on
    the spot the bass's palm presses (the soap pool, `area` 1, the whole of it): the pool opens
    outward on the beat and the lace is as full as before at 10, 25 and 36 s.

    Eighteen ways were filmed in the Mac app to a 125 bpm song. With this one the picture was
    carried 1.97x as far after a beat or a clap as before it, against 1.30x without (68 hits):
    beat 1.18x to 1.38x, clap 1.34x to 2.18x, 48% of the change a slide (`npm run beatlock`).
    A wide or deep palm (depth 0.32 and up at size 0.9, 0.6 at 0.42) wiped the lace to flat
    yellow; Beat Squeeze and the kick on the glass wiped it too and did not follow the hits;
    Plate Rock did nothing; a palm on the kick off the pool slid nearly the whole frame one way.
    A soft palm over the whole plate measured higher (2.38x) but left the lace thinner at the
    upper right, and may read as the picture pumping.

    Lace Mandala is Saffron Lace through a mirror and leaves this palm out (presetsKinds.ts);
    Slit Gate is copied from it without any look's own hits (presetsCut.ts `laySlitLooks`).
  */
  'saffron-lace': { add: [{ ...onHit('kickHit', 'areaPress', 0.6, 0.12), attack: PRESS_ATTACK_S, size: 1, area: 1, masters: ['audioImpact'] }] },
  // Tide Pool's washes are not stirred by the band: the snare shivers the water behind them instead (presetsTide.ts finishTidePool adds it).
  'tide-pool': { drop: [MIDS_STIR] },
  'fractal-dream': { set: { turbulenceScale: 0 }, drop: [MIDS_STIR, { setting: 'vorticityConfinement', feature: 'snareHit' }], add: [{ ...FIXED_KICK_STIR, feature: 'snareHit' }] },
};

/** Before the stir and the music's hands are laid (presetsLay.ts): the silent looks get Sound Drive and a press on the kick, and no pulse; the looks here their dials. */
export function prepBeatLooks(looks: Preset[]): void {
  for (const p of looks) {
    const drive = PRESS_ONLY[p.id];
    if (drive === undefined) continue;
    const am = p.settings.audioMappings ?? { velocity: 'bass', density: 'bass', color: 'none', rotation: 'none' };
    p.settings.audioImpact = drive;
    p.settings.audioMappings = { ...am, velocity: am.velocity === 'none' ? 'bass' : am.velocity, density: am.density === 'none' ? 'bass' : am.density };
  }
  for (const p of looks) {
    const b = BEAT_LOOKS[p.id];
    if (!b) continue;
    if (b.set) Object.assign(p.settings, b.set);
    if (b.color) {
      const am = p.settings.audioMappings ?? { velocity: 'bass', density: 'bass', color: 'treble', rotation: 'none' };
      p.settings.audioMappings = { ...am, color: b.color };
    }
  }
}

/** A look's cords with the always-on pours out, the press as a squeeze on the kick, and the pulse under Kick Bloom where that is 0. */
function pressedOnly(s: Preset['settings']): SceneMapping[] {
  return (s.sceneMappings ?? [])
    .filter(m => !(m.role && POURS.includes(m.role)))
    // The squeeze in place of the press on the level every other look has (lib/musicCords.ts, PLAN 57-12 says why these differ).
    .map(m => m.role === 'press' && m.source === 'sound'
      ? { ...kickSqueeze(m.feature as AudioFeature, m.area !== undefined), ...(m.area !== undefined ? { area: m.area } : {}), ...(m.size !== undefined ? { size: m.size } : {}) } : m)
    .map((m): SceneMapping => m.role === 'pulse' && s.kickBloom === 0 && !m.masters?.includes('kickBloom')
      ? { ...m, masters: [...(m.masters ?? []), 'kickBloom'] } : m);
}

/**
 * The mandalas the music only presses (presetsKinds.ts `still`, PLAN 59-42),
 * once they are laid: a squeeze on the kick, the warmth, and no pour at all
 * (Kick Bloom 0, which the bloom and the pulse both answer to, as on the
 * foams). The stir on the mids is traded for a small one on the kick, in the
 * place of the kick's cord on Plate Pressure, which the squeeze already is.
 *
 * What was seen, on the first films of these looks to a song (2026-12-23, the
 * Mac app): Pop Mandala's yellow and orange cells covered 29% of the picture
 * at the start and 2% six seconds in, all gone to magenta; Bead Mandala's
 * drops broke into grain and dimmed; Lace Mandala washed out white. The house
 * looks take the same hands and hold longer, because a pour lands in the
 * middle of a wide dish and has the rest of it to spread in. A mirror shows
 * that middle six or eight times over, so the bloom's eight drops on each
 * kick were the whole picture. What a mirror wants of the music is the
 * squeeze: one press read as eight.
 */
export function finishKindLooks(looks: Preset[]): void {
  for (const k of KIND_LOOKS) {
    const s = k.still ? looks.find(p => p.id === k.id)?.settings : undefined;
    if (!s) continue;
    s.kickBloom = 0;
    s.sceneMappings = pressedOnly(s)
      .filter(m => m.role || !(m.setting === MIDS_STIR.setting && m.feature === MIDS_STIR.feature))
      .map(m => m.source === 'hits' && m.feature === 'kickHit' && m.setting === 'platePressure' ? { ...KICK_STIR, depth: 0.15 } : m);
  }
}

/** After them: the silent looks' always-on pours taken out, and the three looks' own hands. */
export function finishBeatLooks(looks: Preset[]): void {
  for (const p of looks) {
    const s = p.settings;
    if (PRESS_ONLY[p.id] !== undefined) {
      s.sceneMappings = pressedOnly(s);
    }
    const b = BEAT_LOOKS[p.id];
    if (!b) continue;
    let maps = (s.sceneMappings ?? []).filter(m => !b.drop?.some(d => !m.role && m.setting === d.setting && m.feature === d.feature));
    if (b.press !== undefined) maps = withMusicHand(maps, 'press', b.press);
    if (b.add) maps = [...maps, ...b.add];
    s.sceneMappings = maps;
  }
}
