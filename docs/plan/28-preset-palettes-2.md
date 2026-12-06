# 28. Preset palettes: the looks refreshed for what the plate does now (2026-10-10) (continued)

Part 2 of 2 of §28; it begins at 28i. The section starts in `28-preset-palettes.md`.

- **28i. Every look judged again, after the lamp, the soap film and the breakdown** (the
  owner, 2026-10-19: "the presets are kinda shitty now that we've made substantial
  changes ... prune or improve all of them ... really dynamic or emotional. We need to sell
  some cool stuff now"). The 28a judging was done on the 2026-10-10 gallery; since then the
  lamp ground (18b), the quieter breakdown (28e), the closeup camera (27a-8), the soap film's
  reference (32a) and the lamp's background (`lampBg`) all changed what a look draws. Every
  look is photographed again on the Mac (`gallery.yml`, this PR labelled `gallery`) and
  given a verdict: keep, rework (with a number and the check that proves it), merge into
  another, or retire through `RETIRED_PRESETS`. Each kept look is tagged with the art pack
  it sells in (PLAN 23: Home includes one pack, Pro all). The reworks go to Antigravity as
  short briefs; this item lists them as they are briefed.

  *Judged so far* (the Mac gallery of 2026-10-19 against the 2026-10-11 film): of 41 looks, 10 retire (nine in 28i-1, Lumia in 28i-5), 31 stay, 21 of those reworked; the three shared faults were stillness, lost black and a white ground. Story in `docs/plan-shipped.md` §28i (moved 2026-10-29, 19m-2).

  - **28i-2a, open. Poster, 1969's step rate on a single 384² plate.** Measured over 12 s
    (`squeeze` harness), `poster-1969` on `main` ran `layerCount: 2` (`2 × 384²` thin-gap
    plates = 12 GPU solver steps per render frame at the 6-substep cap), stepping at
    `15.9 steps/s` (`191 steps / 12 s`, `simMs = 45.2 ms`, `2.05 substeps/frame`, `7.8 fps`).
    Moving `poster-1969` to a single plate (`layerCount: 1`, matching its 28i-1 description
    `"Poster, 1969 draws on one plate"`) cuts its GPU solver work in half and raises its
    12 s step rate by +56% to `24.8 steps/s` (`298 steps / 12 s`, `simMs = 24.1 ms`,
    `2.00 substeps/frame`, `12.4 fps`), still below `PINNED_STEP_RATE = 30` (`>= 200` steps
    in a 6.67 s window) because the governor stays on the `384²` rung where each thin-gap
    step takes ~12 ms on an integrated GPU. Stepping down to the `256²` rung on a single
    plate reaches `35.2 steps/s` (`422 steps / 12 s`, `simMs = 11.4 ms`, `1.88 substeps/frame`,
    `18.7 fps`), clearing `30 steps/s` with +17% margin; `governor.ts` needs a step-rate /
    `simMs` downshift rule (or a `256²` start when `simMs > 16 ms`) so single-plate thin-gap
    looks reach `PINNED_STEP_RATE = 30`.
    *Read again 2026-11-07, before writing its check:* the governor's own rules already do this on the
    costs above. Fed Poster's single-plate readings (a 12 ms step and 56 ms of drawing at 384², 6 ms and
    42 ms at 256², the frame its steps plus its drawing, four steps at most), a `QualityGovernor` on a
    512/384/256 ladder gives up sixty steps at 4.3 s and 384² at 8.4 s, and steps 37 times a second in
    the 12 s after 8 s; one started at 256² steps 37. So "stays on 384²" is what the app did on that
    run, not what `governor.ts` decides, and a downshift rule written into the governor would be fixing
    a rule that is not broken. What holds the app there is a root cause to find on the Mac (the
    governor's moves logged during `squeeze`'s Poster window, and whether that run had pinned the rung
    or the step rate: `PINNED_STEP_RATE` reads `?steps=`); until then 28i-2a has no check to build to,
    and it stays out of the build lane. Poster to one plate (`layerCount: 1`, +56% measured) is a look
    change on its own, for the owner's eye.
  - **28i-2b, open. The projector check cannot see a left/right shift of 0.2 or less.**
    `scripts/webgpu-smoke.mjs`'s "the projector places the picture on the wall" probes only the
    top rows and the middle, so a sideways shift of the picture by 0.2 of the frame or less
    reaches neither (mutation run in a cloud session on Classic's opening, review of #523: pin
    ignored, picture 0.2 up or down, half size, 0.3 sideways and a blackout that is ignored
    all fail; 0.2 sideways passes). The frame is lit by construction now (the LED floor), so
    a column probe closes it cheaply: the left 4% of columns lit when unpinned and dark when
    pinned inside the frame, beside the top-rows probe. A check change: name its bar and
    input in the PR body, and run the same mutations to show 0.2 sideways now fails.
  - **28i-3. Sound on the liquid, not the frame** (batch 3, **open for the film measure**;
    frame fixes on the eight looks and the Milk Marbling dead-patch fix **shipped** in #473,
    story in `docs/plan-shipped.md` 28i-3).
    - ~~**Frame fixes on the eight looks and Milk Marbling's dead patch**~~ **Shipped** (#473). Story in `docs/plan-shipped.md` §28i-3 (moved 2026-10-29, 19m-2).
    - **28i-3b, open (with 28f-2).** Every look that hears sound now carries two or three
      fast liquid patches or area cords from `hits`, `bands`, onsets and notes only (#473;
      `npm run soundpatch` §2 counts both plate-wide liquid patches and area cords on fast
      readings toward the two or three, and holds area looks free of redundant plate-wide
      patches; `npm run areacords` holds 25 cords on 8 looks: `velvet-underground`,
      `jellyfish-bloom` and `bass-drop` from #454, plus `lumia`, `poster-1969`, `cell-bloom`,
      `milk-marble` and `red-cabbage`). **Still open:** a fresh showreel (28f-2) and a
      main-vs-head film on the same looks (seed 1, band in a box) are still owed, and 27 of
      the 28 changed looks still miss one or more of the **film bar** (**2–3.5 swells a
      minute, at least 6 colour changes a minute, r1 in [−0.13, 0.22]**):
      `classic` (`3.9 swells/min`, `0.0 colour changes/min`, `r1 = 0.10`),
      `comet` (`2.9 swells/min`, `0.0 colour changes/min`, `r1 = 0.51`),
      `galaxy` (`0.0 swells/min`, `0.0 colour changes/min`, `r1 = -0.06`),
      `cyberpunk` (`0.0 swells/min`, `0.0 colour changes/min`, `r1 = 0.78`),
      `acid-trip` (`0.0 swells/min`, `0.0 colour changes/min`, `r1 = 0.15`),
      `microscopic-chaos` (`0.0 swells/min`, `0.0 colour changes/min`, `r1 = 0.45`),
      `aurora-borealis` (`0.0 swells/min`, `0.0 colour changes/min`, `r1 = 0.10`),
      `solar-flare` (`0.0 swells/min`, `0.0 colour changes/min`, `r1 = 0.46`),
      `fractal-dream` (`4.8 swells/min`, `11.6 colour changes/min`, `r1 = 0.00`),
      `neon-coral-reef` (`0.0 swells/min`, `0.0 colour changes/min`, `r1 = 0.22`),
      `stardust-collapse` (`0.0 swells/min`, `0.0 colour changes/min`, `r1 = 0.30`),
      `lumia` (`0.0 swells/min`, `0.0 colour changes/min`, `r1 = 0.19`),
      `turing-print` (`2.7 swells/min` on 66 s / `0.0` on 30 s, `0.0 colour changes/min`, `r1 = 0.16`),
      `poster-1969` (`0.0 swells/min`, `0.0 colour changes/min`, `r1 = 0.27`),
      `macro-bead` (`2.9 swells/min`, `2.9 colour changes/min`, `r1 = 0.39`),
      `cell-bloom` (`1.9 swells/min`, `0.0 colour changes/min`, `r1 = -0.64`),
      `lace-run` (`0.0 swells/min`, `5.8 colour changes/min`, `r1 = 0.31`),
      `crowd-plate` (`0.0 swells/min`, `0.0 colour changes/min`, `r1 = 0.51`),
      `milk-marble` (`1.9 swells/min`, `0.0 colour changes/min`, `r1 = 0.17`),
      `soap-film` (`0.0 swells/min`, `0.0 colour changes/min`, `r1 = 0.07`),
      `oil-and-water` (`0.0 swells/min`, `0.0 colour changes/min`, `r1 = 0.27`),
      `red-cabbage` (`0.0 swells/min`, `0.0 colour changes/min`, `r1 = 0.07`),
      `chemical-clock` (`0.0 swells/min`, `0.0 colour changes/min`, `r1 = 0.56`),
      `magnet-garden` (`0.0 swells/min`, `0.0 colour changes/min`, `r1 = -0.19`),
      `home-movie` (`0.0 swells/min`, `0.0 colour changes/min`, `r1 = -0.01`),
      `clock-glass` (`3.0 swells/min` on 40 s / `0.0` on 30 s, `0.0 colour changes/min`, `r1 = 0.10`),
      `ferro-paint` (`0.0 swells/min`, `0.0 colour changes/min`, `r1 = -0.03`),
      `roy` (`0.0 swells/min`, `0.0 colour changes/min`, `r1 = -0.08`).
  - **28i-6. What retiring nine left a check or a page standing on** (found in 28i-1;
    whoever has credit). Each is a shortcut or a gap the retirement made, named so it
    is not found twice: (a) **no look ships the camera pass any more** (`camera: 1`,
    `renderStyle: 'photo'` were Oil on Water's and Colorful Cosmos's alone): `wall`
    section 6 lays them on Oil & Water by hand, `controls` `all` sweeps the camera's
    controls (focus, aperture, refraction, bloom) on looks with the camera off, so they
    read as doing nothing, and `grainedge`'s `CONTROL` names Classic where Colorful
    Cosmos was, a look nobody has shown the old shader failing on; (b) **no look ships
    Two Projectors**: `wall` section 7 raises the layers and the setting itself and lays
    `fillmore-wash` on the back plate by the solver's own `seedPreset`, and nothing in
    the app lays that wash any more, so Two Projectors on another look still starts with
    an empty back plate; decide whether the setting should lay the wash. Measured on the
    Mac: with the wash the back source reads 0.575 and the front-from-wall difference
    0.342; without it the back source is the bare lamp (0.986) and the difference 0.059,
    and the section still passes, because its bars (0.004 and four times the control) do
    not ask what is on the back plate, which was true before this PR too; (c)
    ~~`squeeze` asks for Beat Squeeze 0.1 by setting, since Poster, 1969 ships it at 0~~
    (**fixed** in #408: Poster's plate stepped too slowly with the squeeze off to hold the
    check's 200 steps a window, 191 on one run and 215 on another, so the check measured
    the governor and not the press; it now runs on Bass Drop at its own 0.8, the one look
    left that ships the squeeze, the bar unchanged);
    (d) ~~`soundpatch`'s three pattern looks are Cyberpunk, Aurora Borealis and Lava Lamp
    until 28i-3 gives Poster, 1969 patches (the Fillmore had two)~~ (**fixed** in 28i-3:
    `poster-1969` carries three area cords and is in `soundpatch` `PATTERN`), and `lampjudge`'s
    owner override for the Sensual Laboratory is gone with it; (e) `evolve`/`replay`
    start from Poster, 1969 and Clock Glass where they started from the Fillmore and the
    Oil Wheel, so their seeded rolls are different rolls; (f) ~~the README's gallery
    pictures (`docs/shots`: the Fillmore, Oil on Water) are of retired looks:
    `npm run shots` on the Mac for the new set, then the README table~~ (**shipped**, #492:
    `poster-1969`, `oil-and-water`, `macro-bead` and `velvet-underground` shot on the Mac GPU
    at `seed=1`, retired shots deleted, README and guide tables updated); (g) three checks count looks and now sit near their floors: `startup` asks for
    more than 30 looks (31 ship since Lumia retired, 28i-5), and `disc` names its two magnet looks
    where it asked for three.

  - ~~**28i-7**~~ **Shipped (#795), the first pass; its lettered items below stay open.** **Every look filmed again, and the dull and samey ones retuned** (the owner,
    2026-11-11: "is it time to redo all of the pre-sets again? make sure they're all really
    compelling?"). All 41 looks filmed on the Mac (Metal, band, seed 1) from main 440b0638;
    verdicts on the owner's judging page. **Shipped in this PR** (first pass; afters
    filmed with `FILM_ONLY` on the branch): Comet River pours again (automateRate was 0),
    Cyberpunk on one neon arc with less dye (lime and orange summed it to grey-teal on the
    additive blend), Acid Trip's bodies kept apart (centre pull 0.6 merged them into one
    amber blob, Solar Flare's look), Bass Drop's three wells given the dye to show three
    colours, Soap Film warmer and fuller (until 28i-4), Splodascope's water pale blue
    (under cobalt every drop read green), Microscopic Chaos with an amber counterstain, Aurora's violet and pink top edge in the
    window, Galaxy with a gold arm and a gold core (it read as Jellyfish Bloom), Lacing
    Run on the amber-over-crimson its description names, Ferro Paint on warm neighbours
    (amber over teal was brown-green), Lens Pools sharper, Clock Glass and Saffron Lace in bigger dishes (a thinner film
    tiled Saffron's lace as coarsely, so finer lace stays 28l-3's), and Moiré Waves and Moiré Ripple given dyes of their own
    (a pack look's own contract now wins over its house look's, and the seed lays it).
    Left alone: Chemical Clock (the owner loves it), the keeps, Lava Lamp (sealed bottle,
    its own thread) and Lumia (28i-5).
    - **28i-7a, open. The music still barely swells.** 25 of 40 looks scored 0 swells a
      minute and almost none change colour with the song; motion half-life 0.3 s against
      2 to 7 s in real shows. This PR fixes what each look shows, not how it breathes: that
      is 28i-3b's film bar, still open.
    - **28i-7f, open (a shortcut named). Turbulence is a noise, and thirteen looks never chose
      it.** `turbulenceScale` adds curl noise to the flow everywhere, every step (`forcesB`),
      "the hand stirring the layer" (27c), and its default is 0.5. Between two glasses 2 mm
      apart nothing stirs by itself: the gap's drag stops any flow nothing drives within
      milliseconds, so the noise is a stir no real hand makes (a hand moves a solid along a
      path, the Finger's flow). Velvet Underground never named it and lost its pools to it
      (28i-7c). Still on the default: cyberpunk, aurora-borealis, solar-flare,
      jellyfish-bloom, fractal-dream, neon-coral-reef, stardust-collapse, oil-and-water,
      red-cabbage, magnet-garden, splodascope, ferro-paint, saffron-lace. Each should choose
      it (a `plate` line, as 5.8 holds `surge`), and the stir itself become a moving hand's
      real flow (the Finger drawn along a slow path) rather than a noise; filmed on the Mac,
      since every look's motion changes.
    - **28i-7g, open. With the motor off and no stir, Velvet's pools still leave.** On the
      Mac (Rotation Speed 0 and Turbulence 0) they kept 77/78/70% over 90 s, with a steady
      out-flow from the soap and syrup pools of about 3e-4 that the turning dish does not
      have (97/96/95% with it). The look ships with the motor on, so this is not in the
      way of the show; find which force it is (the soap's Marangoni pull at the well's
      edge, or the liquids' own viscosity contrast in the gap) before a look with still
      pools and no motor is built on it.
    - **28i-7h, open. On a slow start the regulator trims Velvet's opening seed by a fifth.**
      On GitHub's macOS runner (run 43077698169, `npm run pools`) the first run's dish read
      0.530 of mean dye when its minute began and 0.424 when it ended, every pool losing
      what the dish lost; the next two runs began at 0.447 and 0.438 and all three ended at
      0.423, while the owner's Mac reads 0.43 → 0.42. So where the solver starts late (its
      pipelines built 13 s in there) the plate shows its seed above the level the regulator
      holds it to and then dims for most of a minute. Find why the seed lays above its own
      target (`seedMean` is read from `dishSum` straight after the splats; the regulator's
      `meanDensity` from the rim-masked readback) and lay it at the level it is held to,
      rather than trimming it in front of an audience. `npm run pools` now begins its
      minute once the dish has settled, so this is not in its way.
    - **28i-7d, open. Poster, 1969 and Milk Marbling stay white.** More ink (dyeBudget to
      the dial's top, more pours, a lower tension) and, for the milk, lower exposure and
      twice the drops left both frames as they were (Poster 2% near black, Milk 3%): the
      white is the lamp through clear glass and the milk itself, not a shortage the
      automation fills. The owner's call whether either should leave the lamp, then a
      look at what holds the coverage.
    - **28i-7e, open. Macro Bead is one pink sheet in the closeup.** A sea-green ground
      (`ledColor` '#0a3a36') and less dye (0.65) showed the ground beside the beads, but
      took the beads' grain out of proportion: `npm run grainedge` line 2 read body texture
      0.124 and 0.234 at twice the grain, under the 2x it asks (WebGPU macOS, open shard),
      so it came out. A second dye under the beads wants a way that keeps the grain's depth.
    - **28i-7i, open. Ferro Paint photographs dim since its warm neighbours.** Shot for the
      webpage's grid (34a-2, `npm run landinglooks`, 1235 frames, Metal) on yellow, amber,
      coral, hot pink and magenta, the card's luminance spread over a 32 × 32 view was 13.9
      to 16.6, under `landinghero` 3's bar of 20, where the other twelve cards read 30 to 78:
      a dark red dish, the ferrofluid's black on dye too thin to light it. The grid now
      carries Magnet Garden in its place. The look wants its dye budget or its lamp looked
      at on the Mac (filmed, since its gallery still passes), not a brighter photograph.
  - **28i-8. The looks the real dye mixing left looking bad, re-tuned: shipped** (the owner,
    2026-11-27: "Refactor the looks after the real dye mixing lands. Only if it looks like
    shit though", and "Improve classical vibe a bit. A little more dye and complexity").
    The six suspects from #1020's stills rendered in the lab (Metal, the synth band, 10/30/60
    s: luminance Y, share clipped, share near black, colourfulness) and looked at; all six
    were bad, and each was re-tuned with its own dials, no shader touched. Built-ins in
    `src/presetsRetune.ts` (laid after layPaceLooks, before layStirCords), the owner's two in
    place in `src/presetsOwner.ts`, every change commented with what was measured.
    Classical Vibe (a bare haze, colourfulness 57): the comet's pull and its two cords gone (a bass → Buoyancy patch in their place keeps
    it on 28i-3b's two fast patches),
    Turbulence 0.5 → 0.1 and Detail 3, Sound Drive 0.2 with the pours tripled, smaller and
    more of them, Dye Budget 0.7, Layer Scale Variety 0.9, less blur and goo: a mean dye of
    0.32/0.17 at 30/60 s, colourfulness 72/62. Mushy Mushy (55% black at 10 s): Phase Scale
    0.36 → 0.15, a lower tension, cells and fingers, 45/27/23% dark. Poster, 1969 (47%
    clipped): Lamp Ground 0.5 and exposure 0.55, 0% clipped at 30 and 60 s (answers 28i-7d's
    question for Poster: it leaves the full lamp). Lava Lamp (64% clipped): a dimmer amber
    bulb (#e3a347), 0% clipped, Oil Weight still 0.5. Turing Print (Y 0.05, 64% black): Dye
    Budget 0.5, exposure 0.9, Y 0.22, the stripes on clear gel. Lacing Run (dimmer, a blurred
    blob): Turbulence 0, the tongue defined again but the dish still as dim (18a-25). Why
    the two stirred looks drained: 18a-25, the comet and the Turbulence noise run out
    through the open rim.
  - **28i-9. Give the stirred looks their stir back, now that it stays in the dish** (18a-25,
    2026-11-28). 28i-8 took Lacing Run's Turbulence 0.7 → 0 and Classical Vibe's comet and
    Turbulence 0.5 → 0.1 because both ran the dish out over the rim; 18a-25 closed both. Film
    each with its old stir on main's physics and let the owner pick. Measured on the Mac
    (2026-11-28, the lab's stills with no music, 60 s): with the dye kept, Lacing Run's dark
    share falls 0.40 → 0.18, and at its old Turbulence 0.7 to 0, a flat orange wash; Classical
    Vibe's colourfulness 62 → 55. So the looks may want less dye (Dye Budget) before more
    stir; the films with the band are much less affected. And Comet River's
    description ("a raging torrent that pulls ink off the plate") describes the leak: on a
    closed dish its pull is a tilt's, heavy colour running down in tongues with the clear
    liquid coming back; re-word it, or re-tune it, from a film.
  - **28i-10, open, after launch. A starter set stored before a retirement shows the same
    look two to four times** (found 2026-12-06). A visitor's "All presets" set is the starter
    set (`starterSet` in `lib/setList.ts`) as it stood on their first visit, stored and synced.
    `findPreset` sends each retired id to its replacement (RETIRED_PRESETS), which is right for
    one cue, but a starter set holds the replacement too: one stored before the retirements of
    28a and 28i-1 reads 42 cues for 30 looks, Lava Pop four times (classic, colorful-cosmos,
    sunny-side-up, glycerine-drift) and Jellyfish Bloom, Microscopic Chaos, Aurora Borealis,
    Velvet Underground, Clock Glass, Oil & Water, Poster, 1969, Chemical Clock and Magnet
    Garden twice each. The same set never gains a look shipped after it was stored (Lava
    Lamp, Foam Light, Chemical Garden, the Moiré pack...), so an old visitor's "All presets" is
    not all of them. Fix: when `loadSetList` reads a set still named "All presets" whose items
    are all looks with id = ref, collapse items that `livePresetId` sends to a look already in
    it, rewrite a retired ref to its live id, and add the looks the starter set now has that it
    lacks; any other set only collapses a retired look onto its replacement when both are in
    it. A `setlist` check with a made-up old starter set proves it; the phone reads the same
    `loadSetList`, so it comes along.
- **28j. Changing looks without a jump** (the owner, 2026-10-19: "transitions between
  presets are also a little jumpy here and there"). `blendLooks` fades every number and
  colour but switches lists, steps and booleans at the midpoint, and the handoff in
  `LiquidVisualizer` lays the new look's ferrofluid ring in one frame. ~~**28j-1. The two
  jumps a Go, a Back and a Send to wall made on every pair**~~ (**shipped**; story in
  `docs/plan-shipped.md` 28j-1): the patch list (`sceneMappings`) now crossfades by depth,
  and the ring's `phaseAmount` dips to nothing at the swap and rises on the new look's own
  value. Open, each named so it is not found twice:
  - **28j-2. The handoff's first frame.** `clearChemistry` and the fluids' `liquid.clear`
    run on frame one of every Go, so the dye's chemistry cuts while the dye thins. Needs a
    fade of the clear (the readbacks only exist on a GPU): measure the first-frame step of
    the chemistry fields on the Mac, before and after.
  - **28j-3. The paths that do not hand off.** MIDI program changes, `preset-next` and
    `preset-prev`, sound triggers and the set list's own steps call `adoptPreset` with
    no `handoff` and no `lookFadeStep` at all; a song's new look (`evolvedLook`) travels
    the numbers but not the ring. `arrive` times the black after a step; it does not
    measure a jump, so a new measure (the frame-to-frame change of the plate across the
    swap, `PW_WEBGPU=1` is not enough: it needs the app's frames) is part of this item.
  - **28j-4. The midpoint switches that show.** Of 992 look pairs the midpoint switches
    `layerCount` on 510, `blendMode` on 498, `ledPlatform` 494, `turbulenceDetail` 450,
    `viscosity` 414, `ledMode` 278, `macroMode` 174, `macroCamera` 120, `kaleidoscope` 62
    and `stockType` 62. Each is a different kind of jump (a layer appearing, a blend
    changing, the solver's viscosity stepping); none is fixed by one rule, so take the
    most-seen first and look at each on the Mac.
  - **28j-5. `audioMappings` switch at the midpoint** on 944 of 992 pairs, so the sound
    drives the old look's settings until 0.5 and the new look's after. The numbers they
    drive are mid-blend at that moment, so a mapping that swaps can pull a setting off
    its blended value by its full depth in one tick. Crossfade the depths as 28j-1 does
    the patches, and add the same step-per-tick bar to `desk`.

- **28k. Splodascope: a crowd of oil drops that do not merge** (the owner, 2026-10-25, from a
  photograph of a splodascope: round cells of yellow, green, red and pink oil packed edge
  to edge in blue water, some inside others; "if not, let's fix the physics").
  - **28k-2. Shortcuts named in 28k-1.** (a) The film is drawn as thick as the field's own
    edge (two to five cells), where a real one is tens of nanometres. (b) A film breaks when
    pressed past what it holds, which is the real threshold but not the real timing: real
    films also drain and rupture by chance, sooner when dirty or warm. Replace with a
    drainage time per contact (Reynolds' film drainage, μR²/(gap·σ)-scaled, as the research
    on bubbles and drops item 7 gives for the beads) and a rupture drawn from it.
  - **28k-3. The tiny specks.** The photograph's crowd runs down to specks a hundredth of the
    frame; the field cannot hold a drop of under about three cells (Cahn–Hilliard dissolves
    it), so the look lays nothing under a sixtieth of the plate. The beads (`beads.ts`,
    `beadDrops`) are the drops under the grid; give the look a scatter of them in the oil's
    colours once 28k-1 is judged (judging skipped 2026-11-29, 54h-2).
- **28l. Saffron Lace: yellow lace over lavender, cobalt and coral** (the owner, 2026-11-07,
  from a still of another show: yellow veins and cells of lace, fine spatter, a lavender
  wash, cobalt and coral; "can we create a preset that looks like this?"). Built on Clear
  Film (§20b) and Film Dye (20b-13): the lace is a dyed oil film dewetting, not a drawing.
  - **28l-2. The lavender cannot be the ground.** Yellow over lavender is amber by
    subtraction, so the look lays its lavender as a thin pool on the lamp's white, and its
    holes elsewhere show white where the still shows lilac everywhere. The still's veins
    read yellow over lilac because the oil fills the gap and pushes the water out from under
    it; the plate does that (gapScale × (1 − film)) but a film at 0.3 of the gap displaces
    only that much. Measure, on the Mac, the lace's colour over the wash against its colour
    over white; if the film's thickness does not displace enough water, the fix is in the
    film's thickness (20c, a viscous film), never a paint of the wash.
  - **28l-3. The lace's pattern is a labyrinth of rings at first** (lab, 256² film grid, 5 to
    15 s): holes open as concentric rings around the first ones before they join into
    cells, where the still is cells and veins from the start. Look at it on the Mac at the
    app's grid before changing anything; if it holds there, seed the tear with fewer, larger
    dust motes (the dust's own scale in wgsl/film.ts), which is what a dirty dish does.
