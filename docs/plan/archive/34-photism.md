# Archive: 34. What Photism showed: the page and the app (asked 2026-10-22)

The closed items of [`docs/plan/34-photism.md`](../34-photism.md), moved here whole by `node scripts/planarchive.mjs`
and kept for reference. Ids are unchanged: `grep -rn '<id>' docs/plan/` finds an item here or
in the live file. Stories moved before 2026-11-21 are in `docs/plan-shipped.md`, under the same numbers.
- **34a. A landing page before the sign-in wall.** *Shipped (2026-10-22), first version*: `Landing.tsx` before the sign-in, `npm run signin` holding it; the owner's look is `docs/judging.md` §62. Story in `docs/plan-shipped.md` §34a (moved 2026-10-29, 19m-2).
- **34a-7a. OSC and Art-Net are Pro.** *Shipped (2026-10-30, the owner's yes on the card of
  2026-10-29; story in `docs/plan-shipped.md` §34a-7a).* `npm run tiers` 4b and 4c.
- **34a-7f. The rig's wires, checked without the rig.** **Shipped** (`npm run rig`, `scripts/rig.mjs`):
  the real show server with a Pro key; every OSC address on `/pro`, sent as Resolume, TouchDesigner
  and Max send it, arrives as the message the page acts on; the page's `lights` leaves as an
  ArtDmx universe at the set rate; a desk's universe arrives as settings; and in the built app an
  OSC setting, a desk fader, a MIDI fader (past soft takeover) and a DAW's 120 BPM clock move the
  page, and an OSC setting lights the controller's ring. All 33 lines green: no
  claim on `/pro` was found broken. The plate's colours on the fixture and the blackout on the rig
  need a plate that reports its dye, so they run on the Mac (`RIG_PLATE=1` elsewhere). The
  programs themselves are `docs/judging.md` §93, one sitting with free versions.
- **34a-6a. The channel's ids.** *Shipped (2026-11-08): all six on the channel, Public, ids
  in `siteFilms.ts`; story in `docs/plan-shipped.md` §34a-6.*
- **34a-8. The YouTube channel, linked from the landing page.** *Shipped (2026-11-08, the owner's ask;
  story in `docs/plan-shipped.md` §34a-8).* `npm run signin` 11b.
- **34a-8a. The films themselves on the page.** *Shipped with 34a-6 (PR #679, carried from #729): the row
  "Six records from the 1920s" sits under the looks, and each card opens its film from the
  channel on the page itself.*
- ~~**34a-6b. Later:** the hero could cross-fade the loops instead of the stills.~~ *Shipped as 34a-2's filmed loop (2026-11-21).*
- ~~**34a-7d. Network displays cannot start over the Wi-Fi.**~~ **Shipped**, not judged, taken as shipped 2026-11-29 (54h-2). The show server now serves them over
  https (14m-https, shipped); "more screens on other computers" can be sold once the owner has seen
  a TV or a second computer take it (judging §136).
- ~~**34a-7g. Resolume sends its own OSC addresses.**~~ **Shipped**, not judged, taken as shipped 2026-11-29 (54h-2). **Page half shipped** (`/pro`'s "OSC in" card and
  `docs/guide.md` § OSC, "From Resolume"). Resolume's manual allows what was needed: its OSC output
  mirrors its own address space (`/composition/layers/1/video/opacity`), and a custom output address per
  control is set in Shortcuts → Edit OSC ("Custom OSC Messages",
  <https://resolume.com/support/en/osc#custom-osc-messages>), with the destination (Localhost, outgoing
  port 9000) in Preferences → OSC. No bridge is needed. Both texts give the five steps and one address,
  `/chromaglass/setting/audioImpact`. Ranges (`src/lib/deskPins.ts`, which the sanitizer clamps to): a
  slider's 0 to 1 is one to one for `audioImpact`, `dimmer`, `bloom`, `turbulenceScale`, `plateRock`,
  `automateRate`; `globalSpeed` (0 to 0.3) tops out at 30% of the slider and `macroZoom` (1 to 16) stays at 1.
  Not yet tried in Resolume itself (`docs/judging.md` §93 step 2).
- ~~**34f-5.**~~ **Shipped**, not judged, taken as shipped 2026-11-29 (54h-2). *(S; the owner's Mac.)* Instagram and TikTok take the MP4 from the share sheet:
  whether they accept Chromium's and Safari's own H.264 mux is judged by posting one
  (`docs/judging.md` §133), not by a check.
- ~~**34a-6d**~~ **Shipped (#909).** **The films to modern ambient music.** *(The owner, 2026-11-21: "we need to move
  all of the demo videos off of the old recordings. The quality is just too low.")*
  **Shipped (2026-11-22):** the webpage's six loops, the TV samples (release `tv-films-1`)
  and four of their channel copies on Scott Buckley's CC BY 4.0 library, each on the look its
  record had. `public/landing/films/SOURCES.md` has each page, licence line and checksum.
  The 1920s films stay on the channel and 34a-6c's disputes stand.
- ~~**34a-7b**~~ **Shipped (#1165): the Terms now name what Pro ships and say planned features are not part of a purchase until they ship.** **The Terms' Pro line promises what does not ship.** `public/terms.html` lists
  multi-projector edge blending, Syphon, Spout, NDI and MIDI out under Pro. Legal text, so the
  owner's words: make it name what ships and say the rest arrives as updates.
- **34a-9b. The store itself closed too.** *Done (2026-12-09, the owner's OK):* the four live
  products (Home, Home to Pro, Moiré Pack, Pro) were unpublished to Draft in the store's
  dashboard, so an old checkout link or bookmark now opens the store's 404 (Home and Pro checked).
  Reopening: publish the four again, then set `SALES_OPEN` true.
- ~~**34a-9e. Acid Trip's comb stripes along dye edges**~~ in a 768² Song film (Cut and Run,
  2026-12-09). *Fixed (2026-12-10):* the soap's surface flow (marangoniFlux) heaped the
  dissolved dye where it converged into lines a cell or two thick, 3 to 6 times as dense as
  poured; on a tipped plate (Acid Trip's Plate Upright 0.25) the line's weight dripped
  Rayleigh–Taylor fingers whose spacing was the heap's width, which only the carry's
  numerical diffusion set. The lab: soap + tip combs, soap flat heaps without teeth, tip
  alone neither. The owner chose dissolved colour (2026-12-10): a face carries the share
  min(1, H/dx·(1 − ρ_into/ρ_from)) of the giver's column, all of it onto clear water and
  an exchange of D = u·H (H the 2 mm gap) between dyed columns, in up to four dye passes a
  soap substep. `npm run soapheap` 6/6: densest 3.00× → 0.84×, ripple 1.89 → 0.033 (no soap
  0.034); `npm run soap`: a drop's own colour still blows out onto clean water (44%), a drop
  into an even pool opens no hole (1.7%, was 99.5%), the dye's burst spread 2.0e-4 at 128²
  and 1.96e-4 at 256². Owed: the 768² Acid Trip film after it on the owner's Mac (34a-9e-3).
- **34a-9i-2. Five more looks mixed their colours to one, as Cyberpunk Neon did.** *Done
  (2026-12-11):* every look read on the owner's Air with `npm run neonmix -- --survey all`
  (silent, 384², seed 1, the circular spread of the dye's hue over the dish after a minute
  against the start), then each motor pulled in turn, the pulls repeated (within 4 points).
  Acid Trip kept 9% (the stirring stick at 0.8 most of it, Centre Gravity and the heat lift the
  rest), Macro Bead 23% (the stick alone), Stardust Collapse 39% (the stick, the heat lift and
  its pull to the middle, which mixes in the measure of its weight), Fractal Dream 44% and Aurora
  Borealis 57%: on those two the plate was tipped 15°, and dyed water, denser than clear, runs
  downhill as a gravity current and overturns the layer the whole time. Now: Acid Trip no stick,
  pull or heat lift (83-87%); Macro Bead no stick (91%, twice); Stardust Collapse no stick or heat
  lift and its pull 0.55 → 0.1, so the motes still spiral in (89%); Fractal Dream flat and no
  stick (97%); Aurora Borealis flat (96%). The four that lost their stick trade the music's mids
  stir for a stir on a hit (presetsBeat.ts, as Cyberpunk did), in place of one of their three answers
  to the drums: Vorticity Confinement on Stardust Collapse's kick and Fractal Dream's snare, Oil
  Tension on Macro Bead's tonal mids. `npm run neonmix` holds all
  five at 80%, with Acid Trip's old recipe as a second control; floodprobe prints the hue spread.
~~**34b-6c**~~ **Shipped** 2026-12-14 (the owner, from a screenshot of the Cues panel: "make the
presets selections bigger and centered. I do like the text - lets bring that back"): a look chip
can carry its name under it (`LookChip`'s `labelled`, 12 px, two lines at most, aria-hidden since
the button already names it). The Cues set and Your saved looks are a grid of equal cells at least
68 px wide sharing out the panel's width, so the rows sit centred (four to a row in the deck's
304 px panel, three in a narrower column), each a 56 px chip (twice the 40 px chip's area) with
its name; the phone's Looks sheet the same at 64 px, three to a row on a 390 px phone, a saved
look's Save and Delete under its name. Checks: `desk`, `setlist`, `saves`, `switches`, `layout`,
`readable`, `phone`, `looksgrid -- --owed=preview` (stills line).
- **34f-3.** — **Shipped** 2026-12-18, #1741 (`docs/plan/log/2026-12/18-34f-3-render916.md`). *(S.)* Render a song at 9:16. `render.ts` and `plate.begin` take any width and
  height already; the Render panel offers landscape sizes only. Add 1080 × 1920 and 720 × 1280
  beside them (the free site's 720p ceiling and mark apply), then measure the 3-minute render
  that §6 still has not.
  - 2026-12-18, #1741: `src/hooks/useSongRender.ts` needed the portrait-aware free-tier ceiling fix alongside `src/components/RenderPanel.tsx` so full-song portrait renders on `?tierGates=1` stay `720x1280` instead of being clamped to `1280x720`. Browser/GPU execution (`npm run quick` browser harnesses and a live app 5 s `720x1280` GPU render) waited 16.5 minutes behind Mac deploy `50401094472` on `owner-mac` and was stopped per the 15-minute queue rule; owed check lines are recorded in `docs/plan/needs/34f-3-render916-check.md`.
- **34c. An analyzer look.** — **Shipped** 2026-12-19, #1781 (`docs/plan/log/2026-12/19-34c-analyzer.md`). *(M.)* Producers like to see the sound itself: spectrum,
  scope, spectrogram and a stereo goniometer, as a Mixer row (§11) over the plate or
  alone. Built from the same bands the plate already hears. Fast readings only (the
  owner's patch rule). Phone: the same row in the Mixer sheet.
  - 2026-12-19, #1781: The live ear (`useAudioAnalyzer.ts`, out of territory) produces mono `timeDomainData` from a single `AnalyserNode`, so `MixerAnalyzer` plots `L = R` along the Mid axis until optional `leftTimeDomainData`/`rightTimeDomainData` channels are provided on `AudioData`. Permanent browser check lines for the Mixer analyzer and phone `Segmented` picker are tracked in `docs/plan/needs/34c-analyzer-checks.md`.
- **34b-1s** — **Shipped** 2026-12-20, #1829 (`docs/plan/log/2026-12/20-19k-21-inktitle-thin-split.md`). (S, Claude, shipped here) stills for the stacked looks draw both plates.
- **34e. A drawn automation lane per setting.** — **Shipped** 2026-12-22, #1982 (`docs/plan/log/2026-12/22-34e-drawn-automation-lane.md`). *(M–L.)* Photism lets a user draw a
  curve for a setting and play it with the song. §13's DAW bridge covers a DAW's own
  lanes, and the sequencer (§10) covers cues; neither lets a user draw a curve on the
  site. A lane on a song's timeline, bound to a setting by the same learn flow as MIDI
  (§5), saved with the song map. Phone: lanes are read and switched there, drawn on
  the desk. Waits on the sequencer's cue model; no default look changes.
  - 2026-12-22, #1982: the owed node checks are in `npm run score` (10 lane checks:   clamp, normalise, sampling, steps, a drag both ways, a slow drag, parse,   `withParsedLanes` with a raw-lane control, `shiftSongMap`). Still owed in   `docs/plan/needs/34e-automation-lanes-check.md`: the desk and phone render of   `AutomationLanes` and the remote score map's lane round trip.
  - 2026-12-22, #1982: check owed in `docs/plan/needs/34e-automation-lanes-check.md` (Claude   writes permanent checks). Measured via `scratch/check-34e.mjs`, plus `score`,   `songs`, `learn`, `panel`, `desk`, `panelkinds`, `phone`, `lint`, `sizes`.

- **34f-4.** — **Shipped** 2026-12-22, #1956 (`docs/plan/log/2026-12/22-34f-4.md`). *(S.)* The clip on the phone is the same slice (a phone screen is nearly 9:16, so it
  loses about 18% of its height). Where a phone is held in landscape it is the 16:9 case:
  tell it to turn the phone, or draw the stage at 9:16 as the desk does.
  - 2026-12-22, #1956: Browser checks (`npm run phone`, `npm run clip -- --app`, and the browser half of our   scratch check) waited more than 15 minutes on the Mac deploy/runner queue (`run 51096057387` on   `owner-mac`, then `run 51106200315` on `reelreader-mac-2`), so they were stopped and listed   under Left for a follow-up run once the Mac is free.
  - 2026-12-22, #1956: check owed: assert `phone-record-turn` and `play-record-turn` appear at 844 × 390 with   Portrait 9:16 (26%), update to 32% at 667 × 375, and hide upright (390 × 844) or on Screen as it   is.
