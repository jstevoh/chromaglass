# Archive: 52. Light and lens as a photograph sees them (asked 2026-11-28)

The closed items of [`docs/plan/52-photoreal-light.md`](../52-photoreal-light.md), moved here whole by `node scripts/planarchive.mjs`
and kept for reference. Ids are unchanged: `grep -rn '<id>' docs/plan/` finds an item here or
in the live file. Stories moved before 2026-11-21 are in `docs/plan-shipped.md`, under the same numbers.
- **52-13d. The ray tracer live in the app.** **Shipped as an opt-in** (the owner,
  2026-11-29: "Ray traced bubbles are looking a little better. Let's push it out - but add
  all the follow up items to the plan"; thread "Ship ray-traced bubbles in the Mac app").
  A **Rays** setting beside Light (Off, Still, Low, High, Max: the tracer's tiers; on the
  desk's Camera section, the phone and MIDI) and **Rays Lamp** (bright field, dark field,
  gels). Off by default, so no look changes; the lamp defaults to **bright field**. Dark field
  was the first default (the foam work's choice, and reelreader found it draws a film's
  double-line edges), but the first film of the live rays (`node scripts/rayfilm.mjs`, on
  the Mac) lost the dye under it: level liquid bends no light, so the wash sent none to
  the lens (colourfulness 3 against the plate's 62; bright field 27, the bubbles lenses in
  the dye). Dark field is one step away on Rays Lamp.
  With Rays above Off, in the native Mac app, with View → Projector Drawn by Metal and
  the wall open, the page stops sending the plate's picture to that wall and sends the
  solver's state instead (`src/engine/frame/rays.ts`, the bytes `src/lib/rays.ts`): the
  surface's heights when SurfaceHeight is live, the dye as absorbance a metre, every
  bubble on the list as a sphere sitting in the liquid by its size, and the velocity as
  the plate uv the liquid moved since the last fields, over the frame door's sibling
  route `cgframe://frame/fields`. The app (`RayShow.swift`, `RayFields.swift`) lays out
  the whole dish from a camera a metre up, lights it with lamps sized from that geometry
  (a disc that fills the lens; a ring wholly outside it; azure and rose gels), hands the
  denoiser the liquid's motion in its pixels, traces, finishes to BGRA on the GPU
  (`RayRenderer.tone`, the probe's finish) and pushes it to the wall the page's frames
  go through. The dye's depth is settled as 2.2 times the solver's under Classic light
  and 1 under Physical (`raysDyeStrength`), so the rays' colour is as deep as the
  plate's. A Mac whose GPU does not trace rays answers in words and the wall keeps the
  plate. Held by `npm run raytrace` line 0b (anywhere: the body's length, a bubble's
  height) and line 7 (a Mac: the page's encoder read by the app's reader, every bubble
  back, motion in the denoiser's pixels, bright field lit and dark field lit only at
  rims). The owner's three questions on the 52-13c page (bright or dark field, is the
  fast tier showable, does it beat Foam Light) were not answered; the film above
  chose bright field and the tier is left to the performer. What it found, each an item
  in the open file: 52-13k to 52-13u.
