# Archive: 12. ChromaGlass in the App Store and Google Play

The closed items of [`docs/plan/12-app-stores.md`](../12-app-stores.md), moved here whole by `node scripts/planarchive.mjs`
and kept for reference. Ids are unchanged: `grep -rn '<id>' docs/plan/` finds an item here or
in the live file. Stories moved before 2026-11-21 are in `docs/plan-shipped.md`, under the same numbers.
- **12-ctl-1: the songs on the phone (shipped; story in `docs/plan-shipped.md` §12-ctl-1).**
  A Songs screen one tap from Draw and from Controls: the laptop's set list (tap to arm an item
  for the next Go) and its song shows (Run, Stop, Follow songs), sent as `RemoteState.setList`
  and `RemoteState.songs`; `npm run controller` lines `setlist`, `songs`, `display`.
- ~~**12-ctl-3**~~ *(shipped 2026-11-11)*: the Android app, a Capacitor project beside `ios/`; its story is in `docs/plan-shipped.md`.
**12-tv-1: the stream and the `/tv` page (shipped, PR 1 of route 2; story in
`docs/plan-shipped.md` §12-tv-1).** The show's page sends the wall's canvas to a
TV on the network as WebRTC video, signalled through the show server's relay
(`src/lib/tvFeed.ts`, `server/remote-server.js`'s `tv` role); `/tv?key=…` plays it
with no GPU (`src/components/TvDisplay.tsx`), films while the show is off; Home or
Pro on the laptop, three TVs at most; `npm run tv`.

What route 2 still needs, found while building 12-tv-1:

- **12-tv-remote: the TV's remote picks the look (shipped 2026-11-12; story in
  `docs/plan-shipped.md` §12-tv-remote).** Asked 2026-11-12, the TV staying a
  receiver: right and left play the next and previous preset on the Mac, OK a
  random one, up, down or Menu the list. The relay lets a TV pick only a preset
  the laptop listed, one every 0.4 s (`server/tv-remote.js`); the page reads the
  D-pad (`src/components/TvRemote.tsx`), the app passes on Menu and Back; the
  phone version is a tap bar. `npm run tvremote`; on a real TV `docs/judging.md` §126.
- ~~**12-tv-2h: the films through YouTube first, the splash, and the website's QR code.**~~
  (shipped 2026-11-15; story in `docs/plan-shipped.md` §12-tv-2h.)
- ~~**12-tv-2f: the samples are the channel's films; the logo on the loading screen.**~~
  (shipped 2026-11-14; story in `docs/plan-shipped.md` §12-tv-2f.)
**~~12-tv-signin~~: a TV signs in by a short code. Shipped (the licence Worker's
`/tv/` routes and the phone's `?tvlink` page); story in `docs/plan-shipped.md`
§12-tv-signin.** Open from it:
- ~~**12-ctl-2**~~ *(shipped 2026-11-12)*: Scan on the Laptop remote form, in both apps; its story is in `docs/plan-shipped.md`.
- ~~**12-promo-1: the website in every app (S, built 2026-11-15).**~~ **Shipped**, not judged, taken as shipped 2026-11-29 (54h-2). The owner,
  2026-11-14: "put sufficient advertisements into all of the apps period tv, phone,
  whatever", pointing at the website "to try more free chromaglass.art visuals", and
  "Don't point them to purchase". One sentence in all of them, "Try more free visuals
  at chromaglass.art", with no price, tier or call to buy (which also keeps the store
  apps clear of steering to purchases outside them). The Google TV app had it from
  12-tv-2h (start screen, QR corner). The Apple TV app now has it too
  (`tvos/App/Sources/SiteCorner.swift`): the words beside a QR code for
  https://chromaglass.art drawn by CoreImage, on the address screen and over the
  black screen while it looks for the Mac, never over the live picture and not on
  the sign-in screen, whose own big code would be confused with it. The iPhone and
  Android phone apps have a tappable link (`src/components/SiteLink.tsx`) in More,
  on the laptop form and in the app bar over the remote, which Capacitor opens in
  the system browser (no `allowNavigation` hosts); the website shows none. Check:
  `npm run applink` (the words, nothing that sells, the TVs' copies the same, the
  Apple TV corner kept off the live picture; the link in all three places in the
  app, leaving for the site; none on the website). Unseen: the Apple TV corner on a
  screen (the tvOS build in `tvos.yml` compiles it), the link opening Safari or
  Chrome on a real phone (`docs/judging.md` §16).
- ~~**12-tv-2c: judged on a real TV (S, the owner's eyes).**~~ **Shipped**, not judged, taken as shipped 2026-11-29 (54h-2). Side-load the
  workflow's APK on a Google TV, pair it with the Mac app, watch an evening.
  Unseen so far: NsdManager against the advert on a real network, the advert
  beside the Mac's own mDNSResponder (both on udp 5353; it works on Linux in
  the check, and Node Bonjour libraries share the port the same way on macOS),
  and the WebView's WebRTC decode on a TV box. `docs/judging.md` §125; the
  sample film (12-tv-2b) on the TV too: the YouTube films play (12-tv-2h), or the
  site's do when YouTube will not, Back returns to the list, and a Mac starting
  its show replaces it.
- ~~**12-tv-loops-4: Evolve's pace for a half hour (S, after the owner judges the
  six).**~~ **Shipped**, not judged, taken as shipped 2026-11-29 (54h-2) (the owner also approved the six on 2026-11-15, 12-tv-loops-2). The loops use each look's own Evolve Speed. If a loop reads too busy or
  too still over half an hour, the fix is a slower or quicker `automateRate` for
  that loop in `tvLoops.ts` (a field it does not have yet), never a change to the
  look the show plays.

- ~~**12-tv-apple-6, the app on a TV, judged.**~~ **Shipped**, not judged, taken as shipped 2026-11-29 (54h-2). First run done 2026-11-13: Xcode built it
  and it ran in the Apple TV 4K simulator, showed its code, received its pass when a
  Home account claimed the code, and played the live plate over WebRTC. That run used a
  local copy of the licence Worker with a demo signing key and a local show server with
  a throwaway key, the address handed in at launch. LiveKit's tvOS simulator slice is
  arm64 only, so `project.yml` excludes x86_64 for the simulator SDK. Signed with the
  owner's team and on TestFlight since 12-tv-apple-7. Left: the owner installs it
  from TestFlight on an Apple TV against the Mac app's own show and the live Worker,
  and judges it before it is submitted for review.
- **12-tv-loops-3: the loops on the channel (shipped 2026-11-21: all six public on the channel, silent).** The same six files to
  YouTube as ambient films (uploading is a standing OK), titled by look, so the
  channel has a long calm film of each.
- **12-tv-loops-5u: a film render makes blue-absorbing dye in Clock Glass's water.** — **Shipped** 2026-12-17, #1673 (`docs/plan/log/2026-12/17-water-spreads-own-colour.md`). Found
  with `npm run dyeprobe` on the MacBook Pro (768, seed 1102, silent): in render mode the
  water's third channel (the absorbance of blue, which turns purple to maroon and brown)
  climbs from about 13k to 120k–143k in 8 min, Evolve on or off, from about minute 3, while
  the plate's total in the other two channels holds or falls: dye made, not moved, since the
  oil lost only 5k of its own. The live plate on the same build, four minutes: no climb
  (14k to 10k). Off in a render, one at a time: Rotation, Bubbles, Plate Pressure change
  nothing (ends within 0.1%); the music settings off (scene and audio mappings, Audio
  Impact) bring it on at under a minute. A render re-lays the look on a new solver at its
  start and syncs from the GPU every second step, where live syncs every step. Next: hook
  the render's own solver (the probe's census counts only the first), and look for a clamp
  that makes dye from a negative in the least-filled channel (bodyPartition's `max(out, 0)`,
  the carries' floors).
- **12-tv-loops-5u-b** — **Shipped** 2026-12-18, #1698 (`docs/plan/log/2026-12/18-fade-takes-water-colour.md`). (S, Claude, open) `decay` (the regulator's fade, the a = 6 cap and the
  open rim's drain) acts on the dye alone and never on the oil's share, so the next step's join
  puts the oil's colour back: the oil is immune to all three. The ledger shows it as a large
  balanced pair (about 500 blue a step each way by step 5,500). Scale the oil's share by the
  same factor in the same pass. Overlaps 12-tv-loops-5l (keep the oil's own dye out of the
  fade), which wants the opposite for the fade alone: decide them together.
- **12-tv-loops-5u-c** — **Shipped** 2026-12-18, #1698 (`docs/plan/log/2026-12/18-fade-takes-water-colour.md`). (S, Claude, open) `npm run dyeprobe`'s run hooks miss the slump's
  `slumpApply`, which goes through `runSlump`, so its `gapd` row reads the slump and `decay`
  as one, and the `bodyWater` inside `stepSlump` is not hooked either, so with this fix
  `slumpApply`'s row carries the oil's whole share out and the second join's puts it back. Hook
  `runSlump` and the split there too.
- **12-tv-loops-5w** — **Shipped** 2026-12-18, #1702 (`docs/plan/log/2026-12/18-violet-water-poured.md`). (S, Claude) *Clock Glass's violet water is laid as sheared pours of differing
  strength, and its feeds' water drops differ in strength (asked 2026-12-18: "not a lot of
  contrast and variation").* A feed drop at 0 strength is clear water: a dilution, it opens a
  pale hole in the ink where it lands. The owner's eyes on the film are owed
  (`docs/plan/needs/12-tv-loops-5w-violet-film.md`).
- **12-tv-loops-5u-d** — **Shipped** 2026-12-23, #2050 (`docs/plan/log/2026-12/23-air-readings.md`). (S) `gapd splitJoin#1` reads -400 to -3,200 blue a step on every read, the
  largest gap left; and the water's blue settles at 8-10k, under 5u's 13-26k. Find where the join
  loses blue.
  - 2026-12-22, #1937: Stays open pending the Air's confirmation ledger run   (`docs/plan/needs/12-tv-loops-5u-d-ledger-air.md`). The water's blue settling at 8-10k (5u-c:   30.4k -> 10.7k by step 2,800, then flat at 8.5-9.6k through step 28,700) is not a per-step loss   from `splitJoin`: 5u's own log (`docs/plan/log/2026-12/17-water-spreads-own-colour.md`) had   already fallen to 9.7k at step 5,576 and 11.9k at step 7,712 (26.1k was at step 16). Under   `decayBodies` (5u-b), oil's pigment (~269k) no longer fades while `evaporationRate` and   `regulatorEvap` (comparing total `meanDensity` to `targetMean`) continue to fade only the   water's colour until it balances the resting feed's drops (`clockGlassInk.ts`, `keepFull.ts`).
  - 2026-12-22, #2006: Stays open pending the Air's confirmation ledger run   (`docs/plan/needs/12-tv-loops-5u-d-ledger-air.md`). The water's blue settling at 8-10k (5u-c:   30.4k -> 10.7k by step 2,800, then flat at 8.5-9.6k through step 28,700) is not a per-step loss   from `splitJoin`: 5u's own log (`docs/plan/log/2026-12/17-water-spreads-own-colour.md`) had   already fallen to 9.7k at step 5,576 and 11.9k at step 7,712 (26.1k was at step 16). Under   `decayBodies` (5u-b), oil's pigment (~269k) no longer fades while `evaporationRate` and   `regulatorEvap` (comparing total `meanDensity` to `targetMean`) continue to fade only the   water's colour until it balances the resting feed's drops (`clockGlassInk.ts`, `keepFull.ts`).
- **12-tv-loops-5g: with nothing heard, Evolve should do what a light-show artist does.** — **Shipped** 2026-12-25, #2150 (`docs/plan/log/2026-12/25-ag-notes.md`).
  A real dish left alone does what 5a to 5d show: dyes mix toward one muddy colour,
  the reaction runs down, the wax settles; artists keep it alive with fresh drops, a
  tilt, heat. Evolve now only glides dials and turns the palette. Give it the artist's
  physical moves (a drop of fresh dye or oil, a slow tilt, lamp heat) at a calm pace
  when the music is silent, so the liquid is fed the way a real one is, not repainted.
  - 2026-12-25, #2150: already shipped by #1603 (`82da7d3cf`, merged 2026-12-15; marked `**12-tv-loops-5g shipped**` in `docs/plan/ledger-running-order.md:27`, with follow-ups #1605, #1606, #1617, #1618, #1620, and #1702). On `origin/main`, `src/lib/restingDish.ts` plans the resting hand (feed, reagent, heat, tilt), `src/engine/frame/stepRest.ts` runs it after Evolve's step with `DICE.rest` and `REST_X`/`REST_Y` through `tipPlate`, and `scripts/restingdish.mjs` (`npm run restingdish`, `scripts/checks.json:1042-1049`) checks its silence gate, pace, picks, holds, and film reader controls. The feed picked it up because `docs/plan/12-app-stores.md:559` still carries the unmarked bullet (even though line 566 right below references `(the resting hand, 5g)`). No code or `scripts/evolvemoves.mjs` harness was added; `12-tv-loops-5g` is listed on `Ships:` so the next plan fold closes and archives the stale entry at `docs/plan/12-app-stores.md:559`.
- **12-tv-loops-5u-e** — **Shipped** 2026-12-25, #2265 (`docs/plan/log/2026-12/25-50c-2o-takes-rate-and-probe.md`). (S): dyeprobe's render printed "engine never beat steadily (waited 45 s,
  longest gap 0.8 s)" and wrote no live contact sheet (no `min*.jpg`) on the Air, though the ledger
  itself is whole. The probe should say why the sheet is missing, or fail.
