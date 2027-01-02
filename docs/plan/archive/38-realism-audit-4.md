# Archive: 38. Realism audit: what still imitates, after §18 (part 4)

Closed items of [`docs/plan/38-realism-audit.md`](../38-realism-audit.md), moved here whole from
[`38-realism-audit.md`](38-realism-audit.md) beside this file, which had passed the file-size limit.

## The top picks

- **38j. The ferrofluid is black by its thickness, not by its distance from an edge** — **Shipped** 2026-12-25, #2332 (`docs/plan/log/2026-12/25-38j-ferroblack.md`). (S–M,
  low; Medium: rim width, the haze's colour, the domes' feet). Sharpens **9aa**, **29b**
  (after 9ab). *Now:* its optical depth is 1.2 + 12·t^1.3, with t the number of cells
  inside its half-full line, through an invented spectrum (0.45, 0.7, 1.0)
  (`plate.ts:2855-2857`); its strands read the phase instead (`:3041-3060`). *Real:*
  Beer–Lambert through the actual column: a magnetite colloid is opaque in tens of
  microns, so a millimetre layer is black and only a meniscus or strand under about 50 µm
  shows brown. The height is already packed for the display by the standing film and the
  drop (`ferroDrop.ts`'s pack). *Measure:* brown only where the column is under 50 µm, at
  two magnets.
  - 2026-12-25, #2332: `npm run spikes` read `6/7` (`10` of `12` domes lit vs `3.5` at their feet, `2.86x` against the `3x` bar). `npm run leandisplay` passed every ferrofluid look (`0 of 102400 bytes differ`); 6 non-ferro looks (`milk-marble`, `red-cabbage`, `roy`, `soapy-mess`, `gel-pool`, `slit-gate`) differed by 1-3 bytes on Apple M4 SwiftShader/Metal.
  - 2026-12-25, #2332: this is the darkening `docs/plan/needs/38j-ferro-checks.md` expected of the fingers, measured.
- **38h-16bk** — **Shipped** 2026-12-26, #2467 (`docs/plan/log/2026-12/26-bubble-tint.md`). (M, done): Bubble Tint, the film of dyed liquid a bubble leaves on the glass, read through by the lamp.
  - 2026-12-26, #2467: The owner's pick is in, so its needs file is gone. The film of the opened app, before   and after this merge, is owed (`docs/plan/needs/38h-16bk-opened-show-film.md`).
  - 2026-12-26, #2467: Bubble Tint's film is no longer one color from side to side.
  - 2026-12-26, #2467: Filmed and measured. The owner has the page; whether the opening is quiet enough is the   owner's word (`docs/plan/needs/38h-16bk-opened-show-owner.md`).
  - 2026-12-26, #2467: filmed and timed on the Mac, alone and with Glow; its needs file is answered and gone. The defaults wait on the owner.
- **38h-16bp** — **Shipped** 2026-12-26, #2467 (`docs/plan/log/2026-12/26-drop-shading-measured.md`). (M, open): our oil and dye drops read as flat discs where real ones are shaded like domes. In a real dish the color deepens and the light bends smoothly from a drop's middle to its edge; in stills of Classic, Oil & Water and Clock Glass most are one color right to a sharp edge. By eye, and no cause looked for. Measure first how the light falls from middle to edge, ours and the real clips', then see whether the drop's thickness is flat across it, or is domed and the dye does not follow it. The fix is the real thickness, never a painted shade.
  - 2026-12-26, #2467: measured, not fixed here. Our oil body is one flat color to within a tenth of its radius of the edge (Classic 134/2/23 in the middle, 137/2/25 at nine tenths). The rounded edge the Meniscus dial gives is about 3 mm wide and changes the picture little.
- **38h-16bq** — **Shipped** 2026-12-26, #2467 (`docs/plan/log/2026-12/26-oil-beads-dyed.md`). (S, open): thin empty circles stand on the plate in Classic, Oil & Water and Clock Glass: an even line with nothing inside it. Likely, from reading the code and not from a render, they are the oil beads: `beads` is 0.18 by default and `beadDrops` 0, which draws each bead as clear oil with an edge and no dye of its own. Test it first with a still at Oil Beads 0. If it is so, a real show's drops are dyed, so give the looks' beads their dye and see them beside the real clips; that changes the looks, so it wants a before and after film.
  - 2026-12-26, #2467: its log entry filed the item on Oil Beads doing two jobs as 38h-16br, an id already taken the same day by the quieter bubbles film. It is now 38h-16bw.
  - 2026-12-26, #2467: filmed on the Mac; its needs file is answered and gone. Whether Classic and Clock Glass should show more color in their drops is with the owner (`docs/plan/needs/38h-16bq-drop-color-owner.md`).
- **38h-16bn** — **Shipped** 2026-12-26, #2467 (`docs/plan/log/2026-12/26-glow-broken-ring.md`). (bug, S) Bubble Glow turns the plate black on a Mac: the last ring of bent light raises nothing to a
  power, which that GPU answers with not-a-number. Fixed here.
- **38h-16bo** — **Shipped** 2026-12-26, #2467 (`docs/plan/log/2026-12/26-glow-broken-ring.md`). (bug, S) `bubbleround` and `bubblelook` could not build their controls after Bubble Tint reworded the line they
  swap. Fixed here.
- **38h-16bc** — **Shipped** 2026-12-27, #2521 (`docs/plan/log/2026-12/27-38h-16bc.md`). (S, open): **a bubble let go at the open rim has no weight in its liquid.** It keeps
  the creeping vent law; only a bubble a drop landed on closes with inertia.
  - 2026-12-26, #2495: check written, `npm run rimvent -- --owed=start,water,dial,frames`. A trial fix in   `src/lib/bubbleStep.ts` gave 6 of 6: the pocket keeps its own venting speed, which climbs exactly   exponentially in the step, and the liquid it hands on when it is gone carries that speed and not the steady one.   Two traps: the climb runs from the opening and not from the bubble's `age`, and `half()` in   `src/lib/bubbles.ts` copies a bubble's fields by name, so a split pocket would lose a new one (no line covers it).
  - 2026-12-27, #2521: `Bubble` in `src/lib/bubbles.ts` gained the optional field `ventQ?: number` (no exported symbol added or removed).
- **38h-16db** — **Shipped** 2026-12-27, #2530 (`docs/plan/log/2026-12/27-38h-16db-bubble-rim-confetti.md`). (S, shipped here): small bubbles wear a ring of pixels in unrelated colors.

- **38h-16n** — **Shipped** 2026-12-26, #2467 (`docs/plan/log/2026-12/26-38h-16n.md`). (M, open): one albedo (0.16, a carbon pigment's) stands for every colourant and
  every channel. A dissolved dye scatters far less (a share near 0.001 to 0.01), a pigment
  scatters most in its own pass band, and a fluorescent dye moves light between channels
  (rhodamine B in water re-emits 0.31 of what it absorbs, fluorescein up to 0.9). Give each
  colourant its own albedo per channel, and fluorescence its own term.
  Check: `npm run guidelight` (`--owed=albedo`; the pigment half).
  - 2026-12-26, #2385: only the pigment half is asked for: about 0.26 or more in the green a magenta passes. The plate knows three absorbances a cell and not which   ink made them, so a dissolved dye's low scatter and a fluorescent dye's moved light wait for 53-19b.   No new setting should be added for them before that.
  - 2026-12-26, #2467: only the pigment half is asked for: about 0.26 or more in the green a magenta passes. The plate knows three absorbances a cell and not which   ink made them, so a dissolved dye's low scatter and a fluorescent dye's moved light wait for 53-19b.   No new setting should be added for them before that.

- **38h-16o** — **Shipped** 2026-12-26, #2467 (`docs/plan/log/2026-12/26-38h-16o.md`). (M, open): the layer's light is a filled, uniform guide with isotropic scatter:
  the dye round the pocket is taken as the dye everywhere within a few gaps, and the guided
  light as even in angle. Trace it through the solver's dye instead (with 38h-18c), so a ring
  beside a dark pool differs from one beside a pale one.
  Check: `npm run guidelight` (`--owed=trace`).
  - 2026-12-26, #2467: the outward trace uses the rim's milk haze (`scB`) uniformly along the seven   steps so uniform milk matches `layerLight` identically without adding seven `vel0` reads per   bubble pixel; tracing spatially varying milk haze outward (`tex2(vel0, traceAt).a`) is left   unchanged here.
  - 2026-12-26, #2467: MacBook Pro frame-cost check filed at `docs/plan/needs/38h-16o-frame-cost.md`.

- **38h-16p** — **Shipped** 2026-12-26, #2491 (`docs/plan/log/2026-12/26-38h-16p.md`). (S, open): other menisci, drop edges and satellites also turn lamp light into the
  guide (and out of it); only the dye's scatter feeds it today.
  Check: `npm run guidelight` (`--owed=menisci`).
  - 2026-12-26, #2385: an oil drop's edge against water turns a lamp ray at most about 50 degrees, and 48.6 are   needed to stay in the layer, so drop edges feed the ring next to nothing. The neighbours' walls are what   matters.
  - 2026-12-26, #2385: `Air.setBubbles` in `src/gpu/air.ts` finds touching pairs on the CPU already; near ones are   the same loop.
  - 2026-12-26, #2491: drop edges in water are closed as negligible (max vertical-ray bend `46.48°` vs   `48.55°` critical angle, trapped fraction `0.0000`; grazing double-bend limit `49.98°`).
  - 2026-12-26, #2491: chose the single-ray GPU `air0` march + `airGeo` exact hit over extending   `Air.setBubbles` with near-neighbour lists because it stays at 16 unfiltered `textureLoad` steps   only inside rim-band pixels, handles stretched/fingered pockets and boiling steam pockets without   changing `AIR_GEO_VEC4S` or any cross-module buffer layout, and achieves 0.1-level agreement   between 192 and 384 grids (`18.8` vs `18.7`).
  - 2026-12-26, #2491: MacBook Pro frame-cost check filed at `docs/plan/needs/38h-16p-frame-cost.md`.
  - 2026-12-26, #2491: `npm run quick -- --dry` reached 334 checks because `src/gpu/wgsl/README.md` serves   the app; the targeted bubble/plate checks above were run instead.
  - 2026-12-26, #2467: an oil drop's edge against water turns a lamp ray at most about 50 degrees, and 48.6 are   needed to stay in the layer, so drop edges feed the ring next to nothing. The neighbours' walls are what   matters.
  - 2026-12-26, #2467: `Air.setBubbles` in `src/gpu/air.ts` finds touching pairs on the CPU already; near ones are   the same loop.

- **38h-16q** — **Shipped** 2026-12-25, #2467 (`docs/plan/log/2026-12/25-38h-16qrs-ringlight.md`). (S, open): milk's haze does not reach the pocket: `milkScatter` is set only in
  `plate/layer0.ts`, so the bubble block reads 0 and a bubble in milk gets no layer light from
  the fat's scatter, the strongest scatterer on the plate.
  - 2026-12-25, #2467: law 17's bake regex (`scripts/bubbleoptics.mjs:363`) previously pinned the temporary `0.0` placeholder in `displayOf(guided * layerLight(-log(lightOf(thr)), n, 0.0))`; updated in the merge fix commit to pin `bubbleHaze` and `* layerSrc` (failing on the old `0.0` placeholder) so `Measure · logic` passes.
  - 2026-12-25, #2467: `scripts/bubbleoptics.mjs` grew from 44.7 KB to 58.5 KB (warning only in `npm run sizes`, under the 100 KB limit).
  - 2026-12-25, #2467: no control changes, so no phone work.

- **38h-16r** — **Shipped** 2026-12-25, #2467 (`docs/plan/log/2026-12/25-38h-16qrs-ringlight.md`). (S, open): under the dark-field stop the layer's light is switched off with the
  bright field (the wall's mirror stays, and shows the ring light there in place of the lamp),
  and the dye-as-light ground has neither the layer's light nor the mirror. Both exist there in
  life (the stop does not block the guide).

- **38h-16s** — **Shipped** 2026-12-25, #2467 (`docs/plan/log/2026-12/25-38h-16qrs-ringlight.md`). (S, open): the dye's scattered light is also seen directly, as a faint veil over
  dyed liquid (about the scattered share times NA²/4n² of the lamp); only the trapped ring
  shows it today.
  - 2026-12-25, #2467: `npm run milk` reported 8/9 passed; the single failure (`forward-scattered light forms a soft halo glowing around the pool rim — rim transmission 100.00% vs bare lamp 100.00% (halo glow +0.00%)`) is on dye-free milk where 38h-16s does not execute, tracked by 38i.

- **38h-16af** — **Shipped** 2026-12-25, #2467 (`docs/plan/log/2026-12/25-38h-16af.md`). `setBubbles`' third number (how soft a bubble's rim is) is read by nothing now. It stays in
  the signature because about thirty rigs and `src/sim/speciesPoll.ts` pass it. Remove it from all of them
  in one pure sweep.
  - 2026-12-25, #2332: the check's rig still hands `setBubbles` a third number, which nothing reads.
  - 2026-12-25, #2467: owes no review (`docs/handoff.md`, "Which PRs owe a review before merge": a sweep   under `src/gpu/` and `scripts/` is `none`). It first carried `before-merge` and the `review-owed`   label, so it sat green twice without merging while `main` moved under it; on 2026-12-26 the label   came off and the line became `none`.
  - 2026-12-25, #2467: merging `main` on 2026-12-26 brought `setBubbles`' new fifth argument (`shape`); the   signature is now `setBubbles(packed, count, finger?, shape?)`, and three new callers on `main`   (`scripts/lab-bubbles.ts`, `scripts/bubblemove.mjs`, `scripts/bubbletint.mjs`) dropped the `0.25`.
  - 2026-12-25, #2467: the merge that git called clean was not. While the sweep waited, `main` gained two   more callers with the old number (`scripts/bubblecaustic.mjs`, the hairline rig, and   `scripts/bubbleoptics.mjs`, the ring-in-milk rig). Under the new signature their 0.25 becomes the   finger list, which is thrown away for having no length, and their finger list becomes the bubble's   `shape`, so a round pocket is laid as an ellipse. The rigs are plain JavaScript, so neither the   typecheck nor a merge conflict says so. Both are fixed here. A branch still in flight that passes   the number needs the same edit when it takes `main`.
  - 2026-12-25, #2467: the check's rig still hands `setBubbles` a third number, which nothing reads.

- **38h-21b** — **Shipped** 2026-12-26, #2467 (`docs/plan/log/2026-12/26-fizz-calmed.md`). (S, open): *Every bead breaks loose at one size, 0.4 of a cell.* A real one leaves when its lift, or the flow's drag, beats
  the surface tension round its own scratch (Fritz), so sizes differ from scratch to scratch and with the flow.

- **38h-22** — **Shipped** 2026-12-25, #2467 (`docs/plan/log/2026-12/25-bubble-crowds.md`). A crowd of 128 bubbles must neither jolt when the solver changes its grid nor crush
  itself under Bubble Raft (`npm run bubblemove`, `npm run bubbledrift` 9c).

- **38h-16cj** — **Shipped** 2026-12-26, #2467 (`docs/plan/log/2026-12/26-bubble-smears-beside-small-bubbles.md`). (S, shipped here): bright blocky smears beside small bubbles by a colour edge, copied
  from up to six cells away by the band outside the rim.

- **38h-16ck** — **Shipped** 2026-12-26, #2468 (`docs/plan/log/2026-12/26-bubble-smears-beside-bigger-bubbles.md`). (M, open): bubbles from 1.2 cells up still smear beside a colour edge, 17% of them on
  film. They need the band, since without it they wear the grid's ring. Seven versions were tried in
  the lab, below. Reading the liquid's relief in place takes the smear off the water side but shows
  a dark ring in oil, and that ring is already in the slope the solver hands over, not made by the
  plate's smooth read. Not tried, and the first thing to try: hold the slope pass's wall
  harder (`AIR_WALL` in `src/gpu/wgsl/fluid/plateSlope.ts`, 12 now), then read in place.
  - 2026-12-26, #2468: not covered by `npm run bubblebeside` are a bubble pressed against another, and one carried faster than   0.1 cells a step. At 0.3 the lab's reading is the oil body's own edge, on the old shader and the new   alike, so it says only that the two are equal there.
  - 2026-12-26, #2467: White and lilac crescents stand beside two big bubbles in Classic in both builds; they   look like this item's smears, which is a guess from the picture.

- **38h-16cd** — **Shipped** 2026-12-26, #2467 (`docs/plan/log/2026-12/26-dye-through-flat-bubbles.md`). (S, done): the film inside a flat bubble takes the color of the dye nearest each part of it.

- **38h-16ce** — **Shipped** 2026-12-26, #2467 (`docs/plan/log/2026-12/26-dye-through-flat-bubbles.md`). (S, done): with Bubble Glow up, a ball small enough to stay round no longer goes dark.

- **38h-16cf** — **Shipped** 2026-12-27, #2550 (`docs/plan/log/2026-12/27-film-reads-whole-rim.md`). (S, open): six samples round the rim are few. A narrow clear gap or a sliver of another dye that one of them lands on counts for a sixth of the ring, so the film reads up to 0.07 too pale, or a sliver tints a wide part of one side. Sample by the length of rim each stands for, or more finely on big bubbles.

- **38h-16cg** — **Shipped** 2026-12-26, #2537 (`docs/plan/log/2026-12/26-38h-16cg.md`). (M, open): the second plate's dye disappears inside every bubble of the first (`layer0.ts`, `layer1.ts`, `display.ts` under `src/gpu/wgsl/plate`). A bubble in one layer should not clear the other. Read in the code, not yet measured.
  - 2026-12-26, #2537: on stacked dishes with `U.lampGround` strictly between 0 and 1, or with `U.backRing > 0.5` in the close-up, `rimCol * backFilt` in `camBounce` also scales the painted half of `rimCol` or its `wallB` term. Adding a third `onGround` call or a new `U.lampGround` read in `plate/bubblesDrops.ts` is blocked by `scripts/lampcontrol.mjs`'s exact match counts, so it is left as is here. With one layer or Two Projectors, `backFilt` remains `vec3f(1.0)` and nothing changes. No new control was added, so the phone shares the same shader with no UI change.
  - 2026-12-26, #2495: check written, `npm run bubbleback -- --owed=stack,close`. A trial fix multiplied the back's   light into the bubble's window and into what is seen through its film (`src/gpu/wgsl/plate/layer1.ts`,   `plate/bubblesDrops.ts`, `projectors.ts`) and gave 7 of 7.

- **38h-16ax** — **Shipped** 2026-12-26, #2467 (`docs/plan/log/2026-12/26-merges-and-pops-move-the-liquid.md`). (M, shipped here): **a merged bubble rounds as a ringing outline and moves the
  liquid.** Bubble Wobble, off by default.

- **38h-16ay** — **Shipped** 2026-12-26, #2467 (`docs/plan/log/2026-12/26-merges-and-pops-move-the-liquid.md`). (M, shipped here): **a popped bubble shuts over several steps and its liquid
  heaves.** The same dial.

- **38h-16cu** — **Shipped** 2026-12-26, #2474 (`docs/plan/log/2026-12/26-small-bubbles-not-dots.md`). (M, open): in Classic a bubble under about 1.2 mm reads as a black dot at normal zoom: L* 7.5
  over a whole bubble of 0.64 to 0.80 mm, 36.7 in the liquid beside it, with both dials at their opening values and the
  same with them at 0. Nearly all of it is the dark ring, which neither dial moves. Not traced yet.
  38h-16i (a thinner layer, a narrower ring) and 38h-16t (the projector's glare and the room lifting
  the black) are the two real causes already named that would ease it, and both are the owner's call;
  first measure how much of a ball this small should be dark in a real layer, and compare.
  - 2026-12-26, #2511: The frame cost asked for is above, and its needs file is gone.

- **38w-19h** — **Shipped** 2026-12-26, #2467 (`docs/plan/log/2026-12/26-press-rim-partial-palm.md`). (S, shipped here): five `heldpress` lines read the far plate "while the press
  closes" at step 20, after the press has landed. Read at step 8 now.

- **38w-19i** — **Shipped** 2026-12-26, #2467 (`docs/plan/log/2026-12/26-press-rim-partial-palm.md`). (S, shipped here): `lift`'s rim rings skipped the span between 0.9 and 1.0 of the
  press, where the ring of dye on the fast glass stands. 0.93 and 0.96 added.
