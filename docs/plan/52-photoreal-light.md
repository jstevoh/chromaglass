# 52. Light and lens as a photograph sees them (asked 2026-11-28)

*Asked 2026-11-28 by the owner, after the foam takes still read "like a cartoon vs. a
photograph": "I want things to push the absolute limits of what GPUs can render real time.
We will have a really capable GPU very soon." Then, the same evening: "lump as much of this
together as possible and push things through asap." The page for the owner, with the
architecture drawn and the tiers: https://claude.ai/artifact/HGTMW1spKbn1pB4N5xog4v*

**What the audit found** (main 0e3cee5; the code audit with file and line for every claim is
in the project's shared files, `photoreal-2026-11-28/audit-code.md`). The physics underneath
is mostly real (the dye is Beer–Lambert absorbance, the soap film has a CIE spectrum, the
foam film a thickness), and the last steps of the drawing undo it:

- every pass works in 8-bit display values, and the saturation grade clips every pixel to
  0–1 (`saturate3`, `wgsl/plate.ts`, called once per display output), so no highlight is
  ever brighter than a white wall, and the camera's bloom, depth of field and grain work
  from that clipped 8-bit picture;
- gamma 2.2 by hand, no tone curve but the camera's ACES fit on display values, an sRGB
  `bgra8unorm` canvas with no colour space and no tone mapping (`gpu/stage.ts`), even on a
  screen with HDR and P3;
- five unrelated height sources and no one surface per layer; refraction everywhere a
  sideways nudge of texture coordinates (`dropLens.ts`, `wgsl/camera.ts`); no environment,
  so speculars come from a fixed corner, a two-colour room or a box;
- the thin film's default is an RGB cosine rainbow; the real spectral table is off in every
  look; caustics are traced but no shipped look turns them on; the camera pass is on in no
  shipped look;
- quality tiers pick only grid size and pixel ratio; no tier turns any shading on or off;
- the GPU is asked for two optional features (timestamps, filtered 32-bit textures), not
  `shader-f16`, `subgroups` or an HDR canvas.

Reference reads with reelreader's structure read (0.2.3): 24 references and the owner's foam
film give a median illustrated index of 0.26 (0 photographic, 1 drawn), the foam film 0.18
with 64 speculars a frame; our Foam Light read 0.45, 0.36 with the back foam
(`photoreal-2026-11-28/refs-structure-reads.md`). What the read could not measure (dynamic
range, container facts, noise against grain, bokeh, refraction, specular consistency,
thin-film order) went to reelreader's own plan as R-50 to R-61 (jstevoh/reelreader#26).

**The architecture.** One light-and-lens layer every look draws through: the solver's
fields → one surface per layer → lights as objects → the wall view (lamp, plate, objective
pupil, wall) or the macro view (a camera ray reflected and refracted) → the scene in linear
HDR light → a physical lens → a sensor → a finish to the screen (HDR and P3 where it has
them) or the projectors (SDR). Every change to how looks draw goes behind a **Light**
setting, Classic (today's picture) or Physical, until the owner judges the films.

**The work, folded into as few PRs as the owner asked** (each its own thread):

- ~~**52-2a**~~ **Shipped (#1140).** **Where Light rests.** Decided (the owner left it to the project, 2026-11-28, after
  the films of six looks at 0, 0.5 and 1, `docs/judging.md` 162): the default stays 0, so
  Classic is untouched, and a look whose highlights clip in the app rests at 1, beginning with
  Milk Marble and Cyberpunk (34.8% and 4.05% of the app's pixels clipped at 0, none at 1; 0.2%
  and 0.15% at 0.5). Then every look measured in the app the same way (`scripts/looks.mjs`
  now reads the clipped share of the app's frame at both ends of a setting: `LOOKS_AB=lightModel
  npm run looks`, the Mac, 2026-11-29): at Light 1 every look clipped 0.00% but Foam Light
  (0.04%). A look rests at 1 when more than 4% of its frame clips at 0 (Cyberpunk's 4.05% in the
  films, the least yet called burning out) and the white cut is a highlight, not a ground meant
  white: Milk Marbling (63.9%), Cyberpunk, Soapy Mess (4.34%) and Crowd Plate (4.27%)
  (`src/presetsLight.ts`, laid last, after the owner's looks; `npm run plate` holds the list:
  each name still a look, at 1, and no other look above 0). Left at 0: Roy (37.6%, its white is
  the comic panel's paper), Foam Light (52-2f), and the looks under the line (Ferro Paint 2.14%,
  Magnet Garden 1.11%, Galaxy 0.99%, the rest under 0.8%). **Shipped** (this PR). Open:
  52-4's surface reaches a look above 0 once it is on main, so these four then want their own
  before and after pictures again. Asked with it: Light is a look's setting today (a Go to a
  saved look sets it back to that look's own); if it should be the room's, it joins `RIG_KEYS`
  (lib/lookFade.ts).
- **52-2b. Exposure.** `PHYSICAL_EXPOSURE` is 1, fixed. A dial, or the plate metered as a
  camera meters it (the mean under the lamp held at a set level, slowly), so a dark look
  and a bright one are both exposed for.
  - **52-2b audit (2026-12-12 on `origin/main` `a29fb80f`, no source or check code changed —
    blocked on owner decisions, cross-domain exports, real-GPU judging, and Claude Code check
    ownership):**
    1. *Owner decisions & real-GPU eyes:* the item poses an unresolved choice ("A dial, or
       the plate metered as a camera meters it", while `docs/plan/53-speed-then-visuals-2.md`
       step 24 lists "exposure as a meter"). Requires deciding: (a) manual dial vs.
       slow auto-meter vs. both; (b) naming, range (stops vs. linear gain), default, and UI
       placement beside the existing `exposure` setting (`src/types.ts:1042`, histogram
       dye-floor exposure in `src/engine/frame/macro.ts` and `LookSections.tsx:1011`);
       (c) if metered, the target mean level ("a set level"), slew rate ("slowly"), gain
       clamps so black-ground / dark-field looks do not lift noise into grey, and
       interaction with `flashGuard` (`src/lib/flashGuard.ts` `sampleTiles`, `wgsl/probe.ts`,
       `dimmerGain` in `src/engine/frame/present.ts:289` and `52-3e`'s open HDR-metering
       question); plus real-GPU eyes (`docs/judging.md`) across dark/bright looks and
       SDR/HDR (`52-3`).
    2. *Cross-domain exports:* replacing constant `PHYSICAL_EXPOSURE` (`1` in
       `src/gpu/wgsl/physicalLight.ts:103`, read by `tonedOf`, `shownOn`, and
       `src/gpu/wgsl/post.ts:271`) with a runtime exposure changes shared `PHYSICAL_WGSL`
       uniform contracts across `PLATE_FIELDS` (`src/gpu/wgsl/plateFields.ts`, `plateUniforms.ts`,
       `glint.ts`, `focus.ts`, `projectorLens.ts`), `POST_FIELDS` (`src/gpu/wgsl/postFields.ts`,
       `post.ts`), `CAMERA_FIELDS` (`src/gpu/wgsl/cameraFields.ts`, `camera.ts`), and
       `scripts/opticsmsl.mjs` (`mac/` `optics.msl`); adding a dial or plate meter also
       crosses `src/types.ts`, `src/lib/` (`lightModel.ts`, `settingsMap.ts`, `lookFade.ts`,
       `midi.ts`), `src/engine/`, and `src/components/` (`LookSections.tsx`, `RemoteControl.tsx`,
       desks/phone).
    3. *Check ownership & no brief/red check on `main`:* no Claude Code brief or red check
       for `52-2b` exists on `main`. `scripts/hdr-entry.ts:7,43` and
       `scripts/hdrscreen-entry.ts:8,77` bind `PHYSICAL_EXPOSURE` as a pipeline constant,
       `scripts/hdr.mjs:453` regex-checks `src/gpu/wgsl/post.ts` (`physDisplay(c * ...)` and
       `tonedOf(plain)`) and asserts under-knee Classic parity across plates (`0 of 25963
       pixels` > 1 level), and any new dial affects `scripts/panel.mjs` / `desk.mjs`.
- **52-2d. Most looks have no light past the lamp.** Found drawing the first look both ways:
  Classic's plate was 58.5% bare lamp and 0% brighter than it, so Light only moved its
  ground. What Light shows is the highlights a look has (Glitter, the side lamp, the thin
  film's sheen, a caustic's focus), which 52-4, 52-5 and 52-8 bring to the rest. The whole
  survey (`npm run lightlooks` on the Mac, 47 looks at 0.25, 0.5 and 1, 2026-11-28): 28 looks
  have more than 0.5% of the plate past the lamp at Light 1 (most: Home Movie, Chemical Clock,
  Mushy Mushy, Cyberpunk, Poster 1969, Soapy Mess, Acid Trip, Velvet Underground, Comet,
  Stardust Collapse), 7 are mostly bare lamp (Home Movie 85.5%, Roy 68.5, Classic 58.4, Milk
  Marble 50.4, Saffron Lace 42.4, Clock Glass 36.4, Crowd Plate 34.9), the mean falls 0.5, 2.0
  and 6.1 levels along the dial and the body of every look is 99.98% the same or more. Open:
  the lab's order did not carry to the app, where of six looks filmed only Milk Marble and
  Cyberpunk clipped; why, and the same measure taken in the app for every look.
  - **52-2d audit (2026-12-12 on `origin/main` `9898d7b6`, no source or check code changed):**
    1. *Why the lab's order (`npm run lightlooks`) did not carry to the app:*
       - *Different metrics (`past` at Light 1 vs. `clipped` at Light 0) and uncapped
         `gradeOut`:* `scripts/lightlooks.mjs:112` ranks looks by `past` (`max > lampLevel + 2`
         at Physical `lightModel: 1`, `lampLevel = 224`), whereas the six films and
         `LOOKS_AB=lightModel npm run looks` (`scripts/looks.mjs:99`) read `clipped`
         (`max >= 254` at Classic `lightModel: 0`). In `src/gpu/wgsl/plate/display.ts:60` and
         `src/gpu/wgsl/physicalLight.ts:324,346-349`, `gradeOut` runs `saturate3`
         (`src/gpu/wgsl/plate/shared.ts:222-249`) with `top = 1.0` on Classic and
         `top = GRADE_TOP` (`64.0`) on Physical. On Classic, `saturate3` eases saturation down
         before any channel reaches `1.0`, while on Physical it pushes bright tinted lamp
         washes (`saturationBoost` 1.5–1.6 in `chemical-clock`, `mushy-mushy`, `poster-1969`,
         `soapy-mess`, `acid-trip`, `comet`, `stardust-collapse`) past `1.0` (e.g. for
         `[0.95, 0.72, 0.55]` at `s = 1.5`, Classic reads `[252, 170, 110]` — `0%` clipped —
         while Light 1 reads `[227, 152, 96]` > `226`, `past > 0`). Conversely, bare-lamp
         white `[1, 1, 1]` (`milk-marble` 63.86%, `roy` paper 37.58%) hits `>= 254` at Classic
         with `0%` past the lamp.
       - *Omitted `chain` (film stock and camera) in `scripts/lightlooks.mjs`:*
         `lightlooks.mjs:93,109` calls `lab.render` without `{ chain: true }`
         (`scripts/lab-entry.ts:1125-1126,1182`), skipping `WebGPUPostChain` (`stock`) and
         `WebGPUCamera`. On #1 `home-movie` (`lampGround: 1`, `lampWarmth: 3`, `stock: 0.85`,
         `stockType: 3`), `lampTint(3)` (`src/lib/lampKelvin.ts:114-129`, `display.ts:45`)
         gives `[1.363, 0.848, 0.377]`: without `stock`, Classic clamps bare lamp to
         `[255, 205, 49]` (`cut 85.5%`) and Light 1 puts red at `244` (`#1` `past`); in the
         app, Super 8 `stock` (`shoulder: 0.70`, `stockGate: 0.5`, `src/gpu/wgsl/post.ts:215-243,270-320`)
         rolls `1.363` down below `1.0` (`[221, 193, 25]` at Light 0 -> `0.00%` clipped in
         `52-2a`).
       - *Omitted back layer (`backPlate`), synthetic 9-disc `0.18 s` lay, and `keepPlate` /
         `bubbles`:* `lightlooks.mjs:78-91` lays 9 random dye discs for `60 * 0.003 = 0.18 s`
         instead of `seedPreset` + `11s/14s` settling (`scripts/looks.mjs:34-35,178`), never
         passes `backPlate: true` for `layerCount: 2` looks (`cyberpunk` `lighter`,
         `acid-trip` `exclusion`, `comet` `screen`, `stardust-collapse` `lighter`,
         `mushy-mushy` `multiply`, `home-movie` `screen` — where `cyberpunk`'s `4.05%`
         clipping comes from its two `lighter` layers crossing, `src/presetsLight.ts:45-48`),
         and omits `keepPlate` (`glint` flakes) and `bubbles`.
    2. *App-wide measurement status & check ownership:* `52-2a` (#1140) already added
       `clipped` (`max >= 254`) to `LOOKS_AB=lightModel npm run looks` (`scripts/looks.mjs:99,256`)
       and measured all 47 looks then in the app on the Mac GPU (`src/presetsLight.ts:23-66`).
       Still owed (Claude Code check ownership; plus Mac GPU queue currently held by active
       `deploy` shards on `owner-mac`): extending `scripts/looks.mjs` (or an app-side
       `past`/`mean`/`body` sweep on a paused frame across all 48 looks) to read `past`
       (`> lampLevel + 2` at Light 1) and `mean` alongside `clipped`, and deciding whether
       `scripts/lightlooks.mjs` should run with `{ chain: true, backPlate }` or stay a
       single-plate diagnostic.
- **52-3a. The real headroom from the native app**: the Swift app (`mac/`) reads
  `NSScreen.maximumExtendedDynamicRangeColorComponentValue` (it moves with the brightness
  slider) and hands it to the page as `ScreenProbe.reported`, so the top is the screen's and
  not an assumed two stops; whether WKWebView's WebGPU keeps `toneMapping: 'extended'` at all
  is the first thing to measure there (with 13-native-7). On the M5 Max: whether two stops
  clips at full brightness.
  - **52-3a audit (2026-12-12 on `origin/main` `82e94112`, no source or check code changed —
    blocked on `mac/` freeze, cross-domain exports, real-GPU / WKWebView measurement, and
    Claude Code check ownership):**
    1. *Not shipped on `origin/main` `82e94112`:* `src/lib/screenRange.ts:132` (`probeScreen`)
       still hardcodes `reported: null`; `mac/` has no call to
       `NSScreen.maximumExtendedDynamicRangeColorComponentValue`; `Screens.Display`
       (`mac/Sources/ChromaGlassShellCore/Screens.swift:49-94`), `Projectors.displays()`
       (`mac/Sources/ChromaGlassNative/Projectors.swift:81-88`),
       `mac/Sources/ChromaGlassShellCore/Resources/screens.js:30-31`, `Resources/bridge.js`,
       and `desktop/preload.cjs` carry no display headroom field; and
       `mac/Sources/ChromaGlassRay/RayFields.swift:114` only reserves a float in the `CGT1`
       tail comment for `52-3a`.
    2. *`mac/` frozen / out of scope & `13-native-7` dependency:* `52-3a` is primarily a
       native Swift app change (`mac/`) paired with `13-native-7` (`docs/plan/13-vj-software.md:365,460`,
       Tier N after `13-native-6` in `PLAN.md:201`), while `mac/` and `desktop/` may not be
       modified in this feed (`THE SHOW` rule).
    3. *Cross-domain exports & live state ownership:* passing `NSScreen`'s live EDR headroom
       from `mac/` (`AppKit` / `ChromaGlassShellCore` / `Resources/bridge.js` or `screens.js`)
       into `src/lib/screenRange.ts` (`probeScreen`) and `src/gpu/stage.ts` (`WebGPUStage`)
       requires designing a cross-domain bridge contract (`window.__CHROMAGLASS_NATIVE__` in
       both `mac/Sources/ChromaGlassShellCore/Resources/bridge.js` and `desktop/preload.cjs`,
       or a custom `window` / `screens.js` property). Because
       `NSScreen.maximumExtendedDynamicRangeColorComponentValue` changes with the brightness
       slider and screen moves, `WebGPUStage` (`src/gpu/stage.ts:68,87-96,129-137`, which
       today fixes `this.screen` once at construction) and optionally `RayFields` (`CGT1`) also
       need a dynamic headroom update path.
    4. *Real-GPU & WKWebView measurement + owner eyes on M5 Max:* `52-3a` requires measuring
       (a) whether `WKWebView` WebGPU preserves `toneMapping: { mode: 'extended' }` via
       `getConfiguration()` on an HDR display (cannot be verified in headless Chromium's
       `npm run hdrscreen` line 6, where `dynamic-range: high` is `false`), and (b) on the
       owner's M5 Max at full brightness, whether `HDR_HEADROOM = 2` (`src/lib/screenRange.ts:48`)
       clips (`docs/judging.md`).
    5. *Check ownership & no brief/red check on `main`:* no Claude Code brief or red check for
       `52-3a` exists on `main`. `scripts/macshell.mjs` (`macshell-windows.mjs`),
       `scripts/screenrange.mjs`, and `scripts/hdrscreen.mjs` have no `ScreenProbe.reported`
       bridge check or `WKWebView` `toneMapping: 'extended'` assertion.
  - 2026-12-19, #1787: on the Dawn plate the fix is small: `DawnPlate.swift` reads only   `maximumPotentialExtendedDynamicRangeColorComponentValue`, once at open (6b-10), and   `screenRange.ts` still reports `null`. Send the live `maximumExtendedDynamicRangeColorComponentValue`   to the helper whenever the screen changes it, and tone-map to that. Fits L5b (P3) if it has   room this week, else first after launch.
  - 2026-12-19, #1794: moved into tier N, before the launch if L5b has room.
  - 2026-12-19, #1792: on the Dawn plate the fix is small: `DawnPlate.swift` reads only   `maximumPotentialExtendedDynamicRangeColorComponentValue`, once at open (6b-10), and   `screenRange.ts` still reports `null`. Send the live `maximumExtendedDynamicRangeColorComponentValue`   to the helper whenever the screen changes it, and tone-map to that. Fits L5b (P3) if it has   room this week, else first after launch.
  - 2026-12-19, #1792: moved into tier N, before the launch if L5b has room.
- **52-3b. Colours wider than sRGB**: nothing in the scene is outside sRGB yet (every pass clamps
  light at none in sRGB primaries), so the P3 canvas shows the same colours. The thin film's
  interference, dispersion and the dyes' own spectra are wider; carry them in a wide space (or
  as negative sRGB) to the finish, which already encodes for P3.
  - **52-3b audit (2026-12-12 on `origin/main` `69264e74`, no source or check code changed —
    blocked on upstream spectral items, owner/Claude design decisions, `mac/` freeze, real-GPU
    judging, and Claude Code check ownership):**
    1. *Wide-gamut sources (`18l-1`, `52-7`, `52-5`, `filmTable`, `soapFilm`):*
       - *Thin film's interference:* `filmColour` (`src/lib/filmTable.ts:67-70, 91-106`) and
         `evalSoftBoxRgb` (`src/lib/soapFilm.ts:680-682, 705`) clamp negative linear sRGB to `0`
         (`lampLinear` on Airy soap film `0..1260 nm` reaches `-0.02284` unscaled and `-0.09138`
         at `gain = 4`); `optFilmRgb` (`src/gpu/wgsl/optics.ts:115-121`) computes unclipped
         linear sRGB (reaches `-0.01318` in sRGB, `-0.00293` in P3), but is only called by
         `optSpecular`, not wired into the live plate yet (`52-5`, `52-7`).
       - *Dispersion:* `src/gpu/wgsl/plateSurface.ts:272-274, 282` evaluates 3 primary bands
         (`SURF_BANDS = vec3f(610.0, 550.0, 465.0)`), explicitly deferred to `52-7`'s 8/16-band
         spectral integration (`opticsWgsl`'s 16-band weights `optBandRgb` reach `-0.17735` in
         linear sRGB, not wired into the plate).
       - *Dyes' own spectra:* `18l-1` / `52-7` / `53-19` ("Real dye spectra, after a basis
         study") remains open (`docs/plan/18-physics-3.md:5-21`); today's dyes (`src/lib/dye.ts`)
         and `spectralThrough` (`src/gpu/wgsl/plateLight.ts:111-125`) use 3 RGB channels or 6
         positive-weight bands and produce no negative sRGB.
    2. *Clamps across passes, design choices, and `mac/` (`THE SHOW`):*
       - `src/gpu/wgsl/physicalLight.ts` clamps `< 0` in `lightIn` (`max(c, 0)`), `lightOut`
         (`max(l, 0)`), `sceneOf` -> `physLight` (`pow(max(c, 0), 2.2)`), `toneCurve`
         (`max(l, 0)`), `toneCurveTo` (`max(l, 0)`), `shownOf`/`shownOn` -> `physDisplay`
         (`pow(max(l, 0), 1/2.2)`), and `p3Display` (`physLight(c)` then `physDisplay(p)` after
         `shownOn` already clamped `< 0`). `src/gpu/wgsl/plate/shared.ts:222-249` (`saturate3` /
         `gradeOut`), `src/gpu/wgsl/plateLight.ts` (`lightOf`/`displayOf`), `camera.ts:329-332,
         403`, `post.ts:271, 276, 319`, `plateThinFilm.ts:204-212`, `plateFoam.ts:217-224`, and
         `platePolar.ts:172, 179` also clamp `< 0` in sRGB.
       - Open architectural choices: (a) carrying "a wide space (or as negative sRGB)" across
         passes (negative sRGB cannot live in `bgra8unorm` or unsigned `2.2` display encodes; a
         wide working space like Display P3 or Rec. 2020 changes working primaries across every
         pass, `gradeOut`, `gradeMix`, `toneCurveTo`'s channel peak, and `pictureOut`); (b) gamut
         mapping vs clipping when `screenGamut == 0` and whether non-HDR P3 screens
         (`src/lib/screenRange.ts:82, 99`, `52-3e`) enable `display-p3`; (c) `scripts/opticsmsl.mjs:95-122`
         generates `mac/Sources/ChromaGlassRay/Resources/optics.msl` from `PHYSICAL_WGSL`
         (`toneShoulder`, `toneCurve`), so modifying `toneCurve` breaks `opticsmsl.mjs --check`
         unless `mac/` (frozen under `THE SHOW`) is updated.
    3. *Check ownership, regex pins, and real-GPU judging (`docs/judging.md`):*
       - No Claude Code brief or red check for `52-3b` exists on `main` (`scripts/hdrscreen.mjs`
         tests only non-negative sRGB).
       - `scripts/linearlight.mjs:153-155` regex-pins `lightIn`, `physLight`, and `physDisplay`
         in `src/gpu/wgsl/physicalLight.ts` to their exact `max(..., vec3f(0.0))` text.
       - `scripts/hdr.mjs:444-454` regex-pins `pictureOut(sceneOf(outColor), ...)`, `gradeOut`
         (`saturate3`), `glint`/`focus` `lightIn`/`lightOut`, `camera` `physDisplay`, and `post`
         `physDisplay`/`physLight`.
       - `scripts/filmtable.mjs:63-80, 142` pins `filmColour` to `FILM_PY` `0..255` sRGB hex and
         `plateWgsl` to `filmTableWgsl()`, and `scripts/soapfilm.mjs` pins `soapFilmRgb` to `0..1`
         sRGB.
       - Real-GPU eyes (`docs/judging.md`) on a Display P3 / XDR panel are required (headless
         Chromium reports `dynamic-range: high false, color-gamut: p3 false`).
- **52-3c. The stock and the camera toward the top**: after a film stock (its own shoulder
  meets white) and under a Classic camera finishing itself, an HDR screen shows the SDR
  picture. Give the stock's shoulder the screen's top, and route a Classic camera's frame
  through a finish that knows the screen.
  - **52-3c audit (2026-12-12 on `origin/main` `edf7eb63`, no source or check code changed —
    blocked on owner decisions, cross-domain exports, real-GPU judging, and Claude Code check
    ownership):**
    1. *Owner decisions & real-GPU eyes (`docs/judging.md`):*
       - **Film stock toward `screenTop` (`src/gpu/wgsl/post.ts:237-320`):** `curve(x, toe,
         shoulder)` clamps display input to `[0.0, 4.0]` and asymptotically approaches `1.0`
         (`shoulder` is `0.70`–`0.86` in `stockOf`), while `mix(tonedOf(plain), physLight(c),
         amt)` (`:319`) sends the unphotographed share through `tonedOf` (SDR `toneCurve`, top
         `1.0`). Extending the stock to `topDisplay = pow(screenTop(), 1.0 / 2.2)` (`1.370` at
         `top = 2`, `1.878` at `top = 4`) needs decisions on: (a) keeping `shoulder` fixed in
         display values vs. scaling `shoulder` / `1.6` roll-off or meeting `topDisplay` at
         `TONE_WHITE`; (b) post-curve `pow(max(c, vec3f(0.0)), vec3f(s.gamma))` (`s.gamma` is
         `0.92`–`1.22` in `stockOf`: at `top = 2`, `1.370^1.22 = 1.468`, which is `2.33 > 2.0`
         in linear light and would clip on a 2× HDR panel, whereas `1.370^0.92 = 1.336`,
         `1.89 < 2.0`); (c) grain `weight = 4.0 * grey * (1.0 - grey)` (`:290`), which turns
         negative for HDR highlights `grey > 1.0`; and (d) whether Classic (`lightModel == 0`)
         with `stock > 0` stays clamped at `[0, 1]` on HDR screens.
       - **Classic camera finishing itself (`src/engine/frame/draw.ts`, `src/gpu/wgsl/camera.ts`):**
         currently `cameraNeedsChain(false, camAmt)` is `false` (`src/lib/lightModel.ts:52`),
         `screenDirect(..., camera=true, chain=false, ...)` returns `false`
         (`src/lib/screenRange.ts:160`), and `WebGPUStage.screenFor(false)` switches an HDR P3
         canvas back to `srgb` + `standard`. Routing Classic camera through `WebGPUPostChain`
         (`post.finish()`, always or only when `s.screen.hdr`) changes `finishInMain` in
         `src/gpu/plateUniforms.ts:730` from `1` to `2`, moving `dimmer` and `mark` from
         before the camera (refracted/blurred/vignetted/ACES-mapped) to after it; keeping
         Classic camera finishing itself directly would instead require teaching `CAMERA_WGSL`
         about `screenGamut` / `screenTop`. Both need owner/Claude direction and real-GPU eyes
         on an XDR / P3 panel (headless Chromium reports `dynamic-range: high: false`,
         `color-gamut: p3: false`).
    2. *Cross-domain exports:* routing Classic camera through the chain or updating `stock()`
       affects `cameraNeedsChain` / `sceneFormat` (`src/lib/lightModel.ts`), `screenDirect`
       (`src/lib/screenRange.ts`), `WebGPUPostChain.stock` (`src/gpu/post.ts`, which currently
       relies on `finish()` writing `screenTop` into the shared `ubo`), or `CameraView` /
       `CAMERA_FIELDS` (`src/gpu/camera.ts`, `src/gpu/wgsl/cameraFields.ts`).
    3. *Check ownership & no brief/red check on `main`:* no Claude Code brief or red check
       for `52-3c` exists on `main`. `scripts/hdr.mjs:453` regex-pins
       `if (physicalOn()) { return vec4f(mix(tonedOf(plain), physLight(c), amt), 1.0); }` in
       `src/gpu/wgsl/post.ts:319`; `scripts/hdr.mjs:466-473` pins `cameraNeedsChain(false, 1)
       === false`, `sceneFormat(false, true, 'stage', 'half') === 'stage'`, and `wantPost` in
       `src/engine/frame/draw.ts:184`; `scripts/screenrange.mjs:85,108` pins
       `screenDirect(false, true, false, false, false) === false` and the `screenDirect` call
       in `draw.ts:210`; and `scripts/hdrscreen.mjs` tests `FINISH_WGSL` (`pictureOut`/`shownOn`)
       rather than `STOCK_PASS_WGSL` or Classic camera finishing.
- **52-3d. A frame copied in HDR**: while a copy is taken the wall goes SDR, so a recording
  matches the Air's. A recording or a stream in HDR (10-bit HEVC with PQ or HLG, which the
  M5 Max's encoder makes) would copy the extended frame instead; and the canvas's own frame
  read back headed on the Mac (a headless SwiftShader loses its device on a presented
  canvas's map, so `npm run hdrscreen` holds grabFrame's conversion on a texture).
- **52-3e. An 8-bit texture format beside the canvas's** (found in review): on an HDR screen
  the stage's format is half float for the session, so the camera's Classic scene, the
  projector's scene and its sources are half float too, held SDR or not: up to a level off the
  8-bit picture on those routes, and twice the memory and bandwidth for frames that never show
  HDR. Give the stage a `textureFormat` (the preferred 8 bits) for them and keep `format` for
  the canvas. Also: the recorder's and the cast window's holds are taken in an effect after the
  copy starts, so the first frame of a take on an HDR screen may be the extended one, clipped;
  take them where the capture starts. And the flash guard reads the HDR frame's light above
  white, so it dims an HDR screen more than an SDR one for the same look: decide which it
  should measure.
- **52-4a. Bead domes and bubble caps in the surface — shipped (this PR).** Oil bead domes (`beadList`/`beadTiles` rings and `beadTex` canvas/drop masks) and sub-gap `airGeo` spherical bubble caps are written into `PlateSurface` (`src/gpu/wgsl/plateSurface.ts`, `src/gpu/surface.ts`, `src/gpu/plate.ts`, `src/gpu/beadMask.ts`) as Hele-Shaw profiles in metres (`heleShawChord`), and duplicate `beadShift` UV offset is skipped in `layer0.ts` when `surfOn()`. `npm run domesurface` passes `6/6` without `--owed=bead,cap`. The oil beads' mask dome (`dropLens.ts`)
  and the bubbles' discs (`airGeo`) still bend light by their own UV pushes; written into the
  surface as heights in metres they would refract through the same trace. Needs the bead
  mask's dome in metres (its `b / r` is in drop radii) and a bubble's cap where it is not a
  pancake spanning the gap.
  *Check (2026-12-13, PLAN 50r-2): `npm run domesurface`, red on main, in `checks.json` as
  `--owed=bead,cap`; the build takes each id out.* Pass mark, under Physical on a 512 grid,
  read from the surface buffer: [bead] two beads (6.25 and 2.73 mm, a 2 mm gap) hold their
  pancake's oil volume (flat on both glasses, a half-round rim of the half-gap) within 10%, the
  gap within 5% inside R − ρ, √3·ρ within 10% of the gap at R − ρ/2 (the round rim) and under
  2% of it past R + 2 cells; [cap] two bubbles (1.2 and 1.8 mm) on a 4 mm gap are spheres: the
  air at the middle is 2r and at half the radius √3·r, each within 6% of 2r (read inside the air
  stamp's soft rim). Held always: an oil disc laid as SurfaceHeight read back within 2% and none
  at its mirror, an 8 mm bubble's middle empty of liquid, and the beads drawn where laid (a
  zoomed picture). Main (SwiftShader): 0 mm³ of oil under either bead; the small bubbles' middles
  4.0 mm of air against 2.4 and 3.6 (the whole gap).
- **52-4b. The back plate's lights through the front surface, per band.** Under Physical only
  the back plate's dye is decoded where each band's ray lands; its edge light, ring light and
  shadowgraph (read from `derived1`) follow the green ray. Measured on the black ground: the
  fringe reads 30 to 40% of Cauchy's; on the lamp's white ground 98%.
  - **52-4b audit (2026-12-12 on `origin/main` `59fbe1bc`, no source or check code changed —
    blocked at 40m Mac deploy-queue cap before baseline/branch GPU checks could run):**
    1. *Current state on `origin/main` (`59fbe1bc`):* `src/gpu/wgsl/plate/layer1.ts:17,23`
       calls `backRay(fuv1)` and `backFluid(fuv1, ...)` (`src/gpu/wgsl/plateSurface.ts:390-428`),
       which decodes `layer1` per band (`fuv1 + surfRay.xy * k[i]` when `spread >= 0.1 * px`),
       while `layer1.ts` still evaluates `granulation` (`:46`), `near1 = bicubicSigned(derived1, fuv1)`
       (`:54`), `surfaceNormal(1, fuv1, normal1)` (`:63`), `wallLight1(fuv1)` (`:69` ->
       `defocusShadow(derived1, uv)` in `src/gpu/wgsl/caustic.ts:504-508`), `boundaryContrast`
       `edge1` (`:73-76`), `meniscus` (`:88`), and `backRingLight(near1, normal1)` (`:149`,
       `src/gpu/wgsl/plateDarkField.ts:149-152`) only at the green ray `fuv1`; `useBlur`
       (`:38-41`) shapes `max(a)` rather than each band's coverage, and `reliefOf(fluid1.rgb,
       tint1, alpha1)` (`:143`) collapses any per-band edge/shadowgraph ratio to one scalar on
       `lampGround`.
    2. *Check constraints & coverage:* `scripts/surface.mjs:172,282-307` (`(f)`) tests dispersion
       only with `lampGround: 1`, `projectorFocus: 0.5`, and `darkField: 0` (no check covers the
       black-ground fringe, per-band `wallLight1`, or per-band `backRingLight`; check owed to
       Claude Code). Any `layer1.ts` refactor must also keep `scripts/backfoam.mjs:102`'s
       exact `backRingLight(near1, normal1) * filt1` block and `scripts/lampcontrol.mjs:102-106`'s
       `U.lampGround` structure intact.
    3. *40-minute Mac deploy-queue cap:* `npm run surface` under `maclock` waited 2,415.4 s
       (~40.25 min) behind consecutive deploy shards on `owner-mac` (`49029470811` `show`,
       `49032504974` `fifth`, `49034747282` `open`) and was stopped at the 40-minute mark
       (`feed-COMMON.txt`). Because `CLAUDE.md` requires running the lab/harness locally before
       pushing any change the plate draws (`shards.pr` runs only `logic`/`sound`/`sound2`), no
       untested WGSL change was pushed.
  - 2026-12-19, #1796: pass mark `npm run backband`, its fringe line within 20% of Cauchy's on the black   ground (0.65 of it on 2026-12-19; the 30 to 40% above is from 2026-12-12). The builder makes   layer1.ts read the near field, wall light, boundary edge and ring light at each band's own ray   (as `backFluid` already decodes the dye), keeps surface.mjs and backfoam.mjs green, and takes   `fringe` out of `--owed` in scripts/checks.json. Cloud-buildable: the lab draws the plate on   SwiftShader in about a minute.
  - 2026-12-19, #1792: pass mark `npm run backband`, its fringe line within 20% of Cauchy's on the black   ground (0.65 of it on 2026-12-19; the 30 to 40% above is from 2026-12-12). The builder makes   layer1.ts read the near field, wall light, boundary edge and ring light at each band's own ray   (as `backFluid` already decodes the dye), keeps surface.mjs and backfoam.mjs green, and takes   `fringe` out of `--owed` in scripts/checks.json. Cloud-buildable: the lab draws the plate on   SwiftShader in about a minute.
- **52-4c. The camera's views through the surface.** The closeup and the photograph keep their
  own optics (`surfOn` is the projector's only): the camera's refraction (`camera.ts`'s
  `off = n·(h·0.028 + bub·0.045)`) and the closeup's lens UV should trace the same surface.
  - 2026-12-17, #1663: not written as a check. By the real law the camera's view through the surface   shifts by under a pixel, while the stand-in draws about 7 px (src/gpu camera.ts near lines 211   and 276): which of the two the closeup should show is the owner's design call, and a closeup   measure has to come with it.
  - 2026-12-17, #1698: not written as a check. By the real law the camera's view through the surface   shifts by under a pixel, while the stand-in draws about 7 px (src/gpu camera.ts near lines 211   and 276): which of the two the closeup should show is the owner's design call, and a closeup   measure has to come with it.
  - 2026-12-17, #1772: not written as a check. By the real law the camera's view through the surface   shifts by under a pixel, while the stand-in draws about 7 px (src/gpu camera.ts near lines 211   and 276): which of the two the closeup should show is the owner's design call, and a closeup   measure has to come with it.
  - 2026-12-17, #1792: not written as a check. By the real law the camera's view through the surface   shifts by under a pixel, while the stand-in draws about 7 px (src/gpu camera.ts near lines 211   and 276): which of the two the closeup should show is the owner's design call, and a closeup   measure has to come with it.
- **52-4d. The wall's light traced through the real surface.** The caustic trace's 2D
  small-angle ray map reads the derive pass's path; it should read the surface's normals and
  thicknesses and run under Physical in the surface's binding (one buffer for both, or the
  display's ninth storage buffer where the device gives one).
  - **52-4d draft (2026-12-12, branch `antigravity/feed-52-4d-the-wall-light`):**
    1. *Implemented (awaiting GPU verification):* added `causticRaysSurface` in
       `src/gpu/wgsl/caustic.ts` (traces upward condenser rays by Snell through `surfBuf`'s
       `oil`, `liquid`, `ior` plus water eikonal `water * grad(ior)`, `under` and `topN`
       normals into `rays`, with `CAUSTIC_PLATE_WGSL` `tracedLight` reading word `4 + 8*n^2`
       behind `SURFACE_TAG` and `causticBlurY` writing at `P.hdr`), sized `PlateSurface`'s
       buffer (`src/gpu/surface.ts`) to hold both surface and wall-light tail via
       `causticMeshSide(n)`, and updated `PlateCaustics.trace` (`src/gpu/caustic.ts`) and
       `WebGPUPlate.draw` (`src/gpu/plate.ts`) so Physical traces through the surface into the
       tail of `surfaceBuf` (clearing the tail header on `dz == 0` / fallback and tracking
       `faraday?.eta` + `surfaceBuf` identity in `kept`).
    2. *40-minute Mac deploy-queue cap:* `npm run wgsl && npm run caustics && npm run surface && node scratch/measure-52-4d.mjs`
       waited 2,400 s behind consecutive deploy runs on `owner-mac` (`49034747282` `open`,
       `49037180211` `tools`, `49037795096` `plate`/`tools`) and was stopped at the 40-minute
       cap (`feed-COMMON.txt`). Next run on an idle `owner-mac` must run `npm run wgsl`,
       `npm run caustics`, `npm run surface`, `npm run framereads`, and `npm run hdr`, plus
       verify Physical oil/water/GRIN focal lengths and `noTrace` fallback.
    3. *Check owed (Claude Code):* `scripts/caustics.mjs` tests `PlateCaustics` on `r32float`
       paths and `lab.render` at `lightModel: 0`; a check proving Physical (`lightModel: 1`)
       traces wall light through `PlateSurface` into `surfaceBuf`'s tail (`4 + 8*n^2`) for
       curved top glass (`Rc / (nW - 1)`), oil underside (`Rc / 0.137`), and display fallback
       (`noTrace`) is owed.
- **52-4e. The Faraday lens law from the surface.** `faradayLight` (plateFaraday.ts) reads eta's
  Hessian itself; under Physical the surface already carries eta, so its gather and tilt could
  come from the surface's curvature and slope and the shaken dish refract its back plate too.
  - **52-4e audit (2026-12-12 on `origin/main` `2cb9ce1c`, no source or check code changed —
    blocked at 40m Mac deploy-queue cap before baseline/branch GPU checks could run):**
    1. *Current state on `origin/main` (`2cb9ce1c`):* `SURFACE_KERNEL`
       (`src/gpu/wgsl/plateSurface.ts:174`) already adds `etaAt(uv)` (`fields[0].faraday?.eta`,
       `src/gpu/plate.ts:907`) to Layer 0's `heightAt(c)` and computes `(sx, sy)` and mean
       curvature `kappa = -∇·(∇h / √(1 + |∇h|²))` in `1/m`, so `surfaceRays(fuvSurf)` →
       `backRay(fuv1)` → `backFluid(...)` (`src/gpu/wgsl/plate/layer0.ts:89`, `layer1.ts:17,23`)
       already refracts the back plate through `eta` under `surfOn()`. However, `SurfHere`
       (`src/gpu/wgsl/plateSurface.ts:299,311-327`) interpolates `s[6]` (`kappa`) without
       exposing it on the returned struct, and `faradayLight(fuv)`
       (`src/gpu/wgsl/plateFaraday.ts:77-98`) always reads `faradayH` (`@binding(25)`) via
       `faradayDerivs` regardless of `surfOn()`. In addition, when the solver/surface grid
       `A.n` differs from `FARADAY_N` (256, e.g. `A.n = 768` on M4), `etaAt(uv)`
       (`plateSurface.ts:143-155`) uses bilinear interpolation, whose discrete Laplacian vanishes
       inside 256-cells and spikes 3× on cell edges (measured in Node on a 30-wave cosine
       lattice: `N=256` bilinear `4.4%` RMS/max error vs `N=768` bilinear `95.2%` RMS / `186.6%`
       max error; `N=768` Catmull-Rom `13.0%` RMS / `16.2%` max error with `N=256` unchanged at
       `4.4%`).
    2. *Next implementation step (once `owner-mac` is idle from deploys):* run baseline
       `npm run wgsl`, `npm run surface`, and `npm run faraday -- --part=draw` on `main`, then
       expose `kappa: f32` on `SurfHere` and use Catmull-Rom in `etaAt(uv)` when fractional
       offset `f != (0, 0)` (`src/gpu/wgsl/plateSurface.ts`), and in `faradayLight(fuv)`
       (`src/gpu/wgsl/plateFaraday.ts`) keep `if (n < 4) { return 1.0; }` and under `surfOn()`
       read `s = surfaceHere(0, fuv)` to compute `lens = FARADAY_DEPTH * (1.0 - 1.0 / s.top.ior)
       * max(U.faraday, 1.0)`, `gather = clamp(1.0 - lens * s.kappa, 0.0, 4.0)`, `slope =
       length(s.top.normal.xy) / max(s.top.normal.z, 1e-4)`, `tilt = (s.top.ior - 1.0) * slope`,
       and `kept = 1.0 - smoothstep(0.6 * DROP_NA, DROP_NA, tilt)` (keeping `faradayOver` in
       `coversOver` before `twoProjectors` and keeping `faradayDerivs` for Classic / camera /
       held-surface fallback), then verify with `npm run wgsl`, `npm run surface`,
       `npm run faraday -- --part=draw`, `npm run leandisplay`, and `npm run hdr` plus a
       Physical + Faraday 1-layer and 2-layer measurement script under `scratch/`.
    3. *Check owed (Claude Code):* `scripts/faraday.mjs` `--part=draw` runs at `lightModel: 0`
       and `scripts/surface.mjs` runs at `faradayHz: 0`; a check proving Physical (`lightModel: 1`)
       `faradayLight` reads `surfaceHere` (`s.kappa` and `s.top.normal`/`ior`), conserves mean
       brightness at Strength 1 and 4, holds smooth curvature when `A.n != FARADAY_N` (e.g. 512),
       and refracts a back-plate disc (`layerCount: 2, backDepth: 1`) through the shaken dish
       (`eta`) is owed.
    4. *40-minute Mac deploy-queue cap:* `node ~/cg-scratch/bin/maclock.mjs run --label
       "52-4e-base" -- bash -c "npm run wgsl && npm run surface && npm run faraday -- --part=draw
       && node scratch/measure-52-4e.mjs"` on `origin/main` `71d7ad3a` waited `2420.5 s`
       (~40.3 min) behind consecutive `deploy.yml` runs on `owner-mac` (`49037795096`,
       `49041166259`, `49043258239`, `49043852384`) and was stopped at the 40-minute cap
       (`feed-COMMON.txt`). Because `CLAUDE.md` requires running the lab/harness locally before
       pushing any change the plate draws (`shards.pr` runs only `logic`/`sound`/`sound2`), no
       uncompiled/unmeasured WGSL edits were pushed.
- **52-5. Lights as objects, reflection everywhere**: the projector's lamp and condenser; for
  macro a ring light, a softbox and a small HDR room; Fresnel reflection on every surface,
  retiring the fixed-corner glint, the two-colour room and the box highlight. After 52-2.
- **52-7. Spectral colour**: the dye through 8 or 16 bands with the lamp's spectrum; the Airy
  film by default; Lamp Ground's paint retired. After 52-2.
  - **52-7 audit (2026-12-12 on `origin/main` `e5498ba4`, no source or check code changed —
    blocked on owner decisions, cross-domain exports, real-GPU judging, Claude Code check
    ownership, and Mac deploy-queue wait):**
    1. *Part A — Dye through 8 or 16 bands with the lamp's spectrum (`18l-1` / `53-19`):*
       `PLAN.md:888` and `docs/plan/53-speed-then-visuals-2.md:15,113` already track the dye
       spectra half under `18l-1` / `53-19`, and `docs/plan/18-physics-3.md:5-21` records the
       basis study and blockers: (a) owner/Claude decision on `K=3` vs `K=6` dye channels
       (after `18l-2b` Mac `framecost`: `K=3` gives `rms=0.0058`, `worst=0.0328` with no
       dichromatic shift or 5 independent inks; `K=6` gives `rms=0.0017`, `worst=0.0106` and
       dichromatism within `2°` at `1.5×` dye texture memory); (b) cross-domain export/format
       changes (`src/lib/dye.ts:45-68` -> `src/sim/fluidSimulation.ts` -> `src/gpu/solverTypes.ts`,
       `src/gpu/fluid/`, `src/gpu/wgsl/pack.ts`, `src/gpu/wgsl/plate/shared.ts`); (c)
       `src/lib/optics.ts:116,131` (`LAMP_KELVIN = 5500`) and `src/lib/lampKelvin.ts:114-129`
       (`lampTint`, RGB post-multiplier) do not yet fold variable `lampWarmth` spectra into
       per-band Beer–Lambert, `src/gpu/wgsl/plateSurface.ts:272-278` defers 8/16-band
       dispersion past `SURF_BANDS = vec3f(610.0, 550.0, 465.0)`, and `opticsWgsl(8)` is
       already included once in `SURFACE_READ_WGSL`; and (d) `scripts/linearlight.mjs:51-58,112-127`
       pins `spectralThrough` (`src/gpu/wgsl/plateLight.ts:111-125`) to its 6-band `BANDS`/`R`
       matrices (`spectralOptics: 0` in `src/types.ts:1343`, `0.6` only in `oil-and-water`
       `src/presets.ts:1492`).
    2. *Part B — Airy film by default (`filmPhysics` `0 -> 1`):* `DEFAULT_SETTINGS.filmPhysics`
       is `0` (`src/types.ts:1488`), and no preset sets `filmPhysics`. Switching the default to
       `1` changes `filmColourAt` (`src/gpu/wgsl/plate/lighting.ts:61-65`) and `projectorFilm`
       (`src/gpu/wgsl/bubbleFilm.ts:47-49`, while `camFilm` in `src/gpu/wgsl/closeupDepth.ts:242`
       already reads `filmTableAt(filmP, true)`), and is blocked on: (a) owner decision &
       real-GPU eyes (`docs/judging.md:237-256` `§11`, explicitly asking whether projected
       bubbles' `iridescence` should keep a rainbow anyway because `filmTableAt(filmP, true)`
       transmits `minT >= 0.956` and drops bubble chroma >4×, plus judging `soapy-mess`
       `thinFilm: 0.8895` / `iridescence: 0.4724` in `src/presetsOwner.ts:414,422` and
       `soap-film` `iridescence: 0.6` in `src/presets.ts:1462`); and (b) Claude Code check
       ownership (`scripts/airlens.mjs:295,416-419` renders `{ iridescence: 1 }` at default
       `filmPhysics` and asserts `filmShift > 8 && m.film.chroma > m.big.chroma + 8`;
       `scripts/stillcloseup.mjs:94,213-218` keeps `{ thinFilm: 1 }` in `OWED` for time drift
       that `filmPhysics: 1` removes; `scripts/hdr.mjs:301-302,402-409` and
       `scripts/filmrings.mjs:128` also render `thinFilm: 1` at default `filmPhysics`).
    3. *Part C — Lamp Ground's paint retired (`lampGround` / `18b-2` / `18b-8`):*
       `DEFAULT_SETTINGS.lampGround` is `0` (`src/types.ts:1432`), with ~20+ presets still on the
       black ground (`presetsGlow.ts:68`, `presetsOuzo.ts:143`, `presetsVortex.ts:61`,
       `presetsOwner.ts:103`, `presetsRetune.ts:45` `poster-1969: 0.5`, additive/exclusion
       two-layer looks, and the 18 deep-dye dishes in `18b-8`). Blocked on: (a) owner
       decisions & real-GPU judging (`18b-2` explicitly gates retiring the black ground on
       owner picks for dark/additive/exclusion looks and `18b-8` per-look `dyeBudget`/bulb
       retuning, `18l-3b` `0.35` floor in `src/gpu/wgsl/plate/shared.ts:116`, and `18b-7`
       `secondLamp` addition); (b) cross-domain exports/plumbing across `src/types.ts`,
       `src/gpu/` (`plateUniforms.ts`, `displayLean.ts`, `wgsl/plate/*`, `wgsl/glint.ts`,
       `wgsl/plateDarkField.ts`, `wgsl/closeupDepth.ts`, `wgsl/bubbleOptics.ts`), `src/lib/`
       (`projectorBank.ts` `bankHasTwo`/`wallHasTwo`/`WALL_RIG`, `deckDissolve.ts` `DECK_RIG`,
       `plateSources.ts`, `deskPins.ts`), `src/app/useDeskHandlers.ts`, and `src/components/`
       (settings/desk/phone/remote); and (c) Claude Code check ownership (`scripts/lampzero.mjs`
       and `scripts/lampcontrol.mjs` assert `lampGround: 0` byte-for-byte parity across looks
       and regex-check `U.lampGround`, `scripts/linearlight.mjs:143-145` regex-pins `onGround`/
       `groundOf`/`chemOnGround`, and `scripts/lamp.mjs`, `scripts/colours.mjs:56`,
       `scripts/milk.mjs`, `scripts/lace.mjs`, `scripts/map.mjs`, `scripts/decks.mjs`,
       `scripts/panelRandomLooks.mjs`, `scripts/deskmemo.mjs` all test or pin `lampGround`).
    4. *Baseline & Mac deploy-queue status:* `npm run filmtable` passed `8/8` on `origin/main`,
       and `npm run optics` passed its 17 pure-math checks before `untilMacDeployDone()`
       waited ~37 min behind consecutive deploys (`49043852384`, `49047026548`, `49048192041`)
       on `owner-mac` and was stopped near the 40-minute cap before GPU `openLab` checks ran.
- **52-8. Caustics wherever they would be seen**, at the lamp's real throw, a finer mesh on
  the strongest tier. After 52-2.
  - **52-8 audit (2026-12-13 on `origin/main` `de6266c1`, no source or check code changed —
    blocked on owner decisions, real-GPU judging, cross-domain exports, and Claude Code check
    ownership):**
    1. *Owner decisions & real-GPU eyes (`docs/judging.md`, `31s-4`, `51b-2`, `53-speed-then-visuals-2.md`
       step 24):*
       - *Shipped presets:* `DEFAULT_SETTINGS.projectorFocus` is `0.5` (`src/types.ts:1436`),
         no preset in `src/presets*.ts` overrides it, and `causticDz` returns `0` when
         `|dz| <= 0.001` (`src/gpu/caustic.ts:75-79`, `src/gpu/wgsl/caustic.ts:619`). Turning
         caustics on across looks moves brightness, contrast, and rim weight (`31s-4`) and
         needs owner decisions and real-GPU eyes on which looks enable them and whether only
         under Physical (`lightModel > 0`) or both.
       - *Where caustics are currently skipped or clamped:* `phaseChem.ts:317` and
         `layer1.ts:67` gate `wallLight0`/`wallLight1` on `!isCamera`, and `causticDz`
         returns `0` when `ask.camera` (`photo > 0.5 || macroOn > 0.001`); closeup instead
         uses `camShadow(camLap(...), U.macroRelief)` (`src/gpu/wgsl/plate/detail.ts:441`,
         `src/gpu/wgsl/plateTransmit.ts:135-158`, `CAMERA_DISC = 2.0`, `CAMERA_DEFOCUS = 0.75`)
         on dye `.w` only while `surfOn()` is also off for `isCamera` (`52-4c`,
         `plateSurface.ts:290`). On Layer 1 (`src/gpu/wgsl/plate/layer1.ts:66-70, 142-155`),
         `wallLight1(fuv1)` runs only inside `if (sharp1 && fluid1.a > 0.03)` before
         `reliefOf(fluid1.rgb, tint1, alpha1)` (`src/gpu/wgsl/plate/shared.ts:260-263`,
         clamped `[0.0, 2.0]` and faded by `smoothstep(0.02, 0.2, aDecoded)`), so clear
         oil/pours (`fluid1.a <= 0.03`) and Projector B (`wallB`) omit Layer 1 caustics;
         `causticDz` (`src/gpu/plate.ts:923-947`) also reads only `projectorFocus` rather than
         per-projector `projFocusA`/`projFocusB` (`51b-2`, `31s-2c`, `src/lib/projectorFocus.ts:48-53`,
         `src/lib/backDepth.ts:72`).
       - *Lamp's real throw:* `PROJECTOR_DEFOCUS_METRES = 0.183` (`src/gpu/wgsl/caustic.ts:63`)
         places `projectorFocus` ends at `±0.75 * 0.183 = ±137.25 mm` (`±274.5 mm` with
         `boundaryContrast = 1`), whereas `src/lib/projectorFocus.ts:66` uses `RACK_M = 0.075` m
         (`75 mm`, `MELT_M = 0.32` m) for `projFocusA`/`B`. Choosing the throw (e.g. `0.183`
         vs `0.061`–`0.10` m, and how `projFocusA`/`B` couple into `causticDz` without
         binding `defocusShadow`'s `[0.2, 2.5]` clamp, `51b-2`) requires an owner decision,
         real-GPU judging, and Stage F step 24's Mitsuba reference comparison.
       - *Finer mesh on the strongest tier:* `MESH_MOST = 512` and
         `causticMeshSide(n) = Math.max(32, Math.min(MESH_MOST, Math.round(n / 2)))`
         (`src/gpu/caustic.ts:30, 70-72`, shared by `PlateSurface.size(n)` in
         `src/gpu/surface.ts:52-58`) trace `256²`, `384²`, and `512²` at grids `512`, `768`,
         and `1024` regardless of GPU tier. Meanwhile `classifyAdapter` (`src/gpu/device.ts:53`)
         classifies both M4 Air and M5 Max (`/^apple\b/`) as `'strong'`, while `31s-2d`
         (`docs/plan/31-optics-and-wall.md:236`) already recorded M4 Air dropping from `52` to
         `45 fps` at `Focus 0.8` (`m = 512`); deciding what defines "the strongest tier" (e.g.
         tier 4 / M5 Max / `n >= 768` vs `'strong'`) and the mesh resolution (`m = n` vs `n/2`,
         ~`40.0 MiB` `surfaceBuf` at `n = m = 1024`) requires real-GPU timing and owner call.
    2. *Cross-domain exports:* passing GPU tier/class into `WebGPUPlate` (`src/gpu/plate.ts`,
       constructed in `src/engine/start.ts:367` and `scripts/lab-*.ts`), coupling
       `projFocusA`/`projFocusB` (`src/lib/projectorFocus.ts`, `src/lib/backDepth.ts`,
       `src/lib/settingGate.ts:107-114`) with `PlateCaustics` (`src/gpu/caustic.ts`,
       `31s-2c`), and unifying closeup caustics (`src/gpu/wgsl/plate/detail.ts`,
       `plateTransmit.ts`, `52-4c`) cross `src/engine/`, `src/lib/`, and `src/gpu/`.
    3. *Check ownership & no brief/red check on `main`:* no Claude Code brief or red check
       for `52-8` exists on `origin/main`. `scripts/caustics.mjs:67, 72, 94` hardcodes
       `DEFOCUS = 0.183`, `SIZE = 512`, and `if (r.m !== SIZE / 2)` (throwing on `m !== 256`
       even on `owner-mac` `'strong'`); `scripts/nolight.mjs:283-296, 346, 581` pins
       `NEAR = 0.56` and `camLap`; `scripts/camrelief.mjs` pins `camLap`;
       `scripts/checkguard.mjs` watches `PROJECTOR_DEFOCUS_METRES` and `MESH_MOST`; and
       `scripts/lampcontrol.mjs:103` / `scripts/backfoam.mjs:102` regex-pin `layer1.ts`'s
       `U.lampGround` and `backRingLight` blocks.
- **52-9. A physical lens**: thin-lens depth of field from real depth with iris-shaped bokeh
  in HDR (47d), lateral and axial colour fringe from the glass, glare from the aperture's
  point spread, cos⁴ vignette, motion blur from the flow and a shutter angle. After 52-2, 52-4.
  *Split (2026-12-13, PLAN 50r-2b), each its own check before it goes to Antigravity:* the
  physical camera types already do most of it (31f-3: `cocScale` from `thinLensCocRadiusPx`,
  the cat's eye, Petzval; 31f-4 and `npm run lenstypes` 4: cos⁴ on the fast lens; 38q-1b and
  52-2c: glare as the aperture's power law). What is left is the default camera and motion.
  - **52-9b. Motion blur from the shutter.** A turntable turning at ω carries a point r from its
    axis ω·r·t across the frame in a shutter open t: the cleanest known answer for a check (an
    arc that long, none on the axis, its length doubling with the shutter angle). Then the
    flow's own velocity through the same shutter. Check owed, and a design first (found
    writing 52-9c's check, 2026-12-14): the camera draws one moment and knows no velocity.
    The check wants the shutter's time (a frame's share of the refresh, or a Shutter
    setting) and the liquid's speed in plate pixels a second handed to the camera (the
    solver's velocity or, for the turntable alone, Auto Spin's ω); until those are named
    the lab cannot lay a known motion and read its arc, so it is not briefed.
  - **52-9c. Iris-shaped bokeh in HDR** (47d) — **shipped (#1608):** physical camera defocus
    in `src/gpu/wgsl/camera.ts` now reads each lens type's `bladeCount` (`src/lib/lens.ts`,
    `src/gpu/wgsl/cameraFields.ts`, `src/gpu/camera.ts`; `0` stays round `DISC48`) and gathers
    over `N` sectors × `M²` sub-triangle centroids (`M = clamp(ceil(coc * 0.35), 3, 11)`) in
    screen orientation after the radial cat's-eye check, averaged in linear light (`lightIn`).
    `npm run irisbokeh` passes `4/4` without `--owed=iris` (`0.230` vs `0.235`, fill `0.924`);
    `--owed=iris` removed from `scripts/checks.json`. Original note: a highlight past the lamp out of focus is the
    aperture's polygon at its full light, not a clipped disc. Every lens type carries its
    blade count (`bladeCount` in lib/lens.ts: 6 on the Standard and the Classic camera, 9 on
    the macro, 8 on the tilt-shift, 0 on the round ones) and nothing reads it: the physical
    types' defocus gathers `DISC48`, a round scatter. *Check (2026-12-14, PLAN 50r-3): `npm
    run irisbokeh`, red on main, in `checks.json` as `--owed=iris`; the build takes the id
    out.* Pass mark, read in light from the camera's own target (`readScene`): the Standard
    50 mm's dot 4 mm out of focus at zoom 4 (a 17 px circle) has a 6-fold moment within 25%
    of a hexagon's drawn in focus (0.179 to 0.298; the hexagon 0.239, law 0.242; main 0.049)
    and is filled, over 0.7 of a hexagon its size lit at half its mean level (main 0.55: the
    moment alone reads a hexagon's outline as high as the hexagon, and six corner taps at
    0.97). Held always: a round iris (Petzval) stays under 0.1 and the defocused dot keeps the
    in-focus dot's light within 5% (main -1.0%). The HDR half is not checked: the slide's
    white is the lamp's (peak 0.92 in light), so a highlight past the lamp wants a glint or a
    caustic as its source. Found writing it: the cat's eye
    (`useCatseye`) turns each tap into the pixel's radial frame, so a polygon laid before it
    spins with the pixel and reads round (0.008); laid after it, 48 taps pushed onto a
    hexagon read 0.130 and four turned copies of them (192 taps) 0.178, just short: the
    kernel has to fill the polygon, not scatter in it.
  - **52-9d. Colour fringe from the glass on the Classic camera — lateral half shipped (#1610)**: lateral and axial colour
    from its Abbe number under Physical, as the physical types draw it (`caScale`, `abbeV`),
    in place of `rad · 0.0035 · chromatic`. Lateral half built in `src/lib/lens.ts`
    (`CLASSIC_PHYSICAL_SPEC`, `abbeLateralShift` with `V = 58`, `dispersionScale = 0.35`)
    and `src/gpu/wgsl/camera.ts` (`physicalCa`); `npm run classiclens` passes `4/4` without
    `--owed=fringe` (`0.0121` at `0.2` and `0.4`, `0.0060` at `0.5`). *Check for the lateral half (2026-12-14, PLAN
    50r-3): `npm run classiclens`, red on main, in `checks.json` as `--owed=fringe`; the build
    takes the id out.* Pass mark, dots at 0.2 and 0.4 of the frame read in light: the blue's
    radial lead over the red as a share of the height, Δr/r = 0.35 / V_eff (V 58, the
    Standard's dispersion scale; `effectiveAbbeV`), 0.0121 at Chromatic 1 at both heights and
    0.0060 at 0.5, each within 15% (main 0.0014 and 0.0028, growing as the height's square).
    Held always: the Standard on its law (0.0140 at both, law 0.0140) and Light Classic's old
    fringe. Read in light, not in the finished 8 bits: the finish's shoulder flattens a
    white dot's core and read there the Standard came back 0.0136 and 0.0145. Axial colour
    (each colour in focus at its own depth) has no check yet: the physical types do not draw
    it either, and a singlet's f/V focus shift would put red and blue 19 mm apart at the dish's
    framing, so which glass (an achromat's secondary spectrum or a singlet's) is a choice to
    make with the check.
  - **52-9e. The Classic camera's light falls off by cos⁴θ under Physical — shipped (#1610)** (found writing
    52-9d's check, 2026-12-14): under Light Physical only, `CLASSIC_PHYSICAL_SPEC` sets
    `cos4Power: 4` with `pupilVignette: 0` (`src/lib/lens.ts`) and `physicalVig`
    (`src/gpu/wgsl/camera.ts`) replaces Classic's fixed `0.6` `smoothstep` vignette with
    `cos⁴θ`, while Light Classic keeps the old vignette bit for bit (`npm run classiclens`
    `0.3 0.908, edge 0.789, corner 0.640` vs law `0.913, 0.792, 0.643`; `--owed=falloff`
    removed from `scripts/checks.json`). `npm run hdr` line 10 compared the two lights'
    pictures under a bloom with the lens's fall-off in, which no longer is one curve on both
    (`same` 0.41 → 1.71 levels, red); the lab's `chain: { falloff: false }` now takes it out of
    both for the bloom's sums (0.39, bloom 2.12 times Classic's) and the highlight-past-the-lamp
    half reads a picture with it in (143 of 167, as before). Found: the Classic camera draws a fixed 0.6 vignette by
    `smoothstep(0.45, 1.15, length(rad) · 1.3)` whatever the light, flat out to 0.35 of the
    frame and then too steep; a lens's natural fall-off is cos⁴θ (the physical types draw it,
    `cos4Power`). *Check: `npm run classiclens`, red on main, `--owed=falloff`.* Pass mark, a
    white slide read in light: at 0.3 of the frame, the middle of an edge and the corner
    within 3% of 0.913, 0.792 and 0.643 (50 mm on 36 mm, at each patch's own height, 6 px
    inside the frame; main 0.996, 0.875, 0.557). Held: the Standard's cos⁴θ times its cat's
    eye (0.787, 0.618, 0.444 against 0.790, 0.619, 0.445) and Light Classic's old vignette. The Classic camera's `pupilVignette` is 0, so
    under Physical the Vignette it showed is cos⁴θ alone.
- **52-10. Sensor and time** — **Shipped** 2026-12-17, #1683 (`docs/plan/log/2026-12/17-52-10-sensornoise.md`).: shot and read noise in linear before the tone curve, film
  stock as a response curve, temporal accumulation, supersampling on the strongest tier.
  *Check for the noise owed (PLAN 50r-2):* a draft `sensornoise` (in the project's handoff files)
  holds the noise in light to a photon transfer line, σ² = a·S + b, mostly shot noise where the
  light is. Main (SwiftShader, greys 80 to 200, S 0.047 to 0.52): σ² grows as S^1.5 and the line
  crosses below zero at black: the grain is a uniform hash on the display value (`camera.ts`,
  `U.grain` 0.6 on every lens). *Check (2026-12-13): `npm run sensornoise`, red on main, in
  `checks.json` as `--owed=shot`; the build takes the id out.* It reads the camera's own target
  as half floats (the lab's `readScene`), before the stock and the finish's curve. Pass mark,
  under Physical with the camera on, Bloom, refraction and the stock off, the sensor's roll-off
  held off, greys 72 to 200: σ² against the mean light S fits σ² = a·S + b with a > 0, every
  level within 20% of the line and b ≥ −2·SE(b); on it a·S is at least three quarters of σ² at
  the brightest. Held always: the levels' light rises and the frames differ; a made Poisson
  sensor at the same levels and pixel count passes both lines, and main's grain made the same
  way fails the first. Main (SwiftShader): S 0.018 to 0.52, σ² grows as S^1.75, the line misses
  a level by 112% and crosses below zero at black (b −6.9e−6 ± 2.1e−6).
  *First build sent back (2026-12-14, #1578 `CHANGES`):* an exact Poisson count plus 6 e⁻ of
  Gaussian read noise on 4000 e⁻ a lamp passes `sensornoise` 4/4 (worst level 3.2% off, a·S 98%
  of σ² at the top), but black is no longer black: the read noise, clamped at zero and encoded
  by the finish's pure 2.2 power (infinite slope at zero), shows as about 13 of 255 at one sigma
  and lifts the mean black about 5 levels, so `thinlens` reads 26 of 255 between its dots (main
  under 3) and `hdr` goes 14/14 → 12/14 (its camera source read, and the highlight bloom line's
  two cameras now 3.83 levels apart without bloom). A real camera's encode has a linear toe and
  a black point; the build owes that end, and a `sensornoise` line that a black slide stays
  within a level or two of black.
  *Parked 2026-12-14 (weekly PR salvage, 19ak-60):* #1578 is closed and its build kept on
  branch `antigravity/feed-52-10-sensornoise` (head 3a44a41): the Poisson count (PTRS sampler)
  and the read noise in `src/gpu/wgsl/camera.ts` (+108 lines), and `sensornoise` taken out of
  `--owed=shot` in `scripts/checks.json`. Its last push only merged main; the `CHANGES` above
  were not answered, and it conflicts with main. Left to land it: start from that branch on
  today's main, give the camera's encode a linear toe and a black point (the read noise kept
  signed about black until the toe, as a sensor's black level is), add the black-slide line to
  `sensornoise`, and hold `thinlens` under 3 of 255 between its dots and `hdr` 14/14.
  - **52-10b. The rest of 52-10** (found writing 52-10's check): film stock as a response curve,
    temporal accumulation, supersampling on the strongest tier. Each needs its own known-answer
    check before it goes to Antigravity (a stock's published characteristic curve read back
    through the finish; accumulation's noise falling as 1/√N frames on a still plate).
  - 2026-12-17, #1683: Exact JS simulation of `camHash`/`sensorPoisson`/`sensorChannel` (`G = 128`, `t = 0.137, 0.711`, `S = 0.0174..0.5017`) measured `a = 1.66e-4`, `b = 1.15e-7 ± 8.95e-8` (`floor = true`), `worst = 1.4%`, `topShare = 100%`, and `768x768` black (`t = 0`) `mean = 0.0068 / 255`, `max = 2 / 255` (`<= 3`). Live GPU runs (`npm run wgsl`, `npm run sensornoise`, `npm run thinlens`, `npm run hdr`, `npm run linearlight`) waited >15 min on `owner-mac` behind `deploy.yml` runs `50140649859`/`50148573071` and are left for Mac CI / review.
    - 2026-12-17, #1683: Unchanged; tracked separately from `52-10`.
  - 2026-12-17, #1674: `scripts/mitsubaref.mjs` reads linear-light `lab.scene()` (`lightModel = 1`, `camera = 1`) along with `52-8` `lab.surfaceHeight()` and `52-9` physical dye absorbances (`2.2 * DYE_PATH / gapMetres`), pairing `52-2b`/`52-2c` optical indices with the `52-4` (`50 mm f/4`) thin-lens camera framing.
  - 2026-12-17, #1698: Exact JS simulation of `camHash`/`sensorPoisson`/`sensorChannel` (`G = 128`, `t = 0.137, 0.711`, `S = 0.0174..0.5017`) measured `a = 1.66e-4`, `b = 1.15e-7 ± 8.95e-8` (`floor = true`), `worst = 1.4%`, `topShare = 100%`, and `768x768` black (`t = 0`) `mean = 0.0068 / 255`, `max = 2 / 255` (`<= 3`). Live GPU runs (`npm run wgsl`, `npm run sensornoise`, `npm run thinlens`, `npm run hdr`, `npm run linearlight`) waited >15 min on `owner-mac` behind `deploy.yml` runs `50140649859`/`50148573071` and are left for Mac CI / review.
    - 2026-12-17, #1698: Unchanged; tracked separately from `52-10`.
  - 2026-12-17, #1698: `scripts/mitsubaref.mjs` reads linear-light `lab.scene()` (`lightModel = 1`, `camera = 1`) along with `52-8` `lab.surfaceHeight()` and `52-9` physical dye absorbances (`2.2 * DYE_PATH / gapMetres`), pairing `52-2b`/`52-2c` optical indices with the `52-4` (`50 mm f/4`) thin-lens camera framing.
  - 2026-12-18, #1704: a pointwise curve on the noisy count cannot both crush black and keep the mean at   every level (the Poisson family is complete), so a toe in light always costs the dim tails;   the plan's "linear toe and a black point" belongs in the display's encode, not in light.
  - 2026-12-18, #1705: #1704 (19ak-65b) landed while this was open and took the pedestal and toe out: the noise   is now held off where the signal is under about three noise widths, so black measures exactly 0   and the old control (read noise visible at black) could no longer pass. The control now reads   fresh noise on the darkest grey instead. On the toe sensor black's max sat at the bar (3 of 255).
  - 2026-12-17, #1772: Exact JS simulation of `camHash`/`sensorPoisson`/`sensorChannel` (`G = 128`, `t = 0.137, 0.711`, `S = 0.0174..0.5017`) measured `a = 1.66e-4`, `b = 1.15e-7 ± 8.95e-8` (`floor = true`), `worst = 1.4%`, `topShare = 100%`, and `768x768` black (`t = 0`) `mean = 0.0068 / 255`, `max = 2 / 255` (`<= 3`). Live GPU runs (`npm run wgsl`, `npm run sensornoise`, `npm run thinlens`, `npm run hdr`, `npm run linearlight`) waited >15 min on `owner-mac` behind `deploy.yml` runs `50140649859`/`50148573071` and are left for Mac CI / review.
    - 2026-12-17, #1772: Unchanged; tracked separately from `52-10`.
  - 2026-12-17, #1772: `scripts/mitsubaref.mjs` reads linear-light `lab.scene()` (`lightModel = 1`, `camera = 1`) along with `52-8` `lab.surfaceHeight()` and `52-9` physical dye absorbances (`2.2 * DYE_PATH / gapMetres`), pairing `52-2b`/`52-2c` optical indices with the `52-4` (`50 mm f/4`) thin-lens camera framing.
  - 2026-12-18, #1772: a pointwise curve on the noisy count cannot both crush black and keep the mean at   every level (the Poisson family is complete), so a toe in light always costs the dim tails;   the plan's "linear toe and a black point" belongs in the display's encode, not in light.
  - 2026-12-18, #1772: #1704 (19ak-65b) landed while this was open and took the pedestal and toe out: the noise   is now held off where the signal is under about three noise widths, so black measures exactly 0   and the old control (read noise visible at black) could no longer pass. The control now reads   fresh noise on the darkest grey instead. On the toe sensor black's max sat at the bar (3 of 255).
  - 2026-12-17, #1792: Exact JS simulation of `camHash`/`sensorPoisson`/`sensorChannel` (`G = 128`, `t = 0.137, 0.711`, `S = 0.0174..0.5017`) measured `a = 1.66e-4`, `b = 1.15e-7 ± 8.95e-8` (`floor = true`), `worst = 1.4%`, `topShare = 100%`, and `768x768` black (`t = 0`) `mean = 0.0068 / 255`, `max = 2 / 255` (`<= 3`). Live GPU runs (`npm run wgsl`, `npm run sensornoise`, `npm run thinlens`, `npm run hdr`, `npm run linearlight`) waited >15 min on `owner-mac` behind `deploy.yml` runs `50140649859`/`50148573071` and are left for Mac CI / review.
    - 2026-12-17, #1792: Unchanged; tracked separately from `52-10`.
  - 2026-12-17, #1792: `scripts/mitsubaref.mjs` reads linear-light `lab.scene()` (`lightModel = 1`, `camera = 1`) along with `52-8` `lab.surfaceHeight()` and `52-9` physical dye absorbances (`2.2 * DYE_PATH / gapMetres`), pairing `52-2b`/`52-2c` optical indices with the `52-4` (`50 mm f/4`) thin-lens camera framing.
  - 2026-12-18, #1792: a pointwise curve on the noisy count cannot both crush black and keep the mean at   every level (the Poisson family is complete), so a toe in light always costs the dim tails;   the plan's "linear toe and a black point" belongs in the display's encode, not in light.
  - 2026-12-18, #1792: #1704 (19ak-65b) landed while this was open and took the pedestal and toe out: the noise   is now held off where the signal is under about three noise widths, so black measures exactly 0   and the old control (read noise visible at black) could no longer pass. The control now reads   fresh noise on the darkest grey instead. On the toe sensor black's max sat at the bar (3 of 255).

- **52-10c** (S, open): sensornoise line 4's made sensors are worked in Node from the shader's
  constants, so they show the bar can tell the #1578 draft from today's held noise but line 5 has
  never gone red on a real render. Give the lab a switch that takes the hold out (`held` at 1 in
  `sensorChannel`, so read noise reaches black), render the black slide with it on SwiftShader, and
  require line 5's bar to fail.
- **52-11b-2. Fold `divTiles`/`divFold` by subgroup and verify in `wgsl` and `gpufeat`** (owed
  from `52-11b`, Claude Code): update `scripts/wgsl-entry.ts` to compile `KERNELS` through
  `specialise(code, shaderCaps(device))` with `optionalFeatures(adapter)` (today it calls
  `device.createShaderModule({ code })` directly without `specialise`, so any `/*#if subgroups*/`
  mark inside `KERNELS` fails `npm run wgsl`); then switch `divTiles` and `divFold` in
  `src/gpu/wgsl/fluid/pressure.ts` onto `wgsl/fold.ts`'s `FOLD_LANE_WGSL` + `foldWgsl('fold',
  64, [{ name: 'sum', type: 'vec4i', op: 'add' }])`, and extend `scripts/gpufeat-entry.ts`
  (`cut()`) and `scripts/gpufeat.mjs` to check `divTiles`/`divFold` compile with `subgroupAdd`
  and hold tree re-association invariance.
- **52-11c. Half maths where a pass is bound by its arithmetic.** The marks are ready and the
  Air grants `shader-f16`, but neither pass the brief named pays: the focus blur is up to 32
  bilinear taps through half-float textures, bound by its fetches, and its sums need f32 (32
  taps in f16 put a dark pixel's mean off by several levels); the plate is 7.5 to 16 ms against
  the solver's 49 to 215 a step. The first ALU-bound user is the optics band loops
  (`optFilmRgb`, 16 bands a pixel) once 52-2 or 52-4 draws through them: write the band maths
  in `f16` under a mark, keep the accumulators f32, and hold it with `npm run gpufeat`'s (f)
  and `--timing` on the Air.
- **52-12. The frame off the main thread at the screen's rate** (thread "Draw off the main
  thread at 120 Hz"): the GPU frame in a worker with an OffscreenCanvas, beside 50c's engine
  move, paced to 120 Hz where the screen runs it. **Pacing and probe shipped, the move waits
  on 50c, 53-13 and the owner's domain-export OK** (#1103, #1122): the governor judges a missed
  frame in steps, not 60 Hz milliseconds (46e; Poster's 1135 skipped steps on a 120 Hz screen
  go to 0 in the replay), `46e-4` (120 steps/s on 120 Hz screens) and `46e-5` shipped (#1122,
  `npm run rungs` 165/165), and `npm run offthread` measured the worker before it is built
  (50d-0: a frame starts 6.8 to 10.1 ms late at the 95th on the page, 1.2 ms in a worker;
  50d-1 wrote the worker message shape in `src/engine/README.md`). Since #1103, `50c-3`
  through `50c-7c`, `50c-6b` and `50c-7c-2` shipped; `#1230` (`50c-2a`) and `#1232` (`50c-7c-1`)
  are open in Lane G (`src/components/LiquidVisualizer.tsx`, still 237,360 B against 50c's
  40 KB target), and `50c-7c-3` is open. The remaining worker move (`50d`) stays open with no
  code changed because it still needs: (1) `50c-7d onward` to move the rest of `renderFrame`
  (~1,585 lines) out of React; (2) the owner's `53-13` decision after page-quietening (`46h`
  #1203, `46p` #1205, `46j` #1045) and the owner's OK on the cross-domain worker message shape
  (`50d`, `50c-1a`, `50c-2b`, recording `VideoFrame`, video pours, `__chromaglassMirror`, `rays`,
  `tapFrameCopies`, ear channel); and (3) a real 120 Hz Mac run (`46e-2`, `53-13b`). Note: on
  `origin/main` `69121833` on this Mac at 30/s refresh (`npm run offthread` under `maclock`),
  page frames were 19.6 ms late at 95th vs 14.6 ms in the worker (`0 held at this screen's
  rate`, failing the quarter-lateness bar at 30/s).
- **52-13a. Why a 768² step costs 88 to 140 ms on the M4** (found by 52-13): the table in
  `docs/webgpu-plan.md` read 8.7 to 17 ms on the same machine. Profile surfaceHeight, advect
  dye, mix and carry heat stage by stage (`npm run stages`), find what grew, then fuse
  dispatches where stages run back to back. Portable: the web, the phone and both Macs gain.
- **52-13a-5. The Air's GPU counters for a 768² step** (thread "Speed up the solver's
  substeps"): a Metal System Trace of `npm run stages`, before and after 52-13a-1, to say
  whether the carries are bound by loads, bandwidth or latency before any fusion (B in the
  research note) or half-float work.
  - **52-13a-5 audit (2026-12-06, `origin/main` `48d71d1f`, no source or check code changed):**
    remains open and requires an interactive GUI Instruments / Xcode Metal Frame Capture
    session on a real GPU (matches `#1137`'s finding). On this Apple M4 (`Mac16,12`, macOS
    `27.2.1` `26B131`, Xcode/Instruments `27.2` `27B52`):
    1. *Command-line `xctrace` exports no limiter, bandwidth, or latency counters:*
       `xcrun xctrace record --template "Metal System Trace" --all-processes` exports 0 rows
       in `gpu-counter-info` and `metal-gpu-counter-intervals`. Adding `--instrument "Metal
       GPU Counters"` (`--launch -- node scripts/stages.mjs --seconds 8`, under `maclock`)
       lists `Counter Set: Performance Limiters` and `Shader Timeline: Enabled` in `--toc`,
       yet `gpu-counter-info` (`table[87]`) exports only `RT Unit Active` (`counter-id = 0`,
       all `gpu-counter-value` rows `0.000000000`), while `table[86]` (`counter-profile="3"`),
       `metal-gpu-counter-intervals`, `metal-gpu-counter-profile`, `gpu-aps-stream`, and
       `metal-shader-profiler-intervals` all export 0 rows. Public Metal `MTLDevice.counterSets`
       on Apple M4 exposes only `timestamp` (`GPUTimestamp`).
    2. *Dawn/Chromium shaders cannot be named in the trace:* in `metal-shader-profiler-shader-list`
       (`table[62]`) and `os-signpost` (`com.apple.Metal.AGXSignposts` / `ShaderTimeline`) from
       `chrome-headless-shell`, every compiled shader reports `Name=dawn_entry_point`, empty
       `Label=`, and `Pipeline=Dawn_ComputePipeline`, so individual dispatches cannot be
       matched by name to the carries (`bodyAdvectSplitOnSub`, `mixAdvectSub`, `carryHeat`,
       `surfaceAdvectOn`) from CLI trace exports.
    3. *Current `origin/main` `768²` stage baseline:* `npm run stages -- --grid 768 --seconds 10`
       prints `19 stages, 137.34 ms a step split, 98.53 ms whole` (`advect dye` `30.923 ms`
       `22.5%`, `mix` `28.104 ms` `20.5%`, `surfaceHeight` `23.857 ms` `17.4%`, `carry heat`
       `16.616 ms` `12.1%`, `the drawing 8.83 ms a frame`; pre/post `52-13a-1` stage timings
       were already measured in `#1137`). Reading whether the carries are load-, bandwidth-, or
       latency-bound needs the owner to capture and inspect the trace in the Instruments GUI or
       Xcode Metal Debugger (`.gputrace`).
  - 2026-12-19, #1787: macOS 27 adds `metalperftrace`, a command-line GPU trace that WWDC26 says   exports per-shader limiter counters, which `xctrace` would not (the block since 12-06). Dawn's   shaders also need labels or every one shows as `dawn_entry_point`. Before launch, in the MBP   readings: `docs/plan/needs/52-13a-5-metalperftrace-mbp.md`. Its table decides 53-59, 53-60 and   53-8 (stage B row 8: pass fusion and half precision).
  - 2026-12-19, #1794: moved into tier N, before the launch, taken in the MBP readings batch.
  - 2026-12-19, #1792: macOS 27 adds `metalperftrace`, a command-line GPU trace that WWDC26 says   exports per-shader limiter counters, which `xctrace` would not (the block since 12-06). Dawn's   shaders also need labels or every one shows as `dawn_entry_point`. Before launch, in the MBP   readings: `docs/plan/needs/52-13a-5-metalperftrace-mbp.md`. Its table decides 53-59, 53-60 and   53-8 (stage B row 8: pass fusion and half precision).
  - 2026-12-19, #1792: moved into tier N, before the launch, taken in the MBP readings batch.
- **52-13a-7. The oil ride line sits on its bar on main** (found by 52-13a-1): `npm run
  oilride`'s "the oil's colour stays in the oil" reads 99.0% against a bar of 99.0% and
  fails, on main c594a3fc as on the branch, in the cloud lab. Find which way it rounds and
  why the share fell to the bar.
  - **52-13a-7 audit (2026-12-06, `origin/main` `375c1e59`, no source or check code changed):**
    1. *Which way it rounds:* `scripts/oilride.mjs` checks `end.inOil / start.inOil >= KEPT` (`0.99`)
       and prints `(v * 100).toFixed(1)` (`round half-up`). At `c594a3fc`'s physics (`mixCH = 0.048`,
       `inertia = 0`), `inOil / start.inOil` measures `98.981%` (`4989.3 → 4938.5`), which rounds up
       to `99.0%` while failing `< 0.99`.
    2. *Baseline on `origin/main` `375c1e59`:* Metal `npm run oilride` (`--plate=thin`) `inOil`
       `4996.1 → 4910.4` (`98.286%`, printed `98.3%` vs `99.0%`, FAIL; SwiftShader `98.2854%`),
       `--plate=air` `4996.1 → 4881.2` (`97.7%` vs `98.5%`, FAIL), `--plate=old` `4995.6 → 4924.2`
       (`98.6%` vs `98.5%`, `all 9 ok`). `bodyPartition` (`src/gpu/wgsl/fluid/oil.ts`) is not losing
       colour to water (`share` `100.02%`, `inWater` `0.36%` vs `1.0%`, `amberOut` `0.36%` vs `2.0%`);
       rather, `mix.r` (`oilIn`, `c >= 0.5`) fell `4170.0 → 4044.5` (`96.991%`), widening the edge
       band (`0.05 <= c < 0.5`: `150.7 → 217.8`, `576 → 845` cells) where `bodyPartition` keeps
       `oilDye ≈ 1.216·c` (`180.8 → 264.9`), plus Gibbs–Thomson solubility (`c < 0.05`: `6.3 → 64.6`,
       `36.4` across `28,822` cells in `0..0.01`, `53-3d`).
    3. *Why it fell from `99.3%` (`38w-29`) to `99.0%` (`c594a3fc`) and `98.3%` (`375c1e59`):*
       (a) `38e-2` (`9e226c1`) / `38e-2b` (`38616e05`, before `c594a3fc`): moving capillary pull from
       clipped cells (`OIL_CELLS`, `99.352%` / `6×`, `99.328%` at `mixCH=0.048, inertia=0`) to unclipped
       balanced-force `capFace` (`capCurve`/`capSpread`/`capFace`) moved `oilIn` `97.952% → 97.575%`
       (`oilBand` `183.4 → 194.8`), pulling `inOil` down `-0.37%` to `98.981%` (`99.0%` rounded, FAIL;
       also noted in `38w-38`); (b) `53-3` (`90818a03`) + `53-3g` (`440bb50d`): `mixCHPlan` scaling by
       `max(256, n) / 384` lowered `192²` `M·dt` from `0.048` (`4 × 0.012`) to `0.032` (`3 × 0.01067`),
       widening `oilBand` (`194.8 → 215.2`) and dropping `inOil` `-0.63%` to `98.348%` (and breaking
       `--plate=air` `97.7%`); (c) `56-1a` (`9b99d4f1`): thin-gap momentum (`inertia`) moved `-0.062%`
       to `98.286%` (`98.3%`).
    4. *Why left open for Claude Code / owner decision:* raising `MIX_CH_HOLD_GRID` above `256` breaks
       `npm run oilpace`'s Node assertions (`n in [256..1024]`), and adding `53-3h` strain scaling via
       `carryHeard.speed` restores `--plate=air` (`98.73%–98.83%` vs `98.5%`) yet still leaves
       `--plate=thin` at `98.974%–98.999%` (`< 0.99`, `endInOil ~4945` vs `startInOil 4996.1`).
       Resolving `--plate=thin` requires Claude Code to re-read `scripts/oilride.mjs` (`38w-38`;
       with `kick=0`, `main` already reads `99.066%`, while `kick=0.01` saturates `stampedVolume` to
       `98.285%`) or an owner/Claude decision on `53-3h` / `mixVolume` (`h·c` carry) / `53-3d`.
- **52-13b. The Metal side-car, decided on the M5 Max** (found by 52-13): rerun `all.sh`
  there first. Only if the numbers earn it: an N-API addon drawing the plate into its own
  CAMetalLayer from the page's fields over an IOSurface, in steps: (a) the addon, the layer
  and the handoff with spatial upscaling as the proof; (b) temporal upscaling fed the
  velocity field; (c) hardware-traced bubbles and drops with the denoiser for traced
  caustics, behind Light → Physical. Never a port of the solver. Risks: a frame of latency
  in the handoff, several fields packed into one page frame, a Mac look the web lacks, a
  native build to sign.

- **52-13v. Rays clearly better than the plate, then released** (asked by the owner,
  2026-11-29 7:48 AM PST, after the review sheet of the first films: "Let's continue
  developing the ray tracing before releasing it. There are a lot more features to add
  before it is clearly better than the current plates", and "Put the work in the plan").
  Until this item ships, Rays stays a development setting: its controls show only in a
  Mac app whose bridge can draw rays, or once a look has them on (the desk), and on the
  phone only while they are on (#1154), so the website, the downloadable app and the
  phone offer nothing that cannot draw. The work, in order, each a thread and a PR:
  1. **The picture first: what the review sheet lost.** 52-13q (the finish washes bright
     field out: mean luminance 0.91; a tone that keeps the dye's colour, then the plate's
     Brightness, Light and flash guard), 52-13t (a dark field that keeps the dye), 52-13w
     (the grain ring at the dish's edge), 52-13o with 52-13j (glitter flakes as small
     mirrors and the satellites as spheres, so the rays have glints and specks: none
     today against the plate's 192 a frame), 52-13l (the plate's framing and close-up).
  2. **The physics the plate has and the rays do not yet.** 52-13n (oil on water as two
     surfaces), 52-13f (the meniscus round a bubble), 52-13g (foam cells as clipped
     spheres, with the azure walls the owner chose for Foam Optics), the surface's heights
     from SurfaceHeight on every look that has one.
  3. **Motion and speed.** 52-13p (the denoiser on a moving plate, so `low` and above are
     showable), 52-13i (its softness; a plain running mean beat it, 0.0336 to 0.0631),
     52-13k (pooled reads), 52-13m (the picture into the wall as a texture), 52-13h, and
     52-13b (the tiers' times on the M5 Max at the wall's size).
  4. **Release.** 52-13r (rays on the show's own screen, not only the Metal projector),
     52-13e (the ray check on a Mac shard), and the native app as the download
     (13-native Gate A), since only it draws rays; then the controls are shown everywhere.
  **The bar, measured before release:** the same stirred dish filmed both ways
  (`node scripts/rayfilm.mjs`, the plate shader and the rays from the same fields), read
  by reelreader with `--liquid`, the rays under the default lamp at the `still` tier:
  colourfulness at least the plate's (53 on the 2026-11-29 film, the plate's dye glowing on
  black; on the lamp, bright field's like-for-like, 51; the rays 25 after 52-13q, 38 after 52-13l), glints a
  frame at least half the plate's (192; the rays 0), specks a frame from grain under 100
  (dark field 3,686, 301 after 52-13w), the illustrated index no higher than the plate's, and in dark
  field a dark-field index above 0.5 (-0.86 today). Then the owner's own pick on a review
  sheet of the two side by side, and his answers to 52-13s. A rays film that passes the
  numbers but not his eye does not ship.
- **52-13x. The flash guard reads the plate's picture, not the rays'** (found by 52-13q):
  with Rays on, the wall shows the rays' picture, but the guard's probe measures the
  plate's frame; the rays take the guard's gain (it is in the dimmer they are sent) but a
  strobe only the rays drew would not be counted. The app reports its picture's mean
  luminance over the bridge and the guard reads that while the rays draw. Parked with the
  rest of the guard's work (the owner, 2026-11-29: a show-start warning in place of a
  safety claim).
- **52-13y. Bright field's dye filling the frame as the plate's does** (found by 52-13q):
  with the finish the plate's, bright field's colourfulness (25) against the plate on the
  lamp (51) is the share of the frame the dye covers: the rays frame the whole 20 cm dish
  and its margin, the plate its own view. 52-13l (follow the plate's framing) is the step;
  measured after it on the same film, against `plate-lamp.mp4` (`node scripts/rayfilm.mjs`
  now films the plate on the lamp beside the plate as every look ships it).
  **Measured after 52-13l (Air M4, 2026-12-05, 360 frames, reelreader 0.2.4 `--liquid`):**
  bright field's colourfulness 25 → 38 (36 to 42) against the plate on the lamp's 51 (49 to
  53); mean luminance 0.92 against 0.84; specular highlights 0 a frame against 225; dark
  specks about 10 against 75; illustrated index 0.33 against 0.22. The framing closed half
  the gap. What is left is a picture brighter than the plate's (0.92 to 0.84) with no
  glints or fine specks: 52-13o/52-13j (glitter and satellites as small mirrors and
  spheres) and the dye's depth in the rays against the plate's Lamp Ground (one still frame
  of each, the same texel's colour, says which) are the next steps. Open until 51.
- **52-13e. `npm run raytrace` on a Mac shard.** Today its lines that draw are run by hand
  under the Mac lock; CI holds only that the generated optics are current.
- **52-13f. The meniscus round a bubble.** The liquid's surface is level in the scenes so
  far and meets a bubble at a crease. The real surface climbs the bubble over a capillary
  length (2.7 mm), finer than the solver's grid: a finer mesh near each bubble, from the
  Young–Laplace profile, not from the grid.
  - **52-13f audit (2026-12-13 on `origin/main` `a2e3d1e3`, no source or check code changed —
    blocked on `mac/` freeze, owner/architectural decisions, real-GPU judging, and Claude Code
    check ownership):**
    1. *Current state on `origin/main` (`a2e3d1e3`):* `mac/Sources/ChromaGlassRay/RayRenderer.swift`
       (`:60-66, 172-210, 255-318`) builds only a uniform `G × G` surface triangle mesh (`grid: 256`
       in `still`/`low`, `512` in `high`/`max`/`reference`, refitted in `load` via `rayMesh` in
       `mac/Sources/ChromaGlassRay/Resources/trace.msl:46-55`). `RayFields.scene`
       (`mac/Sources/ChromaGlassRay/RayFields.swift:199`) passes `heights` when present or flat
       `[depth]` (`side: 1`), and `scripts/rayscene.mjs:56-57, 131` passes `flat: DEPTH`. In
       `trace.msl:121, 131-140`, `rayTrace` skips triangle intersections when `inside >= 0` and
       sets a sphere's waterline `z0` and film thickness `span` by sampling `h0` at `p.xy / plate + 0.5`.
    2. *`mac/` frozen / out of scope (`THE SHOW`):* implementing a finer Young–Laplace meniscus
       mesh near each bubble belongs in `mac/Sources/ChromaGlassRay/` (`RayRenderer.swift`,
       `Resources/trace.msl`, `RayFields.swift`), while `mac/` and `desktop/` may not be touched
       in this feed (`THE SHOW` rule).
    3. *Owner decisions & real-GPU eyes (`docs/judging.md`):* requires deciding (a) geometry
       representation (per-bubble refined annular/local triangle mesh vs. adaptive/analytic surface,
       cap on meniscus count vs. `RayRenderer.maxSpheres = 16384`, and how overlapping menisci in
       rafts/foam `52-13g` combine without mesh self-intersection or fighting `inside >= 0`);
       (b) contact-angle and waterline coupling with `bubbleCentreZ(r, depth)` (`src/lib/rays.ts:91-94`,
       `CAPILLARY_METRES = 0.0027`) and `trace.msl:131-140`'s `z0` / `outside` / `film` span;
       (c) acceleration structure (`meshAS` / `ballDesc` / `pairDesc` / `scratch`) and frame-time
       budget across `RayTier.all`; plus real-GPU eyes (`docs/judging.md`) and `npm run raytrace -- --bench`
       on Metal (also paused behind active `deploy.yml` runs on `owner-mac`).
    4. *Check ownership & no brief/red check on `main`:* no Claude Code brief or red check for
       `52-13f` exists on `origin/main` (`scripts/raytrace.mjs` tests only flat water and a
       submerged sphere at `CZ = 0.0015, R = 0.001, DEPTH = 0.003` with `beside` asserted within
       `4e-3` of `flatWant[1]`, plus `fieldsBody`).
- **52-13g. Foam cells as clipped spheres.** Bubbles pressed together are not spheres: each
  cell is its sphere cut by the planes it shares with its neighbours, with a film on each
  plane and a Plateau border of liquid where three meet (the double lines of the owner's
  foam film). The intersection function takes the neighbours' planes; "Rebuild the foam
  from real optics" has the borders' shape for the plate shader.
- **52-13h. One traversal for the strata that agree.** Each stratum's path is traced whole
  even where all of them go the same way, which is most pixels: follow one ray and split
  only where the indices part them. The trace is half of `low`'s frame on the M4.
- **52-13i. The denoiser softens what the rays drew.** On the solver's scene the denoised
  tiers are smooth and soft: rims lose their edge and the lamp's small mirror image in each
  dome is gone, at `low`, `high` and `max` alike. The check's numbers say the history is
  the suspect and not the filter: root mean square from the reference 0.127 for one raw
  frame, 0.041 for the denoiser's first frame, 0.063 after 32 frames of it, 0.034 for a
  plain running mean of the same 32. A temporal denoiser that gets worse with frames on a
  still plate is being handed something wrong: look first at the jitter's sign and units,
  then at the guides (depth, normal and albedo are the first surface's only, and most of
  this picture is seen through a refracting one). Its cost also moved between runs with the
  Mac under other threads' load (9 to 33 ms at `low`, 9 to 102 at `high`, 14 to 320 at
  `max`, for a trace that held within a tenth): measure it alone before any denoised tier's
  frame time is trusted on any Mac.
- **52-13k. The rays' fields read from a pool, not a buffer each** (found by 52-13d):
  `src/engine/frame/rays.ts` reads the dye, the velocity and the heights through the
  solver's `readField`/`readSurfaceHeight`, which make a MAP_READ buffer each and write the
  solver's `sim` uniform for the downsample. Fine for one read in flight on a Mac, not how
  the show's readbacks are done: a pooled read like the Metal projector's
  (`src/lib/metalProjector.ts`), the three fields copied in one encoder, and the velocity
  sent as two channels on the GPU side rather than four cut to two on the CPU.
- **52-13l. The rays follow the plate's framing** (found by 52-13d). **Shipped (2026-12-05):**
  the page sends the plate's own view of its lead layer, read from the uniforms the plate
  was just given (`rayView` in `src/lib/rays.ts`: `uvToFluid`'s centre, Macro Zoom and
  closeup, the turntable's turn, and `dishToPlate` when the dishes are spread) in the
  header's four spare words; the app stands its camera a metre over that middle with the
  picture's height that span, turned with the plate (`RayView`, `RayFields.scene`), and
  scales the lamps about it so a dark-field ring keeps its angles; the denoiser's motion
  carries the camera's own move and a cut lets its history go (RayShow). `npm run raytrace`
  line 0b (the view is the shader's map, anywhere) and line 10 (the Mac: a wash framed on
  its edge, turned a quarter, the travel and a pan in pixels, the lamps of a framed view).
  Not followed: the kaleidoscope's fold (a camera cannot fold) and the second plate's
  throw (the rays draw the lead plate only).
  - **52-13l-2. A spread dish's disc in the rays.** Under Dish Spread the plate draws the
    lead dish as a disc and the stage round it; the rays frame the same view but draw the
    plate's margin past the disc. The disc's edge as the dish's real wall (52-13t's ring of
    grain is the same wall) is the step.
    *Check (2026-12-13, 50r-2b): `npm run raycontract`, `--owed=wall`.* Pass mark, in node:
    rays.ts exports `decodeRayFields(bytes)` (the page's reader, RayFields.swift's twin; its
    shape is the check's header), and every body, whole, framed and spread, has a `wall`: at
    0.495 to 0.5025 of the dish across from the middle, from the floor past the liquid's top,
    glass (Cauchy at 450/589/650 nm to 2e-3 of BK7's). The picture past it drawn as the stage
    is the Mac's to show. Owed with any of the three builds (the check's line 8 trips until
    it is written): `npm run raytrace` feeds the Mac's reader these bodies and compares its
    layers, media, wall and spheres with `decodeRayFields`, a Claude Mac run.
- **52-13m. The rays' picture onto the wall as a texture** (found by 52-13d): each frame
  is finished to BGRA bytes in shared memory and pushed through `pushPixels:` (one copy,
  about a millisecond at 1280 × 720), because that is the wall's tested way in. An
  IOSurface the tone kernel writes straight into (`pushSurface:` exists) saves the copy
  and keeps the picture in half floats for an HDR projector (52-3).
- **52-13n. Oil on water as two surfaces in the rays** (found by 52-13d): when SurfaceHeight
  is live its h is sent as the one liquid surface over air. The tracer holds two layers
  (upper first, each with its media); the oil's layer over the water's, each with its own
  Cauchy index, is what the physics is and what the plate's Physical surface (52-4) draws.
  *Check (2026-12-13, 50r-2b): `npm run raycontract`, `--owed=oil`.* Found writing it: the
  live fields send SurfaceHeight (the oil's layer, metres thick, as plateSurface.ts reads
  it) as the liquid's top, so a 0.4 mm drop is drawn as liquid 0.4 mm deep in the drop and
  0 m deep round it. Pass mark, in node: `encodeRayFields` takes `oil` (thickness, a square
  grid) and `decodeRayFields` returns two layers, the top as handed (air over oil) and the
  underside the thickness under it (oil over water), each index Cauchy's at 450, 589 and
  650 nm to 1e-3 (water 1.324 + 3046/λ², oil 1.47 at 589 nm with 4900), the dye in the
  water; and `raysFrame` on a stand-in solver whose SurfaceHeight is the drop sends a level
  top at the dish's depth and the drop's underside under it.
- **52-13o. Specks and foam walls in the rays** (asked by the owner with 52-13d, "add all
  the follow up items"): beyond 52-13j's satellites as small spheres, the foam's thin walls
  (Foam Optics' 47b-16, the azure walls the owner chose 2026-11-29) are planes of soap film
  between cells with Plateau borders where three meet; that is 52-13g's clipped spheres,
  and it is the half of the owner's foam film the rays cannot draw yet. Take 52-13j first
  (the specks, cheapest win for reelreader's numbers), then 52-13g with the walls as films.
  *Briefed (2026-12-15, PLAN 50r-4):* its first step, 52-13j's specks (**shipped (this PR)**), has had its red check
  since 50r-2b and never went to Antigravity: `npm run raycontract -- --owed=specks` is node only
  (the page's encoder and `raysFrame`, read back from the bytes), and a speck is one more sphere
  in the list `RayFields.swift` already reads, so the build is the page's alone. Hand brief 2750
  (52-13j-specks). Owed after it lands: a Claude run of `npm run raytrace` line 7 on the Mac with a
  body that carries specks. The walls (52-13g's clipped spheres, films between cells) are the
  tracer's, in Metal: no check a cloud agent can turn green, so not briefed.
- **52-13p. The denoiser judged on a moving plate** (found by 52-13d): line 6 of `npm run
  raytrace` judges the denoiser on a still plate only, and 52-13i found its history making
  a still plate worse. With motion now handed over, a line that moves a scene by a known
  shift per frame and holds the denoised picture to the reference drawn at the shifted
  place says whether the motion's sign and units (previous minus now, traced pixels) are
  right; until it passes, the `low`, `high` and `max` tiers are on trust and `still` is the
  one to show.
  - 2026-12-19, #1787: MetalFX's denoiser takes a mask of pixels already clean; the liquid's still   regions could pass it to save denoise work on a moving plate.
  - 2026-12-19, #1792: MetalFX's denoiser takes a mask of pixels already clean; the liquid's still   regions could pass it to save denoise work on a moving plate.
- **52-13r. Rays without the Metal projector, and on the show's own screen** (found by
  52-13d): the rays draw only on the projector drawn by Metal. A rehearsal with no wall
  plugged in opens that window on the laptop's screen, which works; the show's own plate
  on the laptop stays the plate shader. Whether the performer wants the rays there too
  (a preview of the wall) is the owner's to say once the wall is judged.
- **52-13t. A dark field that keeps the dye** (found by 52-13d's film): under the rays'
  dark field the dye's wash is gone (colourfulness 3 to the plate's 62), because level
  liquid turns no ray into the lens; the plate shader's Dark Field keeps the dye by a
  fill under it. The real microscope's answer is the same: a dim bright-field fill beside
  the ring (or a diffuser's halo spilling inside the cone), so the dye reads as a dim
  colour and the rims ride over it. The same film's dark field also drew a wide grey ring
  of grain at the dish's edge (most of its 3680 specks a frame): the dish's wall bending
  the ring's light into the lens, traced at one path a pixel with the denoiser off on
  `still`. Line 7 of `npm run raytrace` reads dark field only for "lit, but little":
  a line for the dye under it, and one for the edge, come with this.
  *Not briefable (looked at again 2026-12-15, PLAN 50r-4):* the whole build is the tracer's
  lamp (`trace.msl`, Metal) and its finish's metering (`rayTone`'s fixed dark-field share),
  and its pass mark is a picture only the Mac's tracer can draw (the dye's colourfulness under
  the rays' dark field against the plate's, and the dish edge's grain). The page's part would be
  one number in the body (the bright field kept beside the ring), too little to brief alone, and
  which number is itself a design call: the plate's own Dark Field dial (`fieldLight` keeps 1 − d
  of the bulb) or a diffuser's spill inside the cone. A Claude thread on the Mac writes the two
  raytrace lines and builds it; mac: mbp (ray tracing).
- **52-13u. A film of the rays that moves** (found by 52-13d's film): `scripts/rayfilm.mjs`
  stirs the lab's dye with a ring of twelve pushes and twenty steps, and reelreader read
  the plate film as frozen after 0.4 s and the ray films at a flow speed of 0.2 against
  real shows' 2 to 8. Its motion and the denoiser's (52-13p) cannot be judged on it: the
  scene wants a steady stir each frame (the lab's `vel` every step, as a pour holds one)
  and the 6 s at a show's pace. The same film read no glints in either ray film (121 a
  frame on the plate): the specks are 52-13o.
  Started 2026-11-29: `scripts/rayfilm.mjs` now pushes the same ring again before every
  frame (`--stir`, default 1) and steps four times a frame, as a show does at 120 steps a
  second filmed at 30; in the lab the dish's mean speed then holds at 0.0009 to 0.0011
  where it fell from 0.0006 to 0.0002 without. It films all three lamps and a grid of
  plate, bright, dark and gels. Shipped when reelreader reads its flow at a show's pace.

- **52-13z** (M, open, after launch): light-side caustics on the Metal ray plate. 52-13c traces
  paths from the camera, which finds a caustic only when a path happens to hit the lamp through
  the liquid's curved surface, so focused light comes out noisy or missing. Trace photons from
  the lamp through the same surface (Metal's ray intersector, the same acceleration structure),
  splat where they land on the floor plate, and read that map in the camera pass: the real
  optics of a lens-shaped meniscus focusing a lamp, not a painted glow. Judge against 52-13p's
  moving-plate denoiser on the MBP.
