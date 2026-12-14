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
