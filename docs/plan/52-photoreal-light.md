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
  - 2026-12-25, #2332: exposure: a dial or a meter is the owner's choice; a dial at today's 1 could ship first.   `docs/plan/needs/52-2b-exposure-owner.md`.
  - 2026-12-25, #2205: exposure: a dial or a meter is the owner's choice; a dial at today's 1 could ship first.   `docs/plan/needs/52-2b-exposure-owner.md`.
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
  - 2026-12-19, #1822: on the Dawn plate the fix is small: `DawnPlate.swift` reads only   `maximumPotentialExtendedDynamicRangeColorComponentValue`, once at open (6b-10), and   `screenRange.ts` still reports `null`. Send the live `maximumExtendedDynamicRangeColorComponentValue`   to the helper whenever the screen changes it, and tone-map to that. Fits L5b (P3) if it has   room this week, else first after launch.
  - 2026-12-19, #1822: moved into tier N, before the launch if L5b has room.
  - 2026-12-19, #1937: on the Dawn plate the fix is small: `DawnPlate.swift` reads only   `maximumPotentialExtendedDynamicRangeColorComponentValue`, once at open (6b-10), and   `screenRange.ts` still reports `null`. Send the live `maximumExtendedDynamicRangeColorComponentValue`   to the helper whenever the screen changes it, and tone-map to that. Fits L5b (P3) if it has   room this week, else first after launch.
  - 2026-12-19, #1937: moved into tier N, before the launch if L5b has room.
  - 2026-12-19, #2006: on the Dawn plate the fix is small: `DawnPlate.swift` reads only   `maximumPotentialExtendedDynamicRangeColorComponentValue`, once at open (6b-10), and   `screenRange.ts` still reports `null`. Send the live `maximumExtendedDynamicRangeColorComponentValue`   to the helper whenever the screen changes it, and tone-map to that. Fits L5b (P3) if it has   room this week, else first after launch.
  - 2026-12-19, #2006: moved into tier N, before the launch if L5b has room.
  - 2026-12-19, #2097: on the Dawn plate the fix is small: `DawnPlate.swift` reads only   `maximumPotentialExtendedDynamicRangeColorComponentValue`, once at open (6b-10), and   `screenRange.ts` still reports `null`. Send the live `maximumExtendedDynamicRangeColorComponentValue`   to the helper whenever the screen changes it, and tone-map to that. Fits L5b (P3) if it has   room this week, else first after launch.
  - 2026-12-19, #2097: moved into tier N, before the launch if L5b has room.
  - 2026-12-19, #2332: on the Dawn plate the fix is small: `DawnPlate.swift` reads only   `maximumPotentialExtendedDynamicRangeColorComponentValue`, once at open (6b-10), and   `screenRange.ts` still reports `null`. Send the live `maximumExtendedDynamicRangeColorComponentValue`   to the helper whenever the screen changes it, and tone-map to that. Fits L5b (P3) if it has   room this week, else first after launch.
  - 2026-12-19, #2332: moved into tier N, before the launch if L5b has room.
  - 2026-12-19, #2035: on the Dawn plate the fix is small: `DawnPlate.swift` reads only   `maximumPotentialExtendedDynamicRangeColorComponentValue`, once at open (6b-10), and   `screenRange.ts` still reports `null`. Send the live `maximumExtendedDynamicRangeColorComponentValue`   to the helper whenever the screen changes it, and tone-map to that. Fits L5b (P3) if it has   room this week, else first after launch.
  - 2026-12-19, #2035: moved into tier N, before the launch if L5b has room.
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

*Continued in `52-photoreal-light-2.md` (52-4b to 52-9) and `52-photoreal-light-3.md` (52-10 on).*
