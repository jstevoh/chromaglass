# 43. Visuals for a musician's release (asked 2026-11-07)

Asked 2026-11-07, from the revenue research the same day: sell musicians the looping and
full-length visuals a release now needs (a Spotify Canvas, a YouTube visualizer, vertical
cuts for Shorts, Reels and TikTok), either as something the app renders itself or as a
done-for-you service. **The owner picked the shape on 2026-11-07 (43-0): the Release kit in
Home first, then a small done-for-you test.**
The research behind it, with its sources, is in the owner's shared files
(`research/release-visuals-2026-11-07.md`); the numbers below are the ones the plan rests on.

**What a release asks for.** Spotify Canvas: 9:16, 3 to 8 seconds, 720 to 1080 px tall,
MP4, looping, no lyrics or speech, no intense flashing, nothing important at the edges
(Spotify's Canvas guidelines). YouTube "visualizer": the whole track, 16:9, 1080p or 4K,
with the audio. Shorts, Reels, TikTok: 9:16 at 1080x1920 with the audio, 15 to 60 seconds
in practice (Shorts allow 3 minutes). Apple Music album motion: albums and EPs only, a
square and a 3:4 loop of equal length whose first frame matches the cover, 8 to 35 seconds,
delivered through the distributor, with codec rules that the distributors' own pages
disagree on (H.264 or ProRes).

**What the app already does.** Render a song (§6) is half of it: a frame-exact, offline
film of the loaded song at 720p, 1080p or 4K, 16:9 only, unmarked in the app, and the
terms already give the person the renders for monetised use (`public/terms.html` §4). That
is a YouTube visualizer today. What it lacks for the rest: a portrait or square plate (the
live stream's portrait is a crop, 37x-4c; 34f asks for the plate rendered at 9:16, and
#538's Record frame is open and stalled), a seamless loop of a few seconds, a cut of the
song's best part, and a palette from the cover.

**What the market pays.** Self-serve visualizer sites are cheap: SongRender sells one
1080p video for $5, five for $20, twelve for $40, or $15 to $30 a month, and its maker
reports about $700 a month in revenue (Indie Hackers); Videobolt, Renderforest, Specterr,
Neural Frames and Kaiber sit between about $6 and $40 a month; DistroKid gives its
members a stock-clip Canvas maker free. Done-for-you is where $20 to $100 a track lives:
Fiverr's Canvas gigs run about $10 to $50 at the bottom, $50 to $100 in the middle and
$200 to $400 at the top. So a per-track charge of $20 to $100 is a service price; a
self-serve render competes with $5.

**Why it could sell.** About 106,000 new tracks reached the streaming services every day
in 2025 (Luminate year-end), most of them from people with no video budget. Spotify says
a good Canvas has lifted streams by up to 120 % and saves by up to 114 %; its own 2021
study measured smaller averages (5 % more streams, 145 % more shares, 20 % more playlist
adds). None of the templated tools render a fluid that moves with the song frame by frame
from a real solver, in 4K, with no subscription and no mark, which the app already does.

**Physics.** A real fluid does not repeat, so a seamless loop is an edit of the finished
film, never of the plate: find two frames a loop length apart that nearly match, and
crossfade the film's own frames across the seam. The plate shader is untouched and fakes
nothing. A loop that needs less of a crossfade (a periodic stir locked to the bar) is 43b-2.

## Items

- **43-0. The owner's call: who renders it, and in which tier.** **Decided 2026-11-07:
  (a), then (b).** The Release kit goes in Home with no per-track charge, and once it ships,
  the done-for-you test at about $49 a single and $129 an EP, capped at ten orders a month
  (43f); (c) is not built. Three shapes, from the
  research: (a) a self-serve **Release kit** in the app, in Home, with no per-track
  charge ("every release's visuals for $29, once"; Home was $35 until 23.21); (b) a done-for-you **Render for
  release** service at about $49 a single and $129 an EP, fulfilled with (a) on the
  owner's Mac and approved by the owner before it is sent; (c) a per-track unlock on the
  free site at $5 to $9. The research recommends (a) first and (b) as a small paid test on
  top of it; (c) adds a third way to pay and is priced against SongRender's $5.
- **43a. Portrait and square renders.** *(S.)* Render offers 1080x1920, 720x1280 and
  1080x1080 beside the landscape sizes: the plate rendered at that aspect, not a crop
  (34f's rule), the free site still capped at 720 px tall with its mark. Phone: the
  phone has no Render today (only Record, in `PhonePlay.tsx`); 43c brings it there.
  Found 2026-11-07: `RENDER_SIZES` already offers Square 1080 and Vertical 1080, and the
  plate fits its dish at any aspect (`layerDish`, `src/gpu/wgsl/plate.ts`), so what is left
  is the free site's 720x1280 (its short side under the cap) and the check below, which
  is Claude's and not yet written; the size goes in with 43c's brief.
  *Measure:* a new check renders two seconds at 1080x1920 and reads back an MP4 of
  exactly that size whose plate reaches all four edges (no letterbox rows of black), on
  the Mac shard; `panel` for the new choice.
- ~~**43b. A seamless loop, for a Canvas.**~~ **Shipped 2026-11-07** (`src/lib/loopSeam.ts`,
  `src/app/loopRender.ts`, `RenderPanel.tsx`; `npm run loopseam` 14/14, `npm run loopseam -- --app`
  3/4 on the Mac; story in [`docs/plan-shipped.md`](../plan-shipped.md) §43b).
  - **43b-3.** The crossfade's own frames step about 3.4 times the median on the made-up
    film (the fade carries the whole distance between the two picked frames across half
    a second), which the seam line does not see and the cut-inside line allows up to 8. If the picked pair on a real plate is far
    apart, the fade reads as a blur once a loop: measure the fade's largest step against
    the median on the Mac once 43b renders, and lengthen the fade or search a wider
    window if it shows. Proposed; after 43b.
    **Measured, and part shipped (19ak-35c, #1260, 2026-12-06):** on the Air Classic's 4 s
    loop, its median step halved by #1247 to 0.066 grey levels at 16x16, stepped 0.20 to 0.24
    a frame through the linear fade and read a seam of 0.26 (3.9x, red). Not the codec's
    keyframe (the step into frame 60 is 0.082) and not the two canvas paths (0.055 at the
    switch). The fade now eases in and out (smoothstep: its last step 0.13, its peak 0.30,
    4.5x), and the loop's last frame is a keyframe like its first: seam 0.20 (3.0x), 4/4 lines.
  - **43b-4.** The seam passes at exactly 3.0x. What is left is the film's own step at the cut
    (the check's song kicks every 15 frames, half a second) and two keyframes' coding of it.
    `pickSeam` picks only on the two frames a loop apart; weighing the step at the cut too
    (a start whose seam falls between kicks) would give the line room, but the picker's spec
    in `npm run loopseam` pins its rule, so it is a check change and the owner's call.
  - **43b-2.** A periodic stir locked to the bar, so the plate itself comes back close to
    where it started and the crossfade has less to hide. Proposed; after 43b.
- **43c. A Release kit: one choice, every file.** *(M.)* "For a release" in Render makes,
  from the loaded song and look: the 16:9 full-song film (§6 as it is), the 8 s 9:16 Canvas
  loop (43b), and a 30 s 9:16 cut with the audio from the loudest stretch (a fade in and
  out at the ends), named `<song>-canvas.mp4`, `<song>-short.mp4`, `<song>-youtube.mp4`, and
  a note of which file goes where. Phone: "Render for a release" beside the phone's
  Record, calling the same lib function as the desk (a render can take minutes, so it
  says so and keeps the screen awake).
  *Measure:* the check from 43b on the loop, and the cut's length, audio track and size.
- **43d. The cover sets the colours.** **Shipped 2026-11-15** (`npm run picturepalette`):
  "Palette from a picture or video" on the Dyes panel and the phone's Dye sheet takes any
  picture or video file's four main colours as the dyes, "From picture" in the palette list
  (lib/picturePalette.ts). The story is in `docs/plan-shipped.md` §43d. Open from it:
  - **43d-1a** (S, open): a video loaded by the assistant arrives as `/assistant-media/<token>` with no file extension (`src/app/mediaNow.ts`), and `paletteOfFile` detects videos by file extension when handed a string URL (`src/lib/picturePalette.ts`). Pass the media kind or inspect content-type so served videos can offer **Use its colours** too (and optionally sample the current frame of a live camera or shared window).
  - **43d-2. The song's own cover.** *(S, with 17's files.)* A played file's embedded cover
    art (ID3 APIC, MP4 `covr`, FLAC picture) as the palette when the song starts, behind a
    switch, off by default. *Measure:* a test file's cover gives the cover's colours.
  - **43d-4. The cover poured first, for a loop.** *(S, after 43b.)* The second half of 43d
    as first written: on a Release kit render the cover can also be poured in as the first
    dye (`injectImage`) so a loop opens on it, as Apple's motion art asks. *Measure:* the
    film's first frame is closer to the cover than a plate from the default look's.
  - **43d-7. A recolour by a real rinse.** *(M.)* 43d-6's eight seconds reuse Go's handover,
    which thins the dye already laid to 2% by a rate no liquid has: a shortcut. On a real
    plate the old colour leaves only by being carried off or out-poured: clear medium flowed
    in from the rim that displaces the dyed liquid (the solver's own advection and the
    rim's drain), or the new dyes poured in amounts that dilute the old by mass. Build that
    and drop the thinning from the recolour. *Measure:* `pictureplate`'s 20 s line from a
    rinse alone, and that the dye's mass leaves through the rim, not in place.
  - **43d-8. A pale palette dims the plate over a minute.** *(S, found by 43d-6.)* With The
    Starry Night's four pale, low-chroma dyes on Classic the lit share of the plate fell
    from 81% to 64% at 60 s and 53% at 90 s (a look's own dyes: 76% to 71%). Find whether
    the dye regulator reads a pale dye as "enough" sooner, or the plate lights it under the
    threshold, and keep a pale palette as lit as a vivid one. *Measure:* the lit share at 90 s
    with the Starry Night cover within 10% of the look's own.
    - 2026-12-25, #2150: (2026-12-25, no code changed): blocked on Mac GPU availability during the deploy queue (run `51714868762` `open` shard held the Mac past 15 min, with `51722008574` and `51723158413` queued behind it), so Classic could not be measured over 60–90 s on Metal WebGPU to prove `scripts/palepalette.mjs` red on `main` before fixing. Source inspection ruled out the dye regulator (reads `dye.a` only, never `dye.rgb`); pure-Node Beer–Lambert math shows `pow(unit, 2.8 * d.a)` crushes muted/pale dyes under `y < 0.08` or `c < 0.04` where Classic's vivid dyes stay lit (`seenOnBothGrounds` checks `deltaE >= 40` at depth `1.0`, not `2.8 * d.a`). Re-run when the Mac deploy queue is clear to capture the live 0–90 s `y`/`c`/`meanDensity`/`dye` readings on Classic (own vs Starry Night cover), prove `scripts/palepalette.mjs` failing on `main`, and fix the measured loss.
    - 2026-12-25, #2332: (2026-12-25, no code changed): blocked on Mac GPU availability during the deploy queue (run `51714868762` `open` shard held the Mac past 15 min, with `51722008574` and `51723158413` queued behind it), so Classic could not be measured over 60–90 s on Metal WebGPU to prove `scripts/palepalette.mjs` red on `main` before fixing. Source inspection ruled out the dye regulator (reads `dye.a` only, never `dye.rgb`); pure-Node Beer–Lambert math shows `pow(unit, 2.8 * d.a)` crushes muted/pale dyes under `y < 0.08` or `c < 0.04` where Classic's vivid dyes stay lit (`seenOnBothGrounds` checks `deltaE >= 40` at depth `1.0`, not `2.8 * d.a`). Re-run when the Mac deploy queue is clear to capture the live 0–90 s `y`/`c`/`meanDensity`/`dye` readings on Classic (own vs Starry Night cover), prove `scripts/palepalette.mjs` failing on `main`, and fix the measured loss.
    - 2026-12-25, #2467: (2026-12-25, no code changed): blocked on Mac GPU availability during the deploy queue (run `51714868762` `open` shard held the Mac past 15 min, with `51722008574` and `51723158413` queued behind it), so Classic could not be measured over 60–90 s on Metal WebGPU to prove `scripts/palepalette.mjs` red on `main` before fixing. Source inspection ruled out the dye regulator (reads `dye.a` only, never `dye.rgb`); pure-Node Beer–Lambert math shows `pow(unit, 2.8 * d.a)` crushes muted/pale dyes under `y < 0.08` or `c < 0.04` where Classic's vivid dyes stay lit (`seenOnBothGrounds` checks `deltaE >= 40` at depth `1.0`, not `2.8 * d.a`). Re-run when the Mac deploy queue is clear to capture the live 0–90 s `y`/`c`/`meanDensity`/`dye` readings on Classic (own vs Starry Night cover), prove `scripts/palepalette.mjs` failing on `main`, and fix the measured loss.
  - **43d-9. `seedPresetScaled` is never called.** *(XS, found by 43d-6.)* The scaled twin
    of `FluidSimulation.seedPreset` has no caller anywhere in `src/`, so 43d-6 left it
    seeding from the look's own dyes. Delete it, or route it through `seedDyes` if a caller
    is planned. *Measure:* `grep -rn seedPresetScaled src` finds nothing, or finds a caller
    that passes the lock.
- **43e. Apple Music motion art.** *(S, after 43c.)* A square and a 3:4 loop of equal
  length from the same render. Before building, settle the codec with the distributors'
  current pages (H.264 versus ProRes, which WebCodecs cannot write).
- **43f. A done-for-you test, if the owner picks (b).** *(S, mostly not code.)* A store
  product for one single and one EP, an order form (the song, the cover, three looks the
  buyer likes from the gallery), and a runbook: Claude renders the kit on the owner's Mac,
  puts it on one page, the owner approves, the buyer gets a link. Capped at ten orders a
  month for the first two months. *Measure:* orders, refunds, and the owner's minutes per
  order, written into the shared files after each month.
- **43g. A page for musicians.** *(S, copy.)* A section of the landing page (§34a) or
  its own page: a song with its three files side by side, what each is for, and the price
  shape the owner picked. §37's musician audience and its channels carry it.
- **43h. Measure the demand before the spend.** *(S, no code.)* Keyword Planner volumes
  for "spotify canvas maker", "music visualizer", "visualizer for my song" and similar
  (the revenue research had 3 of 17 keyword volumes), and 37l's links on the musician
  page so a kit sale is traced to its channel.

**Order.** 43-0, then 43a, 43b, 43c (the release kit is the build); 43h alongside; 43f
only if the owner picks (b); 43d and 43e after the kit is in people's hands.
