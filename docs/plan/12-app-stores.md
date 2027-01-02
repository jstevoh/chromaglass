# 12. ChromaGlass in the App Store and Google Play

Asked on 2026-09-27: "What would it take to create an Apple iPhone app and put it in
the store?", then "expand on this idea with the Android store". Steps 1, 4 and 4a are
built; the running order has where each step stands. The
full iPhone write-up, with a table of every browser feature the app leans on, is in
the project files (`iphone-app/iphone-app-plan.md`); this is the plan.

**The decision (2026-10-30).** With the Apple developer account open, the owner
asked whether to ship on the App Store now, then "The app could be free right?" and
"What about an android app in the play store?", and chose: write it into the plan,
build nothing yet ("no need to do this yet"). What was weighed:

- *iPhone and iPad: yes, later, free with nothing to buy.* The shell is built (step
  4). In a web view iOS gives no capture of other apps' audio, no Web MIDI, no RTMP and
  no projector window, so the app is a pocket plate and the Mac app's remote, which
  suits a free app. Nothing for sale inside means no in-app purchase rules and the
  easiest review. A "get Pro" link out to our own checkout is allowed only on the US
  storefront, at 0 % for now: in August 2026 Apple asked the court in *Epic v. Apple*
  for 15 % on linked-out sales and the Supreme Court is reviewing the contempt
  finding, so the first version carries no link (12-link).
- *Google Play: yes, later, free.* The Trusted Web Activity (step 3) is less work than
  the iPhone app and is the website itself. The Play account is opened as the LLC, an
  organization account (it needs a D-U-N-S number), which is not held to the closed
  test of 12 testers for 14 days that a new personal account owes (12-play-org).
- *Mac App Store: no, for now (12-mas).* The direct Mac app (§13) is already signed,
  notarized, self-updating from GitHub Releases and sold through Lemon Squeezy (§23).

**The shape.** Neither store needs a rewrite. The show is one web build, and both
stores take a thin shell around it, but not the same shell, because the two phones'
web views differ in what matters here:

| | iPhone | Android |
|---|---|---|
| Shell | Capacitor: the built site **bundled** in the app, drawn by WKWebView | Capacitor too (12-ctl-3, in place of the Trusted Web Activity first planned): the same bundled build, drawn by Android's WebView |
| WebGPU | iOS 26 (iPhone 11 and newer), Safari and WKWebView alike | Android's WebView, on fewer phones than Chrome (Android 12+, Qualcomm and ARM GPUs); where it has none the app says so and offers Chrome or the Laptop remote (`NeedsWebGpu.tsx`) |
| Web MIDI | None in WebKit; a CoreMIDI plugin later | None in the WebView either; Chrome has it, which the website on the phone keeps |
| Record and Render | A web download does not save in a web view: route to the share sheet or Photos | The same in the WebView: route to the share sheet |
| Updates | A new App Store build each time (guideline 2.5.2: no downloading code that changes the app) | A new Play build each release (12-ctl-ship), as on the iPhone |
| Offline | Everything is inside the app | Everything is inside the app, with no service worker (as on the iPhone) |
| Account | Apple Developer Program, $99 a year | Google Play Console, $25 once |
| Tools | Xcode on the Mac | JDK 21 and the Android SDK: `android.yml` builds a debug APK in CI; `npm run android` opens Android Studio |

A Trusted Web Activity is Chrome itself, not a web view, so Android gets WebGPU, Web
MIDI, WebCodecs, wake lock and downloads exactly as the website has them today. A
Capacitor Android app would run in Android's WebView instead, which has no Web MIDI
and whose WebGPU would need its own test; the TWA is less work and does more. iOS
has no equivalent (every iPhone browser is WebKit, and Apple does not take a shell
that just points at a website), so there the build ships inside the app.
*Overtaken 2026-11-09 (12-ctl-3, built 2026-11-11): a TWA is the https site, which cannot
open a plain ws:// socket to the Mac, so it could never be the controller; Android is
Capacitor too, and a phone whose WebView lacks WebGPU is sent to Chrome.*

`detectTier()` in `src/lib/platform.ts` already has a `native` tier keyed on
`window.__CHROMAGLASS_NATIVE__`; the iPhone shell sets it. The Android app is the
hosted site in Chrome and keeps the `hosted` tier.

**What each store asks for.**

- *Apple.* A bundle ID and App Store Connect record; permission strings for the
  microphone, camera, adding to Photos, and motion if Tilt goes native; a privacy
  policy URL and the App Privacy label (crash reports from `crashLog.ts` as
  Diagnostics, not linked; audio clips to AudD/ACRCloud when song ID is on; lyrics
  lookups to lrclib.net; no tracking); a privacy manifest; export compliance (HTTPS
  only); a 1024 px icon, 6.9" iPhone screenshots, an age rating and a review note.
  The review risk is guideline 4.2, minimum functionality ("a website in a wrapper"),
  which the bundled build, offline play and native mic, camera, motion and Photos
  answer. TestFlight puts it on the owner's phone before review.
- *Google.* Identity verification for the developer account; Digital Asset Links
  (`/.well-known/assetlinks.json` on Firebase Hosting, holding the app's signing
  certificate fingerprint) so Chrome drops its address bar; an Android App Bundle
  signed through Play App Signing, targeting the API level Google currently requires;
  the Data safety form (the same three data flows as Apple's label); a privacy policy
  (required, since the app uses the microphone and camera); the IARC content rating;
  a 512 px icon, a 1024×500 feature graphic and phone screenshots. A personal
  developer account made since late 2023 must run a **closed test with at least 12
  testers opted in for 14 days in a row** before it can publish to everyone; that is
  the longest wait on the Android side and cannot be hurried, so it starts early.
  Play's minimum-functionality and WebView policies are aimed at wrappers of other
  people's sites; our own interactive instrument is not what they catch.

Both listings say the show flashes, and that the flash guard (`src/lib/flashGuard.ts`)
limits it. Free is simplest on both: a price or in-app purchase adds agreements, tax
forms and a 15 % cut.

**Running order.** Steps marked *(owner)* need the owner's phone, card or account.

1. **Smoke test the site on both phones** *(owner)*: chromaglass.web.app in Safari on
   an iOS 26 iPhone and in Chrome on a recent Android phone. Does the plate start,
   hold its frame rate, take fingers, hear the mic? Whatever breaks here is fixed on
   the website first, and both apps inherit the fix. *iPhone: **passed**, the owner
   ran the site in Safari on 2026-09-27 ("iPhone works. I tested it"). Android: not
   yet run.*
2. **Open both accounts** *(owner)*: Apple Developer Program and Play Console, and
   install Xcode. *Apple's is open (2026-10); Play Console not started, to be opened
   as the LLC (12-play-org).* Apple's side, 2026-11-13: the App Store Connect record
   "ChromaGlass TV" (`app.chromaglass.tv`) exists and an Admin API key is kept by the
   owner outside the repo; the Apple TV app's builds go up from the owner's Mac with
   it (`tvos/README.md`, "TestFlight and the App Store"). Still owed: the iPhone
   app's own record for `app.chromaglass`, the key as a secret in one of main's
   environments so CI can upload, and the EU trader status (DSA) in App Store
   Connect, which only the owner can fill in.
3. **The Android shell** (one PR; *replaced by 12-ctl-3, 2026-11-09: a Capacitor app, since a TWA cannot be the Mac's controller*): a Bubblewrap project, `assetlinks.json` in
   `public/.well-known/` with a Firebase Hosting header so it serves as JSON, the
   manifest checked for what a TWA needs, and a CI step that builds the bundle.
   The upload key stays with the owner, never in the repo. Then the closed test
   starts, 12 testers for 14 days, while the iPhone work carries on. *Built instead as
   12-ctl-3 (2026-11-11): `android/`, a Capacitor project, its debug APK from `android.yml`;
   signing and the Play upload are 12-ctl-ship.*
4. **The iPhone shell** (one PR): Capacitor's `ios/` project with `webDir: dist`,
   no service worker in the app, permission strings, status bar hidden, minimum
   iOS 26, and an `xcodebuild` step on the macOS runner. ***Built*** (the "iPhone
   app" workflow compiles it for the simulator; `npm run ios` opens it in Xcode on
   the Mac), not yet run on a phone (`docs/judging.md` §16). Changed from the
   plan: the app takes the website's quality ladder, not the `native` tier's,
   because `capacitor://localhost` read as a laptop serving itself and would
   have offered a phone 1024² at three device pixels (`detectTier`, checked by
   `npm run applink`); it gets more once a phone's heat over a set is measured.
   Still owed from this step: the audio session (music through the speaker
   while the mic is on) and the idle timer, which lean on WebKit's own
   handling until the phone shows whether they need native code; the home
   indicator.
4a. **The app is also the laptop's remote** (asked for 2026-09-27: "make the
   remote control work on the iPhone app … switch back and forth between
   modes"). More › Laptop remote asks once for the laptop's address (paste the
   Phone line `npm run remote` prints, or type it) and remembers it; the remote
   carries it as `?relay=` and connects there, since the app's own origin has
   no relay (`src/lib/appLink.ts`). Play here goes back to the plate. Only in
   the app: the website's https page cannot open a plain ws:// socket to a
   laptop. Only the app's remote follows `?relay=`: review found that the
   laptop's display followed it too, so a crafted link opened on the laptop
   handed its show key and the show to any host it named; fixed before
   merge. `npm run applink` (Measure) checks all of it on a real relay with a
   stand-in laptop, the page on another origin and a stranger's host. ***Built***, not yet on a
   phone. ~~Open: the iPad in the app gets the full layout, which has no Laptop
   remote button yet, and neither does a phone that took More › Full layout~~
   *(shipped 2026-11-29, re-carried from #762: the desk's status bar has Laptop remote in the app,
   `desk-laptop-remote`, calling the phone's `goRemote()`; `npm run deskreach`'s `remote` line)*; a QR code on the laptop that opens the app straight
   into its remote (a `chromaglass://` link) would save the typing *(done without the URL scheme by 12-ctl-2, 2026-11-12: Scan reads the Phone · iPad panel's code in the app)*. The full layout's button has its
   check written first (2026-11-08): `npm run deskreach` line `remote` (in the app at 1024×1366 and
   1366×1024, `desk-laptop-remote` drawn without a tap, asking for the laptop as the phone's does),
   held since it shipped; the QR code is 12-ctl-2's Scan, not this line.
5. **Record and Render save natively on the iPhone** (one PR): the share sheet or
   Photos. The only feature that needs new code to work at all. *Not started.*
6. **A privacy policy page** on Firebase Hosting, and the store listings: text,
   screenshots from the lab and a real phone, icons, the feature graphic. ***Built***
   *but the screenshots* (2026-11-01): the privacy page (23.13) has a section for
   the phone apps; every listing field for both stores is in `docs/store-listings.md`,
   held to its store's limit by `npm run presskit`, with the App Privacy label and
   Play's Data safety answers; Play's icon and feature graphic are drawn by
   `npm run brand` (`docs/brand/store/`). Story in `docs/plan-shipped.md` §12.6.
   - **12.6-shots** *(owner's phone)*: the screenshots, 6.9" iPhone at 1320 × 2868
     and two to eight Android phone shots, taken from TestFlight and the closed test
     (step 7), not from the lab or a desktop browser: a store screenshot promises
     what the phone draws, and only the phone's own GPU shows its grid and frame.
   - **12.6-label**: the App Privacy row for email and user id depends on whether the
     iPhone app shows sign-in, which 12-ship decides; settle the label there.
7. **TestFlight and the closed test** *(owner)*: a full set played on each phone,
   watching heat, battery and audio routing; a by-hand check in `docs/judging.md`.
   *Not started.*
8. **Submit to both stores.** *Not started.*
9. **Later:** a CoreMIDI plugin so controllers work on the iPhone and iPad; the iPad
   and a Mac App Store build from the same Xcode project; Android tablets and
   Chromebooks come with the Play listing.

The phone layout (#173) is what both apps show, so the operating rule that every
feature ships its phone version is what keeps them whole.

**Items from the 2026-10-30 decision.**

- **12-ship** *(when the owner says go)*: one PR takes the iPhone app to TestFlight:
  the signing team in `ios/`, an archive and upload job in `ios.yml` from main only
  (the API key from step 2), step 5's native save, step 6's privacy page, and, if the
  app shows the sign-in, Sign in with Apple beside Google's (guideline 4.8) and
  deleting the account inside the app (5.1.1(v); both already noted in §23). Then
  the owner's set through TestFlight (`docs/judging.md` §16) and step 8.
- **12-link** *(later, US only)*: a "Get the Mac app" link from the iPhone app to our
  own checkout, once the court has set what Apple may charge on linked-out sales.
  Outside the US the app names no price and links to no purchase.
- **12-play-org** *(owner; cleared Google's review 2026-11-12)*: the Play Console account as the LLC (organization,
  D-U-N-S number), not a personal one, so publishing does not wait on the 14-day
  closed test. Before it, step 1's Android smoke test. *Answered by 12-ctl-3
  (2026-11-11): the Android app is Capacitor, not a TWA, with cleartext and mixed
  content allowed, so it has the laptop remote as the iPhone's does.*
- **12-mas** *(not doing, for now)*: a Mac App Store build. It would need a
  sandboxed Electron build in place of the Developer ID one, give up
  `desktop/updates.js` for Apple's review of every release, and put at risk the
  system-audio loopback (`MacSckSystemAudioLoopbackOverride` and the local UDP tap in
  `desktop/main.js`, 23.8). Pro would have to be an in-app purchase (guideline
  3.1.1); a licence bought from our store may unlock it only if Pro is also sold in
  the app (3.1.3(b)), so two licence systems. Apple's 15 % is about $30 on Pro's
  $199 against Lemon Squeezy's about $10, and the tools VJs pay for (Resolume, VDMX,
  MadMapper, TouchDesigner) sell direct. Reopen only if Home's sales show buyers
  who would have found it in the store, and then as Home alone.

**12-ctl: the phone apps are the show's controller (asked 2026-11-08).** The owner: "shouldn't
we have 2 apps on each platform? tv apps to just show the visuals, and android and ios apps to
control the show?", then "lets get antigravity to build those apps". So on each store a TV app
(12-tv, it only shows the plate) and a phone app, which is one app doing both things the iPhone
shell already does: it plays the show itself (a pocket plate), and it is the Mac app's
controller, with the dials, the songs and the looks. Draw, the dials, the sequencer and the looks
are on the remote now (4a, `npm run applink`); what the controller lacks is written first as
`npm run controller` (owed lines named below, in Measure's `browser2` part), so Antigravity
builds against a red check (briefs in the project files, `antigravity/briefs-2026-11-09-phone-apps.md`):

- **12-ctl-find** (S, after 12-tv-2): the app finds the Mac on the network by the Mac app's
  Bonjour advert that 12-tv-2 adds, so neither typing nor a scan is needed. Its check is written
  when 12-tv-2's advert is on main. The advert is in (`server/bonjour.js`, `_chromaglass._tcp`,
  TXT `id` and `path`; `browse()` there is a querier a check can reuse).
  - 2026-12-25, #2363: the iPhone and iPad half is in, by the Mac's Bonjour announcement; Android's is not.
  - 2026-12-25, #2467: the iPhone and iPad half is in, by the Mac's Bonjour announcement; Android's is not.
- **12-ctl-ship** (Claude): the Android bundle signed through Play App Signing (the upload key
  stays with the owner, the CI secret is Claude's to wire), an upload job to the Play closed test
  from main, and the iPhone's half is 12-ship. Sign-in, in-app account deletion (5.1.1(v)), the
  licence Worker and anything that touches a key are Claude's, never in an Antigravity brief.
- **12-ctl-weight** (S, found 2026-11-11 building 12-ctl-3): the phone apps bundle all of
  `dist/`, so the Android debug APK is 148 MB (`android.yml`'s artifact, 147774968 bytes), and
  the iPhone app carries the same. Most of it is media the website streams: `dist/video` 81 MB
  (the cartoons 78 MB), `dist/music` 38 MB, `dist/press` 27 MB. Play's limit for a bundle's base
  is 200 MB, and a phone used as a remote needs none of it. Leave those folders out of the
  apps' copy (or serve them from the site when the app plays one) before 12-ctl-ship, and add a
  size line to `controller` so the bundle cannot grow back unseen.
  - 2026-12-26, #2467: `dist/video` (81 MB) was already removed in #850. `press`,   `landing`, `live` (and `video` as a guard) are now trimmed on every Android   and iOS Capacitor copy. Leaving `music` (37.7 MB) is tracked above as   `12-ctl-weight-music`, and the size line owed in `scripts/controller.mjs` is   tracked in `docs/plan/needs/12-ctl-weight-check.md`.

- **12-ctl-weight-music** (S, open): `dist/music` (37708667 bytes) still ships
  inside the phone apps because `src/lib/musicLibrary.ts` serves the four
  ambient shelf tracks from same-origin `/music/...`, `firebase.json` sends no
  `Access-Control-Allow-Origin` header on `/music/**`, and
  `src/app/useSoundSource.ts` sets no `crossOrigin = 'anonymous'`. Removing
  `music` without both CORS changes (or an owner decision to drop the offline
  shelf on the phone apps) would break playback or feed the Web Audio analyser
  silence.

- **12-ctl-android-awake** (S, open): the Android app's screen can still sleep on the remote. Its
  web view gives no wake lock either, and there is no plugin for it; `holdScreen` in
  `src/lib/iosShell.ts` is where one would be called.

- **12-ctl-reopen** (S, open): the app always opens on its own small plate, so a device that is
  only ever the remote takes two taps to be one. One that was last a remote could open as it.

**12-tv: the plate on a living-room TV (asked 2026-11-08; the owner chose route 2, the receiver app, the same day).** The
owner asked whether a Google TV / Android TV app should play the plate on a big
screen at home, unlocked by Home and Pro. What decides it is the TV's GPU, not the
store. The plate is WebGPU only (`src/gpu/device.ts` fails with `no-webgpu`, no
WebGL path), and the boxes people own are phone chips from several years ago: the
Google TV Streamer is a MediaTek MT8696 with a PowerVR GE9215 (the 2021 Fire TV Stick
4K Max's chip), the old Chromecast with Google TV a Mali-G31, the Shield a Tegra X1
stuck on Android 11. Chrome shipped WebGPU on Android 12+ for Adreno and Mali first;
Android TV has no Chrome, and the WebView only gets a restricted compatibility-mode
WebGPU (OpenGL ES 3.1) from Chrome 146 (blink-dev, January 2026). Samsung's and LG's
TV browsers have none. Unmeasured, but scaled from the M4's 1024² step (25.2 ms) a
GE9215 would hold a small grid at a few frames a second, if it starts at all. So the
routes, cheapest first:

1. **The computer draws, the TV shows (works today, free).** HDMI (Cast → Second
   display), AirPlay from the Mac to an Apple TV or an AirPlay TV as a second
   display, or Chrome's "Cast tab" to a Google TV. Tab casting is compressed video
   with lag, fine for an evening, not for a gig. Nothing to build but a guide page.
2. **A TV receiver app (recommended).** A thin Android TV app (a WebView shell,
   since TWAs need Chrome, which Android TV lacks) that opens a `/tv` page: it finds
   the Mac app on the same network, plays its plate as a low-latency WebRTC stream
   (`canvas.captureStream()` in the Mac app, signalled through the same relay the
   network display uses), and needs no WebGPU on the TV. Sound is heard and analysed
   where it plays (the Mac's system audio, 23.8), so the TV needs no mic: the boxes
   have none, only the remote's push-to-talk, and Android lets an app hear other
   apps only through a screen-capture consent most TV builds do not offer. When no
   Mac is on, the app plays a library of long rendered films (§6) so it is never a
   blank screen. Unlock: the TV shows a code and a QR, the owner signs in on the
   phone (device-code flow on Firebase Auth), and the TV asks `tierGates` /
   the licence Worker for Home or Pro, the same check the Mac app makes. No price
   and no buy button in the app, so Play Billing is not needed (the app only opens
   what an account already owns). The phone stays the remote. Size: M, two PRs (the
   Mac app's stream and the `/tv` page; the Android shell, D-pad focus and Play
   listing under 12-play-org), and the Mac app's live encoder (`desktop/live.js`)
   is the piece to reuse.
3. **The plate itself on the TV.** The same shell with the solver in the WebView.
   Only worth it if step 0 below shows a box that holds a usable grid; the cheap
   boxes will not, so this would sell only to Shield-class owners. Size: L, mostly
   a TV grid ladder and D-pad desks.
4. **Apple TV, the plate itself.** tvOS has no WebView at all, so it means porting
   the solver to Metal (the WGSL could be translated, the app around it could not).
   The Apple TV 4K's A15 would run it well. Size: XL, and AirPlay from the Mac
   (route 1) already gives Apple TV owners the picture. Not now.

**12-tv-apple (the owner, 2026-11-08: "an Apple TV app as well").** Route 2's
receiver, native on tvOS: a small Swift app (no WebView there) that plays the same
Mac stream route 2 builds, with the same TV-code sign-in and Home/Pro check. It
rides on route 2's stream and adds no work to the Mac side. The stream format is
the trap: libwebrtc has no official tvOS build, so either the Mac app also offers
low-latency HLS that `AVPlayer` plays natively (a second or two of lag, fine for an
evening) or the app carries a community WebRTC build. Store rules: a free app that
only opens what an account bought on the web, with no buy button or price, should
fit guideline 3.1.3(f) (free stand-alone companion), unchecked with Apple. Needs the
App Store Connect record from 12-ship. Size: M, after route 2's first PR, and
after 12-tv-hls (below).

- **12-tv-2: the Android TV app, the Bonjour advert and pairing by four digits
  (shipped 2026-11-12, merged with 12-tv-2b after #768 sat green unmerged; story in
  `docs/plan-shipped.md` §12-tv-2).** `androidtv/`
  (plain Java, a WebView on `/tv` plus NsdManager; the `Android TV app` workflow
  builds, unit-tests and lints it and keeps the debug APK); `server/bonjour.js`
  (`_chromaglass._tcp` from the show server itself, so `npm run remote` and the
  Mac app both advertise); `server/tv-pairing.js` (four digits, Allow and No on
  the laptop, a key per TV, Forget); `npm run tvpair`.
- **12-tv-2b: the Play listing (S; the repository's half built 2026-11-12, the
  owner's half in Play Console open).** The Play org account cleared Google's
  review on 2026-11-12. Built: the signed release bundle (`bundleRelease`, signed
  by the owner's upload key through the `ANDROID_UPLOAD_KEYSTORE` and
  `ANDROID_UPLOAD_PASSWORD` secrets, version code the run number; Actions →
  Android TV app → Run workflow with *release* ticked, main only, artifact
  `chromaglass-tv-release`); `scripts/android-upload-key.sh`, which makes the
  upload key on the owner's Mac with its own openssl (PKCS#12, password in the
  Keychain) and sets both secrets, and which 12-ctl-ship can share; the TV listing
  in `docs/store-listings.md` (no price, no tier, "needs the ChromaGlass app on a
  Mac" said plainly; data safety: nothing collected; the reviewer's App access
  text); the 1280 x 720 TV banner and the 320 x 180 launcher banner drawn by
  `npm run brand` (`tvBanner`, replacing the cut from the social card); six TV
  screenshots at 1920 x 1080 from the press stills. Found and fixed: with no Mac on
  the network the app showed only "Looking for the show…", which is all Play's TV
  review (a real TV, no Mac) would have seen, and a reason Play turns TV apps away;
  the first screen now has **Watch a sample film**, the press clips played in a
  `VideoView` with their CC BY music credit on screen, while it keeps looking (a
  Mac that turns up takes over). *Measure:* `presskit` (the TV listing's limits and
  no selling words, the banners' sizes with no alpha, the screenshots' sizes, the
  sample clips served by the site); the workflow's `bundleRelease` on every PR and
  its unit tests (every clip carries its credit). Owed by the owner: the upload key
  (one command), then the Play Console steps (create the app, the forms, the TV
  form factor, the first upload by hand).
- **12-tv-remote-2: more than presets from the remote (S, if asked).** The remote
  picks presets only. The owner's own looks and the set list's songs are the next
  things a sofa might want (the set list's Go is `cue-set-item` on the phone), and
  a long-press of OK could arm Go rather than cut to clean glass at once.
- **12-tv-2e: uploads to Play from CI (S, after the first upload).** Play's first
  bundle for an app must go up by hand in Play Console; after that the release job
  could send each bundle to the internal track itself with the Play Developer API
  (a Google Cloud service account the owner adds in Play Console → Users and
  permissions, its JSON as a secret). Shared with 12-ctl-ship's upload job.
- **12-tv-2g: the films on storage made for streaming (S, if needed).** 12-tv-2f
  serves the six films from a release of the repository behind the site's
  `/films/` redirect: free, but a release is for downloads, not for streaming to
  every TV that installs the app. If it is ever slow or refused, the redirect points
  at a bucket with free egress (Cloudflare R2, on the account the Workers use) and
  `npm run tvfilms` uploads there; no TV app changes. A TV that had no internet
  when the films failed shows the logo until the show comes back; it could try the
  films again after a minute.
- **12-tv-2d: the newer NSD calls (S).** `resolveService` is deprecated from
  Android 14 for `registerServiceInfoCallback`, which also follows a Mac whose
  address changes while the TV watches; the app uses the old call on every
  version today, which still works. And an IPv6 link-local address with a zone
  (`fe80::1%wlan0`) would need its `%` escaped in the URL; NSD hands back IPv4
  first on every box seen in documentation, so it is left until one does not.
- **12-tv-signin: films with the Mac off, and the TV-code sign-in (M).** Today
  `/tv` plays films only while the Mac's show server answers. With the Mac off,
  the shell opens the site's `/tv`, which shows a code and a QR; the phone signs
  in (a device-code flow: the licence Worker issues the code, the phone's signed-in
  page claims it, the TV polls and gets a short-lived token naming the tier) and
  the TV plays the long rendered films (§6) for Home and Pro. Licence Worker and
  auth: gets one Claude review before merge.
  - 2026-12-25, #2374: the page a TV sends its owner to was hidden behind the webpage on both   channels, and `npm run tvlink` stayed green because it mounts that page by itself and never   comes through `main.tsx`; line 27 of `npm run signin` holds that half now. It opens again on   Latest with this; Stable gets it at its next promote.
  - 2026-12-25, #2467: the page a TV sends its owner to was hidden behind the webpage on both   channels, and `npm run tvlink` stayed green because it mounts that page by itself and never   comes through `main.tsx`; line 27 of `npm run signin` holds that half now. It opens again on   Latest with this; Stable gets it at its next promote.
- **12-tv-hls: low-latency HLS beside WebRTC, for Apple TV (M, before
  12-tv-apple).** `AVPlayer` plays HLS natively and tvOS has no official
  libwebrtc. The Mac app's Live Show encoder (`lib/liveStream.ts`) already makes
  H.264 packets; the show server would cut them into fMP4 parts and serve an
  `.m3u8` on the LAN. A second or two of lag, fine at home.
- **12-tv-flat: the TV gets the plate without the wall's geometry (S).** The TV
  is sent `#liquid-canvas`, the wall as the projector has it, keystone and corner
  pin included; at home with no projector that is the plate as it is, but a rig
  that also feeds a projector sends its warp to the TV too. The Live Show's
  `stack` frames (37x-4d-1) are the flat picture to send instead.
- **12-tv-sound: the music on the TV's speakers (S, if asked).** The TV is sent
  no sound: the music plays where the Mac plays it. Sending the show's audio as a
  second track would keep it in step with the picture (WebRTC syncs the two),
  for a Mac whose music should come out of the TV.
- **12-tv-loops: six calm half-hour loops for a TV with no Mac (M, built
  2026-11-15, thread "Make calming 30-minute loops for the TV apps").** The
  owner, 2026-11-14: "audio free visuals that the appletv and googletv apps can
  use. like 10 different 30 minute loops that evolve over time and are calming."
  Films, not something the TV draws: a TV's web view has no WebGPU, tvOS has no
  web view, and the TV is a receiver (above). Each is the app's own Render a song
  of one calm look (`src/lib/tvLoops.ts`: Chemical Clock first, then Clock Glass,
  Aurora Borealis, Jellyfish Bloom, Velvet Underground, Lava Lamp; six, not ten:
  the owner, 2026-11-15, "Let's stick with 6 loops. We don't need 10"; Classic
  and Galaxy were made and failed the judge's light line, dimming with nothing
  heard) with Evolve on and a song of silence, so
  nothing moves with music and every change is the liquid's or Evolve's slow
  moves. The loop is an edit of the finished film (the Canvas loop's way, 43b):
  a minute's warm-up, the half hour, and twenty seconds crossfaded into its
  start, so it comes round with no seam. H.264 High 4.1, 1080p30, no audio
  track, on the GitHub pre-release `tv-loops-1`, reached at
  `https://chromaglass.art/loops/<id>.mp4` (firebase.json's 302). Made on a Mac by
  `npm run tvloops` (the render hook's new `toDisk`: half an hour is too long to
  hold in a page) and judged by it: length, no audio, the seam one step across
  a keyframe, no cut inside, moving every minute, its light and pattern kept;
  `npm run tvloops -- --controls` shows the judge each fault on films it makes
  (CI, `sound`). No phone part: the phone is the controller and the loops are
  for a TV with no show to control.
- **12-tv-loops-2: the TV apps play them (M, built 2026-11-15, thread "Ship the
  calm loops in the TV apps").** The owner approved the six, 2026-11-15: "The loops
  are fine. Ship them." Android TV: "Watch a calm loop" beside "Watch a sample film"
  on the start screen (one row, so a listed Mac never pushes the help off 540 dp);
  `Loops.java` is the app's copy of the list, `MainActivity.startLoops()` plays the
  one played last (the Chemical Clock the first time) in a `VideoView` with
  `setLooping`, round and round on the file's own crossfaded seam; Left and Right
  step to another, any key brings the name back, Back is the list. A Mac that turns
  up does not take over, unlike the sample: a TV that jumped to the show halfway
  through a calm half hour is not calm, and Back shows the Mac waiting. One loop
  round and round, not the six in turn: a cut from one liquid to another every half
  hour is the opposite of what was asked. Apple TV: "Watch a calm loop" on the
  sign-in and address screens, with no pass (the loops are the website's free
  films, not the show), `CalmLoops.swift`: `AVQueuePlayer` with `AVPlayerLooper`,
  muted, the idle timer off while it plays, the same keys (Menu back). That is also
  12-tv-apple-9's "something for App Review to see". `npm run presskit` holds both
  copies to `tvLoops.ts` (ids, titles, order, the address) and the site's `/loops/`
  redirect to the release; `LoopsTest` holds the stepping and the caption. No phone
  part: the phone is the controller, and the loops are for a TV with no show to
  control. Not seen yet on a real TV: Android TV build to Play's Internal testing,
  the Apple TV build goes up with 12-tv-apple-7's TestFlight recipe.
- **12-tv-loops-2b: the `/tv` page plays them too (S).** Found building 12-tv-loops-2:
  a browser or a TV's web view on `/tv` with no show still plays the sample films
  only; its `films` state could offer the loops, muted, from the same list.
- **12-tv-loops-5: the loops made again on the MacBook Pro (S, partly shipped 2026-12-14,
  thread "Update the TV apps' stock videos").** The owner, 2026-12-14: "Can we also update
  the stock videos on the Google and Apple tv apps?" The six were the Air's renders of
  2026-11-15. `npm run tvloops` gained `TVLOOPS_SIM` (the grid pinned, as `SITEFILMS_SIM`
  pins the site's films; 768, the grid the MacBook Pro holds live) and `--upload-as=<tag>`
  (each judged loop goes up as `<id>-<tag>.mp4` beside the file the TVs play, so the swap
  is two asset renames after every loop has been watched, and going back is the same two).
  All six were rendered at 768 with Evolve on and nothing heard. Watched against November's
  across the whole half hour (a keyframe time-lapse of each, cut from the release over
  HTTP), only two were better: **Aurora Borealis and Velvet Underground were swapped in**
  (fuller, cleaner swirls; the November files kept as `<id>-2026-11.mp4`). The other four
  keep their November files, for the reasons in 12-tv-loops-5a to 5d. No new app: both TV
  apps load `chromaglass.art/loops/<id>.mp4`, so a swap reaches every TV at once.
  - **12-tv-loops-5a: Chemical Clock fades to a dim blue haze with nothing heard.** Vivid
    for about a minute after the warm-up, then the dye greys out and only the clock's blue
    rings show on dark red for the rest of the half hour (mean grey 31 to 55 against
    November's ~75). Not the grid: the same at 512 (the app's own pick) in a six-minute
    test, and the site's December Permafrost film (Chemical Clock, with music) fades the same
    way after about three minutes. The judge passed it because its light line is relative
    to the film's own median minute, so a film dim from the start passes (12-tv-loops-5e).
    - 2026-12-24, #2146: - `src/engine/frame/stepRest.ts` still keeps the reaction feed disabled (`if (wax || reaction) dish.feed = false;`) after `#1620` (`83a069581`, 2026-12-15) reverted `layGelPool`, even though `#1627` (`634274973`) subsequently fixed `Exposure` to an iris gain on light so `npm run gelpool` no longer blows out fresh pools.   - `scripts/restingdish.mjs:268` currently pins `if (wax || reaction) dish.feed = false;`, `} else if (!s.keepFull && !clear && !reaction) {`, and `!/layGelPool\(/` — any fix that re-enables `layGelPool` in `stepRest.ts` owes a check move there (leave the check untouched and record `check move owed`).   - Next steps: (1) measure what drives the dye loss (`0.692` → `0.126`) over 10 silent minutes — e.g. `SlowEvolve` drift on `evaporationRate` / `globalSpeed` / `dyeBudget` (via esbuild bundle, since bare Node fails on `src/types`), `stepEvolve.ts` `thinPatch` / `blowAir(..., true)` / zero-dye `autoInject`, and uniform evaporation with no dye return; (2) check the BZ `exc` threshold in `scripts/clockalive.mjs` (currently `v > 0.25`) against Oregonator wave amplitude before treating the second failure as real; (3) implement the physical gel fix (likely restoring diffused `lib/gelPool.ts` pool feeding and/or stopping one-way dye loss on reaction gels) and re-run `npm run clockalive`.
    - 2026-12-24, #2332: - `src/engine/frame/stepRest.ts` still keeps the reaction feed disabled (`if (wax || reaction) dish.feed = false;`) after `#1620` (`83a069581`, 2026-12-15) reverted `layGelPool`, even though `#1627` (`634274973`) subsequently fixed `Exposure` to an iris gain on light so `npm run gelpool` no longer blows out fresh pools.   - `scripts/restingdish.mjs:268` currently pins `if (wax || reaction) dish.feed = false;`, `} else if (!s.keepFull && !clear && !reaction) {`, and `!/layGelPool\(/` — any fix that re-enables `layGelPool` in `stepRest.ts` owes a check move there (leave the check untouched and record `check move owed`).   - Next steps: (1) measure what drives the dye loss (`0.692` → `0.126`) over 10 silent minutes — e.g. `SlowEvolve` drift on `evaporationRate` / `globalSpeed` / `dyeBudget` (via esbuild bundle, since bare Node fails on `src/types`), `stepEvolve.ts` `thinPatch` / `blowAir(..., true)` / zero-dye `autoInject`, and uniform evaporation with no dye return; (2) check the BZ `exc` threshold in `scripts/clockalive.mjs` (currently `v > 0.25`) against Oregonator wave amplitude before treating the second failure as real; (3) implement the physical gel fix (likely restoring diffused `lib/gelPool.ts` pool feeding and/or stopping one-way dye loss on reaction gels) and re-run `npm run clockalive`.
    - 2026-12-24, #2467: - `src/engine/frame/stepRest.ts` still keeps the reaction feed disabled (`if (wax || reaction) dish.feed = false;`) after `#1620` (`83a069581`, 2026-12-15) reverted `layGelPool`, even though `#1627` (`634274973`) subsequently fixed `Exposure` to an iris gain on light so `npm run gelpool` no longer blows out fresh pools.   - `scripts/restingdish.mjs:268` currently pins `if (wax || reaction) dish.feed = false;`, `} else if (!s.keepFull && !clear && !reaction) {`, and `!/layGelPool\(/` — any fix that re-enables `layGelPool` in `stepRest.ts` owes a check move there (leave the check untouched and record `check move owed`).   - Next steps: (1) measure what drives the dye loss (`0.692` → `0.126`) over 10 silent minutes — e.g. `SlowEvolve` drift on `evaporationRate` / `globalSpeed` / `dyeBudget` (via esbuild bundle, since bare Node fails on `src/types`), `stepEvolve.ts` `thinPatch` / `blowAir(..., true)` / zero-dye `autoInject`, and uniform evaporation with no dye return; (2) check the BZ `exc` threshold in `scripts/clockalive.mjs` (currently `v > 0.25`) against Oregonator wave amplitude before treating the second failure as real; (3) implement the physical gel fix (likely restoring diffused `lib/gelPool.ts` pool feeding and/or stopping one-way dye loss on reaction gels) and re-run `npm run clockalive`.
  - **12-tv-loops-5b: Clock Glass breaks into small dark holes over the half hour, and its
    render ran ten times slower.** At 768 the first six minutes are clean (large oil cells,
    440 s in 4.3 min, pattern 22.7 of 23.8), but the half hour turned dark brown and broke
    into many small holes, and took 145 min where the others took 11 to 29. Looks like the
    oil films' runaway at high grids (47p-7c-2w-d-3h) setting in after many minutes.
    **Measured and fixed in part (2026-12-15).** The December film was rendered before
    #1586, #1590 and #1593; on main (a90b948) at 768 on the MacBook Pro the half hour renders
    in 47 min at a steady pace and the worm pattern is gone (the slowness was 3h). Left:
    14 bodies at the start, 34 to 68 from minute 8 (most a few hundred cells: Evolve's drops,
    each sitting where it landed), and the water turning brown from minute 9 (the oil lost
    37% of its colour by minute 16 and the water gained ch2-heavy dye). Evolve off for 8 min:
    10 to 20 bodies, the water purple. The holes: on a curved glass the meniscus across the
    gap (2/h) pushes a non-wetting drop to the deep middle, where it meets the others; the
    solver took the 2/h off every wide body, right on flat glass and wrong on a dome, so no
    drop moved. `domeCurve` (capillary.ts) gives every edge 2/h_rest − 2/h_cover, exactly zero
    on flat glasses; `npm run domedrift`. The brown: 5s.
  - **12-tv-loops-5q: the live gap's part of the meniscus.** `domeCurve` reads the rest dome
    only, so flat looks stay bit for bit. A press thins the gap under it and by the same law
    should push the oil out from under it (2/h of the live gap, `sq`); that changes every
    pressed look and wants its own measure against the press checks (classicdish, filmrate).
  - **12-tv-loops-5t: Clock Glass's gathered oil reads as one black body.** With the dome's
    pull (5b) the MacBook Pro's 10 minutes at 768 held 9 bodies from minute 8 where main held
    42, but they gather into one large body in the middle that renders black for most of the
    film (the bodies were black from minute 2 to 3 on main and in November's film too). The
    oil carries five of the look's colours (red, amber, cobalt, coral, teal), and its share
    reads about [126k, 216k, 273k], high in every channel: dyed oils that merge mix their
    dyes, subtractively, toward black. Find whether the merged oil should stay that dark (a
    real dish's oils are dyed one colour per bottle, and merged bodies blend slowly) or
    whether the oil's own evening-out (bodyPartition's inside rate) or the seed's colours
    darken it faster than real. **Shipped in part (2026-12-15):** measured on the MacBook Pro
    (`npm run dyeprobe`, 8 min render at 768, seed 1102), the oil holds one hue everywhere
    (resultant 0.99 of 1) by 3.3 min of render time with Evolve on and off alike, every cell's
    least-absorbed channel at absorbance 2 where a single dye leaves one at 0.13: the merged
    oil really is all five dyes stacked. Two things levelled it faster than any oil does: the
    inside rate, 0.04 cells² a step, four thousand times a dye's Stokes–Einstein diffusion in
    the plate's mineral oil (1e-11 m²/s, now `OIL_DYE_DIFFUSION`), and the edge exchange
    levelling the colour all round a body's rim and through its tail (now only across faces the
    oil changes over). `npm run oilmarble`: amber and teal stripes three cells wide in one still
    body keep 86% of their contrast in 120 steps, 11% at the old rate. On the Mac the oil now
    reaches one hue at 6.3 min, not 3.3, and still ends at it: **open (5t-b)**: what is left is
    the stirring and the carry's own spreading at Courant 14 to 38 (minmod, bodyAdvect). A real
    dish's merged oils also go to mud once stirred fine enough; a palette of neighbours in the
    oil (presetPlate.ts says why) would keep a merged body a colour, the owner's call.
    - 2026-12-18, #1702: the oils going dark is untouched here; the before/after stills show it on both.
    - 2026-12-18, #1772: the oils going dark is untouched here; the before/after stills show it on both.
    - 2026-12-18, #1792: the oils going dark is untouched here; the before/after stills show it on both.
    - 2026-12-18, #1822: the oils going dark is untouched here; the before/after stills show it on both.
    - 2026-12-18, #1937: the oils going dark is untouched here; the before/after stills show it on both.
    - 2026-12-18, #2006: the oils going dark is untouched here; the before/after stills show it on both.
    - 2026-12-18, #2097: the oils going dark is untouched here; the before/after stills show it on both.
    - 2026-12-18, #2332: the oils going dark is untouched here; the before/after stills show it on both.
    - 2026-12-18, #2467: the oils going dark is untouched here; the before/after stills show it on both.
  - **12-tv-loops-5s: Clock Glass's water browns under the automatic hands.** From minute 9
    of the half hour the purple water turns brown: it gains dye heavy in the blue-absorbing
    channel while the oil loses 37% of its own colour. Candidates: the oil bottle's and the
    syrup's own tints (pale yellow, gold) laid as the water's dye by `pourLiquid` (a dyed oil's
    colour is in the oil, `addOilDensity`); Evolve's, Keep Full's and the resting hand's colour
    drops drawing the oil's colours into the water; small bodies dissolving and handing their
    colour to the water. Measure each on the MacBook Pro before changing a hand.
    **Shipped in part (2026-12-15):** measured (`npm run dyeprobe`, hands tallied): in 8 min
    Keep Full, the resting feed and Evolve's drops laid 2849 units of colour as water, five in
    six of it the oils' red, amber, teal, cobalt and coral. A food dye does not dissolve in a
    mineral oil, nor a Sudan in water, so a hand's drop on a dish dyed apart now carries the
    water's dye in water and an oil's in oil (`ownDye` in sim/dropSplash.ts, `npm run owndye`);
    the Mac's tally after: 2849 units, all the water's purple. But the brown is not the hands':
    an 8-minute render with Evolve off browns as much, with 30 units laid. That is 5u.
  - **12-tv-loops-5c: Jellyfish Bloom goes flat for a stretch.** Failed the light and
    pattern line: spread 6.2 against a median minute's 12.8 (0.48, the bar is 0.5).
    - 2026-12-24, #2332: Pure-Node inspection of `jellyfish-bloom` (`seed 1104`, `192²` mirror) shows the seed itself starts sparse and high-contrast (`seedMean 0.4017`, `dishMean 0.4252`, `std 1.2736`, `dark<0.05 65.6%`, `max 10.071` clamped to `6.0` on decay), with mixed mean absorbance `[0.55, 1.86, 0.33]` (violet-blue transmission `[0.79, 0.45, 0.87]`). The preset leaves `turbulenceScale` unset, so it inherits the default `0.5` (`turbulenceDetail: 3`), continuously stirring the closed dish via `stirPsi`, which matches December's 3–4× higher motion and immediate loss of dark water (`65.6%` → `1.7%–3.7%` after warm-up).
    - 2026-12-25, #2332: the harness is on main with no fix; its baseline waits on a Mac (`docs/plan/needs/12-tv-loops-5c-jellyflat-mac.md`).
    - 2026-12-24, #2467: Pure-Node inspection of `jellyfish-bloom` (`seed 1104`, `192²` mirror) shows the seed itself starts sparse and high-contrast (`seedMean 0.4017`, `dishMean 0.4252`, `std 1.2736`, `dark<0.05 65.6%`, `max 10.071` clamped to `6.0` on decay), with mixed mean absorbance `[0.55, 1.86, 0.33]` (violet-blue transmission `[0.79, 0.45, 0.87]`). The preset leaves `turbulenceScale` unset, so it inherits the default `0.5` (`turbulenceDetail: 3`), continuously stirring the closed dish via `stirPsi`, which matches December's 3–4× higher motion and immediate loss of dark water (`65.6%` → `1.7%–3.7%` after warm-up).
    - 2026-12-25, #2467: the harness is on main with no fix; its baseline waits on a Mac (`docs/plan/needs/12-tv-loops-5c-jellyflat-mac.md`).
  - **12-tv-loops-5d: Lava Lamp nearly freezes into a flat bright patch.** Failed two lines:
    its quietest minute moved 1.21 (2.3 keyframe steps, the bar 3; median 9.16), and its
    spread fell to 9.0 against 26.9. Brightness held (146 of 153).
    - 2026-12-24, #2332: Check for prior work found no commit in `git log origin/main`, no entry in `docs/plan/log/`, and no open PR claiming `12-tv-loops-5d`. Related merged PRs: `#2056` (Wax Glow, 7 bodies, `LAVA_WARM = 1.7`, `globalSpeed: 0.024`), `#2085` (`hueJourney: 0`, `beads: 0`, dropped `tonalMid -> hueJourney` cord in `presetsBeat.ts`), and `#2087` (`LAVA_ON_HOLD = true` in `src/lib/lavaHold.ts`, opened via `&hold=0`). Open PRs touching Lava Lamp to avoid fighting: `#2131` (softens `kickHit -> waxGlow` cord in `presetsBeat.ts` and `areaCords.ts`) and `#2140` (`59-37b`: adds `src/gpu/fluid/bottle.ts`, lowers `oilTension` to `0.18` in `presetsRetune.ts`, smooths `wax.ts` lighting).
    - 2026-12-24, #2332: Note that `lava-lamp` sets `automateRate: 0` in `src/presets.ts`, so with Evolve toggled on `SlowEvolve.step` returns `{}` while `stepRest.ts` (`RestingHand`) still runs on the calmest gap (`restGap(0, u)`), applying the heat gun (`discHeat`) and sparingly adding wax (`layWax`) if `fill < WAX_LOW`. Once `owner-mac` is free, run `lavalive` on `main` (and with `LAVALIVE_EVOLVE=0` to compare) before designing any physics fix.
    - 2026-12-25, #2332: the same for `lavalive` (`docs/plan/needs/12-tv-loops-5d-lavalive-mac.md`); low in the queue while Lava Lamp is set aside for the shows.
    - 2026-12-24, #2467: Check for prior work found no commit in `git log origin/main`, no entry in `docs/plan/log/`, and no open PR claiming `12-tv-loops-5d`. Related merged PRs: `#2056` (Wax Glow, 7 bodies, `LAVA_WARM = 1.7`, `globalSpeed: 0.024`), `#2085` (`hueJourney: 0`, `beads: 0`, dropped `tonalMid -> hueJourney` cord in `presetsBeat.ts`), and `#2087` (`LAVA_ON_HOLD = true` in `src/lib/lavaHold.ts`, opened via `&hold=0`). Open PRs touching Lava Lamp to avoid fighting: `#2131` (softens `kickHit -> waxGlow` cord in `presetsBeat.ts` and `areaCords.ts`) and `#2140` (`59-37b`: adds `src/gpu/fluid/bottle.ts`, lowers `oilTension` to `0.18` in `presetsRetune.ts`, smooths `wax.ts` lighting).
    - 2026-12-24, #2467: Note that `lava-lamp` sets `automateRate: 0` in `src/presets.ts`, so with Evolve toggled on `SlowEvolve.step` returns `{}` while `stepRest.ts` (`RestingHand`) still runs on the calmest gap (`restGap(0, u)`), applying the heat gun (`discHeat`) and sparingly adding wax (`layWax`) if `fill < WAX_LOW`. Once `owner-mac` is free, run `lavalive` on `main` (and with `LAVALIVE_EVOLVE=0` to compare) before designing any physics fix.
    - 2026-12-25, #2467: the same for `lavalive` (`docs/plan/needs/12-tv-loops-5d-lavalive-mac.md`); low in the queue while Lava Lamp is set aside for the shows.
  - **12-tv-loops-5e: the judge's light line is blind to a film dim from the start.** Every
    bar is a share of the film's own median minute; add an absolute floor read against the
    look's own first minute after warm-up, so 5a fails where it should. **Shipped 2026-12-14
    (thread "Add a half-hour picture check"):** `npm run tvloops` has a seventh line, every
    minute after the crossfade keeps 0.6 of its first minute's light, colour, pattern and
    motion (the half-hour marks, on the loop's keyframes, in colour), and an eighth with
    `--against=<file|url>`, every minute held to the median minute of the loop it replaces.
    Its controls are three hues now and gained a loop dim from its first sixth on (passes the
    old light line, fails the new one on light) and one greyed from there (fails it on colour).
  - **12-tv-loops-5f: a half-hour picture check for the launch looks (after the remakes,
    owner asked 2026-12-14 what to learn).** Every look check we have reads seconds to a
    few minutes; four of six looks went wrong only after minutes 2 to 10 of a half hour, and
    a show is an hour. Render each launch look for 30 min (silent and to one song on repeat)
    on the MacBook Pro, read it with reelreader per minute, and hold every minute's light,
    colourfulness and pattern to the look's own first minute after warm-up (not to its own
    median, 5e). Belongs beside the soak (54r-1a), which reads frame timing, not the picture.
    **Built 2026-12-14, the Mac run owed (same thread):** `npm run halfhour` renders the ten
    launch looks (jitter's six and the TV's six) for 60 s + 30 min at 960x540, silent and to
    `rainy-days.mp3`, Evolve on, `HALFHOUR_SIM` pinning the grid, and holds every minute's
    light, colour, pattern and motion (reelreader's design read on a pair of frames a fifth of
    a second apart every 2 s) to at least 0.6 of the first minute after warm-up
    (`scripts/halfhourmarks.mjs`); a first minute with no light, colour or motion to hold, a
    film cut short and a reference too short fail rather than pass. The bar was read
    off the TV release's own loops (`npm run halfhour -- --known`, over HTTP): the four
    December films the eye failed fall to 0.11 to 0.30 on their worst line (5a colour 0.46 and
    pattern 0.17; 5b light 0.50 and colour 0.30; 5c colour 0.11; 5d pattern 0.21 and motion
    0.13) and the two it held up as good keep at least 0.74 on every line. Controls in
    `checks.json` (`npm run halfhour -- --controls`, 53 lines on made-up colour films).
    Owed: the run itself on the MacBook Pro under maclock (about an evening), its table here.
    **First full run, 2026-12-14/15, MacBook Pro at 768², main c2e0d53 (Classic silent
    a91d9752): 4 of 20 films keep their first minute.** Passing: Soap Film (silent, motion
    0.80; music, motion 0.61), Ferro Paint silent (colour 0.82), Velvet Underground music
    (colour 0.61). Failing, worst lines: Classic silent pattern 0.45 (min 21), music light
    0.58 / pattern 0.48 / motion 0.55; Chemical Clock silent pattern 0.27 (light 0.59,
    colour 0.57), music pattern 0.15 (min 4); Lava Lamp silent pattern 0.23 / motion 0.15,
    music pattern 0.26 / motion 0.25; Clock Glass silent colour 0.19 (min 10), music colour
    0.40; Aurora Borealis silent colour 0.47 / pattern 0.43, music colour 0.52 / pattern
    0.53; Jellyfish Bloom silent colour 0.41, music colour 0.38; Velvet Underground silent
    light 0.26 / colour 0.15 / pattern 0.12; Oil & Water silent colour 0.39 / pattern 0.36,
    music colour 0.26 / pattern 0.44; Ferro Paint music colour 0.55. Renders 12 to 108 min a
    film. Music does not save a look: 9 of 10 looks fail to music too, mostly on colour
    (dyes mixing to one colour) and pattern (going flat), so 5g (Evolve feeding the dish)
    is needed with sound as well as without. Numbers and strips on the MacBook Pro in
    `~/cg-scratch/halfhour/out/` (`halfhour.json`). Each look's fix is re-read with
    `npm run halfhour -- --looks=<look>`.
    First MacBook Pro look (2026-12-14, 768²): Classic silent fails, its pattern 0.45 of its
    first minute at minute 21 (light, colour, motion kept); its music film closed the page
    as it began, the 82 MB song WAV sent through Playwright's pipe as base64. **Fixed same
    day:** the sounds are files in the built site the page fetches (a 1,862 s WAV served and
    decoded whole in cloud Chromium).
    Blind spot, by design: a look already wrong in its first minute after warm-up passes against
    itself; the TV loops hold to the file they replace (`--against`), the launch looks to
    nothing yet.
  - **12-tv-loops-5h: a read of break-up into holes.** The form scale (reelreader's
    autocorrelation length) could not tell 5b's oil breaking into small holes (0.64 of its
    first minute) from Velvet Underground's November loop filling in from a few big blobs to a
    full plate (0.47), so the half-hour marks print it and do not hold it; 5b fails on its
    browning instead. A read of dark holes inside the liquid (count and size of closed dark
    regions inside the bright ones, against the first minute) would hold the break-up itself.
  - **12-tv-loops-5i: five of the six files the TVs play today fade or stop over the half
    hour** (the half-hour marks, 2026-12-14): Lava Lamp's November loop freezes as December's
    did (pattern 0.22, motion 0.10 of its first minute by minute 21 to 28), Clock Glass's
    browns (colour 0.33), Aurora Borealis's December loop dims in its last four minutes (light
    0.53, colour 0.42; November's too, 0.37), Jellyfish Bloom's greys a little (colour 0.59).
    Only Velvet Underground's December loop keeps its first minute. Remake each after 5b and
    5g with `--against` the file it replaces and the seventh line green.
  - **12-tv-loops-5j: one render for the films.** `scripts/halfhour.mjs` copies
    `tvloops.mjs`'s Song-film render (save-picker stand-in, Evolve on, the grid pin) rather
    than move it out of a script whose Mac half no cloud session can run; move both onto one
    module after the half-hour run has proved the copy on the Mac.
  - **12-tv-loops-5m: Lava Lamp remade, Jellyfish Bloom kept** (2026-12-15). Both rendered on
    the MacBook Pro at 768 on main e329863 (the resting hand, 5g). Lava Lamp passes all seven
    lines (first-minute least: light 1.02, colour 0.94, pattern 0.74 at minute 26, motion 0.75
    at 28) and keeps its dark-red wax the half hour; November's wax is gone by minute 15. On the
    release as `lava-lamp.mp4` since 10:47 AM PST (November kept as `lava-lamp-2026-11.mp4`). Jellyfish Bloom fails line 7 on colour (0.50 at minute
    25), uploaded only as `test-fail-5m-jellyfish-bloom.mp4`. Renders took 30 min each, not 20.
  - **12-tv-loops-5v: Jellyfish Bloom fills the dish.** The 5m render is colour wall to wall
    from its first minute (magenta and violet, no dark water between plumes) and a flat soft
    blue from about minute 20; November's loop is dark water with bright plumes. The judge's
    lines cannot see a full dish (they hold each minute to the first). Find what fills it (the
    look's seed, Keep Full's top-up, the resting feed's blot rule) and give the judge a line for
    the share of dark water a look starts with, before the loop is remade.
  Remake 5a to 5d with `--upload-as` once their looks are fixed; the raws of 5c and 5d are on
  the MacBook Pro (`~/cg-scratch/tvloops-5/out`) for a re-cut.
    - 2026-12-24, #2332: Because `jellyfish-bloom` sets `plateUpright: 0.25`, `restingDish` selects `{ feed: true, reagent: false, heat: true, tilt: false }` — `12` feeds (`36` drops of amount `8`, each `105.5` dye mass) and `8` ten-second floor-heat holds in 10 silent minutes at `automateRate: 0.22` — and `seedMean` (`0.4017` on seed `1104`) sits below the `0.45` `sparseDark` threshold (`surfaceClear = 1`), whereas loads >= `0.45` flip it off. Once the Mac deploy queue clears, run `JELLYFLAT_OUT=scratch/jellyflat-main npm run jellyflat` to capture the untouched `main` live render and probes, then isolate `turbulenceScale`, `restingDish` feed/heat, `layerCount: 2` (`screen`), and `sealFlow`/`buoyancy` before committing the real-physics fix.
    - 2026-12-24, #2467: Because `jellyfish-bloom` sets `plateUpright: 0.25`, `restingDish` selects `{ feed: true, reagent: false, heat: true, tilt: false }` — `12` feeds (`36` drops of amount `8`, each `105.5` dye mass) and `8` ten-second floor-heat holds in 10 silent minutes at `automateRate: 0.22` — and `seedMean` (`0.4017` on seed `1104`) sits below the `0.45` `sparseDark` threshold (`surfaceClear = 1`), whereas loads >= `0.45` flip it off. Once the Mac deploy queue clears, run `JELLYFLAT_OUT=scratch/jellyflat-main npm run jellyflat` to capture the untouched `main` live render and probes, then isolate `turbulenceScale`, `restingDish` feed/heat, `layerCount: 2` (`screen`), and `sealFlow`/`buoyancy` before committing the real-physics fix.

**12-tv-lg and 12-tv-samsung: the LG and Samsung TV stores (asked 2026-11-27, plan only;
nothing built).** The owner asked what it would take. Both TVs run web apps, so the
receiver is one web app, not a port; the plate stays off the TV (their browsers have no
WebGPU, see 12-tv above), so these are receivers like the Android TV and Apple TV apps:
the six calm loops with no Mac, the Mac's live plate when there is one. Read from the
stores' own pages on 2026-11-27 (the owner has the short version as the "LG and Samsung TV
Plan" page):

- *LG (webOS).* Seller Lounge (a separate site, seller.lgappstv.com) takes an Individual
  or a Corporate Seller ("a licensed business title", so the LLC). Fees and any country
  limit are on that site and **not read**. Review: pretest, function test, content test;
  a rejected app comes back with a list; every update is reviewed again; no time is
  published. Submission needs the `.ipk` (`ares-package`), the images (icon 80 and 130 px,
  splash 1920 by 1080, store icon 400 by 400, name up to 20 characters), a UX scenario and
  the **current** self-checklist (an old one is rejected without testing). Mandatory UX:
  arrows, OK and Back all work, the Magic Remote cursor selects, every object has a
  selection effect, Back on the first screen asks to exit (webOS 6+, key 461). A packaged
  app has no cookies. Chromium: webOS 6 is 79, 22 is 87, 23 is 94, 24 is 108, 25 is 120.
- *Samsung (Tizen).* Seller Office: a new seller is a **Public Seller, which launches in
  the United States only**; other countries need an offline contract with Samsung and a
  content manager's approval (Partner). Fees and a D-U-N-S number are not on the pages
  read (a registration number is asked for under the EU's Digital Services Act). Package:
  `.wgt` with `config.xml`, signed in Tizen Studio; the same Tizen ID and author
  certificate for every update. Assets: icons 1920 by 1080 and 512 by 423, four JPEG
  screenshots under 500 kB, an English privacy-policy URL, a contact email, a UI
  description file, test logins. No review time is published. Chromium: 2020 is 69, 2021
  is 76, 2022 is 85, 2023 is 94, 2024 is 108. Samsung's development checklist and the
  partner page were **not read**.
- *Unknown, and decisive:* WebRTC on both. LG's forum says WebRTC is for contracted
  partners, other posts have it working on webOS 6.3; Samsung's pages are silent and a
  2017 forum post had a data channel failing. Hence 12-tv-web-0.

Items, in order:

- **12-tv-web-0: does WebRTC work on the TVs? (S, first).** Run the existing `/tv` page in
  LG's webOS emulator and Samsung's Tizen emulator; one real TV of each brand to confirm
  if an emulator says yes. A no means both TV apps ship as loops only. The owner's spare
  TV of each brand helps and is not required.
- **12-tv-web: one web receiver for both TVs (M).** `webtv/`, built from the `/tv` page
  and `tvLoops.ts`: the six loops as looping H.264 video (no sign-in, so a reviewer has
  something to see, as on Apple TV, 12-tv-apple-9), the Mac stream if 12-tv-web-0 passed,
  the TV's code sign-in (12-tv-signin), arrows, OK and Back only, a visible focus ring, a
  splash that is never black. Packaged, not hosted: a page on https cannot open the Mac's
  `ws://` link. A web view has no Bonjour, so the Mac's address is typed, as on Apple TV
  (12-tv-apple-1). No price and no buy button, so neither store's billing applies. No
  phone part: the phone is the controller. `npm run presskit` holds its loop list to
  `tvLoops.ts` as it does the other two apps'.
- **12-tv-lg: the LG listing (S, after 12-tv-web).** The `.ipk` from one script, icons,
  splash, the UX scenario and the self-checklist, then submit. The owner opens the Seller
  Lounge account as the LLC (a forum post says the country cannot be changed later: the
  United States). Expect a rejection round.
- **12-tv-samsung: the Samsung listing, United States (S, after 12-tv-lg).** The `.wgt`,
  assets, the UI description file; submit for the US model groups from 2020. The owner
  opens the seller account.
- **12-tv-samsung-partner: Samsung outside the US (the owner's call).** The offline
  contract; only worth starting if the US launch shows demand.

**12-tv-later: more screens, for later (asked 2026-11-29; plan only, nothing started).**
The owner, after the LG and Samsung plan above: add those "for later", and are there
others? Every item here is a receiver, not the plate: none of these devices has WebGPU
and a GPU that would hold the grid (12-tv above), except the headsets, which are noted as
the one place the plate itself might run. They come after 12-tv-web, 12-tv-lg and
12-tv-samsung, in no fixed order; the owner picks when. Nothing below has been tried on a
device, and each item's first step is the measurement that decides it.

- **12-tv-roku: a Roku channel (M, later).** Roku has no web view and no WebRTC: a
  channel is BrightScript and SceneGraph, and its video player takes HLS and DASH. So the
  live plate reaches a Roku only through 12-tv-hls (the Mac cuts its Live Show encoder's
  H.264 into an `.m3u8` on the LAN), at a second or more of lag, which is fine at home and
  is why the other TVs use WebRTC. The six calm loops (12-tv-loops) play with no Mac as
  plain HLS or MP4, and the code sign-in (12-tv-signin) is the pattern Roku channels
  already use. First step: whether Roku's player holds low-latency HLS parts from a LAN
  address, read from Roku's docs and tried on a stick in developer mode. Then the channel
  store's certification, which is its own review.
- **12-tv-fire: Fire TV (S, later).** Fire OS 7 and 8 are Android 9 and 11, so the
  Android TV app (`androidtv/`) should install nearly as it is: a second build flavour, the
  Amazon Appstore listing and its review. What to check: the app uses no Google Play
  services (NSD and the WebView are plain Android, so it should not), the YouTube films
  play in Amazon's WebView, and the remote's keys map. The trap: Amazon's newer sticks run
  Vega OS, which is not Android and runs only its own React Native apps, so a Fire TV build
  reaches the older and the Android-based models only. Read which models are which before
  starting.
- **12-tv-cast: casting with no app (S, later; route 1 of 12-tv written up).** AirPlay
  from the Mac to an Apple TV or an AirPlay TV as a second display, and Chrome's Cast tab
  to a Google TV or a TV with Chromecast built in, work today: the projector window goes
  on that display like any other. What is owed is a guide page with the steps and the
  honest lag, and a line in `docs/guide.md`. A further step only if the guide shows
  demand: a Cast button in the Mac app that sends 12-tv-hls's stream to the Cast receiver
  with no tab mirroring, or a custom Cast receiver (a small web app Google hosts for a
  registered sender) that answers the Mac's WebRTC offer as the `/tv` page does. This also
  covers the TVs with no store item here (Vizio, Hisense's VIDAA sets, many projectors),
  most of which take AirPlay or Cast.
- **12-tv-xr: Vision Pro and Quest as an immersive screen (M, later).** Two steps. First a
  receiver: the plate as a large screen or a dome around the viewer. On Quest the `/tv`
  page should open in Meta's browser (Chromium, WebRTC) and a WebXR layer puts it around
  the room; on Vision Pro the tvOS receiver (`tvos/`, Swift) is the starting point, if
  LiveKit's WebRTC package has a visionOS slice (unread). Second, only on Vision Pro: its
  M-class GPU may draw the plate itself in Safari if visionOS Safari's WebGPU holds the
  solver, which is a measurement to make, not an assumption. Sound stays on the Mac (23.8)
  either way. Watch for motion sickness with a moving plate all around: a still frame
  with the plate inside it is the safe default.
- **NDI out: §13 step 3, in progress (the owner, 2026-11-29: built now, for Pro).** The
  plate to VJ rigs and any NDI screen on the network, beside Syphon (13.2). It is built in
  §13, not here; listed so the TV plan shows every route out of the Mac.

Progress (2026-11-08): the transport is settled without HLS. LiveKit's
`webrtc-xcframework` (MIT, a binary Swift package of Google's libwebrtc, tag
150.7871.05) ships a tvOS slice, so the app answers the Mac's WebRTC offer exactly
as the `/tv` page does, at LAN latency, and 12-tv-hls is a fallback, not a
prerequisite. The sign-in it needs shipped first (12-tv-signin below).

Progress (2026-11-08, later): the app's core is written, in `tvos/` as a Swift
package that builds without Xcode: the offline pass check, the sign-in client that
keeps a live code on screen, and the relay's messages. `npm run tvswift` builds it
and runs it against the Worker's own `/tv/` handler (link, a code running out, the
pass verified, renewed to the next generation, a spent pass unlinking). Left: the
app target in `tvos/App` (the code screen with its QR, the video view answering the
Mac's offer through LiveKitWebRTC, the pass in the keychain), which waits on Xcode
with the tvOS SDK on the owner's Mac.

Progress (2026-11-08, evening): the receiver and the app are written. The /tv page's
connection rules are one Swift value, `ReceiverMachine`, driven over URLSession's
WebSocket by `ReceiverDriver`; `npm run tvswift` now also runs it against a stand-in
relay (live, a wrong key, a lockout, a show going off, a stuck picture). The peer
connection over LiveKit's WebRTC is `tvos/Video` (`LiveKitPeer`), and `npm run tvvideo`
proves it on a Mac with no Xcode: a Chromium page sends a canvas over WebRTC through a
stand-in relay, and the receiver goes live in 0.4 s and decodes 30 frames a second at
640x360, dark and light as sent (two mutations, a grey page and a receiver that never
reports a frame, each turn it red). The app (`tvos/App`, an XcodeGen spec) has the code
screen with its QR, the address screen, the show view over `LKRTCMTLVideoView`, and the
pass in the keychain; `.github/workflows/tvos.yml` builds it for the tvOS simulator and
runs `tvvideo` on a macOS runner when a PR touches `tvos/`. Open from it:

- **12-tv-apple-1, finding the Mac.** Today the TV reads the Mac's "TV at home"
  address (`RelayAddress`), typed with the remote. Bonjour (`_chromaglass._tcp`)
  would find it with no typing; the Mac side is route 2's, so it is agreed with the
  Google TV app before either builds it.
- **12-tv-apple-2, swift-crypto on Linux.** `npm run tvswift` runs on Measure's
  `logic` part, so a cold runner compiles swift-crypto's BoringSSL (about a minute)
  each time it runs. If that shows in the shard's time, cache `tvos/.build` or move
  the check to a Mac shard, where CryptoKit needs no build.
- **12-tv-apple-3, films while the show is off.** The /tv page plays films until the
  show starts (its `films` state); the app shows "Looking for the show…" on black. Play
  the same films (an `AVPlayer` over the site's film list) under the waiting screen.
- **12-tv-apple-4, the 50 ms jitter buffer.** The page sets `TV_JITTER_MS = 50` on its
  receiver (`jitterBufferTarget`); LiveKit's Objective-C API may not expose the
  receiver's jitter target. Find whether it does (`LKRTCRtpReceiver`), and if not,
  measure the TV's delay against the page's on one Mac (a flash on both screens filmed
  together) before deciding it matters.
- **12-tv-apple-5, a shorter link for the phone.** The code screen shows
  `chromaglass.art/?tvlink` to type on a phone; a path such as `chromaglass.art/tv-link`
  (a Firebase rewrite to the same page) reads better aloud and from across a room.
- **12-tv-apple-7, TestFlight and the App Store.** Built 2026-11-13: the bundle is
  `app.chromaglass.tv` (the record's), version 1.0; `npm run brand` draws the layered
  App Store icon (back, middle, front at 1280x768 and 400x240) and the top shelf
  (1920x720, wide 2320x720); a privacy manifest; `ITSAppUsesNonExemptEncryption`
  false; camera and microphone purpose strings, because LiveKit's WebRTC framework
  links the capture APIs and App Store Connect bounced build 1 without them
  (ITMS-90683); `Info.plist` versions read from the build settings. The archive is
  built unsigned and the export signs it in the cloud, since the team has no devices
  for a development profile (`tvos/README.md`). Build 1.0 (2) uploaded; the privacy
  page gained the Apple TV item. Left: the internal TestFlight group, the store page
  (screenshots from `docs/brand/store/tv/`, privacy and support URLs, the 3.1.3(f)
  review note: a free companion that only opens what was bought on the web, no price
  and no buy button), then submit (the owner's judging of the build, 12-tv-apple-6, skipped 2026-11-29, 54h-2).
- **12-tv-apple-9, something for App Review to see.** Found 2026-11-13 writing the
  review notes: the app opens on "Link this TV" (a Home or Pro account claims the code
  on a phone) and then "Find your Mac" (type the Mac's TV address), and App Review has
  neither a Mac nor a licence, so it would see a code screen and nothing more, a
  likely 2.1 rejection. The Android TV app answers the same problem with "Watch a
  sample film" on its first screen (the press clips, no account). The Apple TV app
  wants the same (`AVPlayer` on the public films, which is also 12-tv-apple-3's
  films while the show is off), plus a demo account with a Home licence and a short
  video of the Mac and TV together in the review notes. Before submitting.
- **12-tv-apple-8, the upload from CI.** Builds go up from the owner's Mac by hand.
  A job on the macOS runner with the API key as an environment secret would archive
  and upload on a tag, with the build number from the run number.

- **12-tv-signin-1, the TVs read it.** The Apple TV app (12-tv-apple) and the
  Google TV shell (route 2) call `/tv/code` and `/tv/poll`, show the code and a QR
  of `https://chromaglass.art/?tvlink=<code>`, keep the `cgtv1.` pass in the
  keychain (Android: EncryptedSharedPreferences), verify it offline against the
  built-in public key, and renew it through `/tv/renew` within a week of `exp`.
- **12-tv-signin-2, a list of linked TVs.** The Worker keeps each link now
  (`tvpass:<id>`, and `tvpasses:<email>` lists an account's ten), so dropping one
  is deleting its record; what is missing is the account page that lists them
  (when linked, a name the TV sends) with a button to unlink, if owners ask.
- **12-tv-signin-3, the live Worker carries `/tv/`.** The licence Worker is deployed by
  hand from the owner's Mac with the owner's go, so the merged `/tv/` routes answer only
  once it is redeployed; until then a TV cannot get a code.
- **12-tv-signin-3, KV's lag between locations.** Workers KV is eventually
  consistent across Cloudflare's locations, for up to about a minute. A phone and
  a TV served by different locations can see each other's writes late: the phone
  may be told "no such code" for a code the TV drew a moment ago, and the TV may
  poll "pending" for up to a minute after the phone linked it. Both recover on
  their own (the phone's player tries again, the TV keeps polling), so it is a
  delay, not a failure; if owners meet it, move the code and pass records to a
  Durable Object, which is consistent.
- **12-tv-signin-4, a renewal lost on the way.** Each renewal moves the link's
  generation on, and a pass from an older generation kills the link (that is how
  a copied pass dies). So a renewal whose answer never reaches the TV (the Wi-Fi
  drops mid-reply) costs a re-link with a fresh code. Rare, and safe; if it is
  met, keep the previous generation valid for a few minutes after a renewal.
- **12-tv-wall, the TV's stage at the wall's size.** `tapTvFeed` (lib/tvFeed.ts) sizes its
  stage from `canvas.width/height`, the governor's rung, the same shape NDI Out had until
  13.3-8: a lower rung sends the TV a smaller picture. WebRTC adapts its own resolution, so
  this matters less than for NDI, but the stage should take `wallPixelsOf(canvas)`
  (lib/platform.ts) as NDI does, with its check reading the window and not the canvas.
  Found 2026-11-29 while fixing 13.3-8.

**Step 0, before any build (S):** run the grid ladder in a WebView on a real Google
TV box (the owner's, or a $100 Streamer) and write down whether `navigator.gpu`
exists and what grid it holds. If it holds nothing, route 3 closes for good.
