# ChromaGlass for the Mac

> **No new builds since 2027-01-01** (the owner's word; PLAN.md 13-electron-off). The shows
> run on the native app in `mac/`, and `desktop.yml` builds and releases this app only while
> the repository variable `ELECTRON_BUILDS` is `on`, which only the owner sets. Nothing here
> is deleted yet: the installed copies are the spare for the show on 01-19, the last release
> (1.3.4038) is still what the site's download gives, and the native app's own build and
> checks read files in this folder (`electron-builder.config.cjs`, `fetch-ndi.mjs`,
> `liveSession.js`, `live.js`, `rtmp.js`, `libndi.js`, `ndi.js`, `ndiHelper.js`, `keys.js`,
> `updates.js`, `preload.cjs`). When and in what order it goes is in
> `docs/plan/60-native-app-2.md`, "Taking the Electron app out". It takes no new work.

The show, its server and the projector in one app (PLAN.md §13 step 1). It is the
website as `npm run build` makes it, packed into an Electron app together with the
show server (`server/remote-server.js`, the same file `npm run show` runs). Open it
and:

- the show opens from the server inside the app, with no network needed, ever;
- the phone remote, network displays and Art-Net work with no terminal, and so
  does OSC (UDP 9000) once *Show → OSC input* turns it on: it starts off, because
  OSC has no key and anyone on the venue's Wi-Fi could drive the show (Show →
  Show Server Details… prints what the terminal used to: the show key and the
  phone's address);
- the show key is kept between launches, so phones set up at soundcheck stay
  linked after a restart;
- a projector that is plugged in gets the show at once, in full screen, with no
  click, and again whenever it is plugged back in (Settings → Wall still switches
  this to Ask or Off);
- the show keeps its frames and timers when its window is covered or hidden, and
  the display does not sleep.

The site inside is the one from the day it was built. Every change still lands on
the website first; a release (below) brings it to the app, and an installed app
finds the release by itself.

## What it opens on: a Home or Pro licence

The app opens the show only with a ChromaGlass Home or Pro licence on the Mac
(PLAN.md 23.17d); the website stays the free tier. The first start shows a door
(`src/components/AppLicenceGate.tsx`):

- **Sign in** with the account the licence was bought with. Email and password
  finish in the app's window. Google, and the emailed link, finish in the real
  browser on the app's own server (`http://localhost:3000/show?macSignIn=1`):
  that tab fetches the account's key and files it with the app's server, and the
  app's window, which watches the server, opens by itself.
- A new password account is asked to **confirm its email** first (the licence
  Worker hands keys only to a confirmed address).
- An account with no licence gets **Buy Home** and **Buy Pro** (the store, in the
  browser) and *I have bought it: check again*.
- **Have a licence key?** takes a `cg1.` key typed in, checked offline.

Once a key is on the Mac it is verified against its signature at every start, with
no network and no time limit: a gig with no Wi-Fi opens like any other night. When
the app is online and signed in it asks the account again; a key the account no
longer holds (refunded) leaves the Mac at the next start, never in the middle of a
show. Home and Pro unlock what they unlock on the website.

The packed app always asks. From the repo (`npm run app`) it asks only with
`CHROMAGLASS_REQUIRE_SIGNIN=1`, so working on the app needs no key. A key for a
terminal show is still `CHROMAGLASS_LICENSE_KEY=cg1.… npm run show`.

## Getting the app

**The download.** The newest release is always at
<https://github.com/jstevoh/chromaglass-releases/releases/latest/download/ChromaGlass-mac-arm64.dmg>,
which is what the site's Download for Mac (Profile & Store, for Pro, and the
landing page) links to. Open it and drag ChromaGlass into Applications.

**A build of any commit, from CI (no Mac tools needed).** On GitHub: Actions → *Mac app* → *Run workflow*
on `main`. When it finishes, the run's *Artifacts* has `ChromaGlass-mac`: a zip
holding `ChromaGlass-<version>-arm64.dmg` (and a `.zip` of the app). It is built for
Apple silicon.

**On the Mac.** From the repo:

```sh
npm install
npm --prefix desktop install
npm run app        # run it from the repo, to try a change
npm run mac-app    # build the .dmg into desktop/release/
npm run desktop    # the check: the app, offline, on a lit plate (add -- --packaged for the built one)
```

## Releases and updates

**Making a release.** On GitHub: Actions → *Mac app* → *Run workflow* on `main`,
with *release* ticked. The run builds the app, runs the check on the built app,
and then publishes it as the repository's newest release, `desktop-v<version>`.
The version is the site's major and minor (`package.json`) and the run's number,
so each release is newer than the last with nothing to bump first. Pushing a
`desktop-v` tag no longer makes a release (2026-10-28): the run a tag starts is the
tagged commit's own copy of the workflow, which any branch can write, so it may not
sign. A release is never made by a
merge or a pull request: the site changes several times a day, and each release
tells every installed app to update.

**How an installed app updates** (`updates.js`). Twenty seconds after it opens, and every
six hours after, it reads `latest-mac.yml` from the newest release. When there is a
newer version:

- **Signed with a Developer ID** (below): it downloads in the background and
  installs the next time ChromaGlass quits. *ChromaGlass → Restart to Update* does
  it now.
- **Ad hoc, as today:** macOS will not let an app replace itself unless it is
  signed, so the app says the new version is out instead. *ChromaGlass → Download
  ChromaGlass <version>…* (or the button in Profile & Store) opens the new download;
  drag it over the old one in Applications.

**Install Updates Automatically** (*ChromaGlass* menu, and the switch in Profile &
Store's Mac app card; on unless switched off, kept in `show.json` as `autoUpdate`).
Off, the app still looks and says once that a version is available, and downloads
nothing until the performer picks *Install ChromaGlass <version>…*; that download then
installs on the next quit, or at once with *Restart to Update*. A version macOS has
already taken installs on quit whatever the switch says (Squirrel.Mac does that
itself), and the menu says *Restart to Update* for it.

Never in the middle of a show: while the show is on the projector or live, nothing
downloads by itself (it looks again ten minutes later), *Restart to Update* asks
first, and the owner's assistant's install is refused. Either way it never restarts,
opens a window or asks anything by itself: one notification on the laptop at most,
and none while a projector window is open. *ChromaGlass → Check for Updates…* looks
now. `CHROMAGLASS_NO_UPDATES=1` switches it off.

## First launch

Until it is signed with a Developer ID (below), macOS says it cannot check the app
for malicious software. Open it once, let macOS refuse, then System Settings →
Privacy & Security → *Open Anyway* (macOS 15 no longer offers this from the
right-click menu, and a double-click only says it may harm your Mac). After that
it opens like any app. In Terminal, `xattr -dr com.apple.quarantine
/Applications/ChromaGlass.app` does the same. The release notes and the profile
sheet say this for every build Gatekeeper refuses (`spctl` asks the built app in
`desktop.yml`); notarising (13.1-sign) is what takes the warning away.

macOS then asks, each once:

- **Accept incoming network connections?** Allow: this is the phone remote, network
  displays, OSC and Art-Net. Deny and the show still plays on the laptop and its
  projector.
- **Microphone**, the first time sound is switched on. The sound is analysed on the
  Mac, never recorded or sent.
- **Camera**, the first time the scene camera or a camera source is used.
- **Local network** (macOS 15), for the same reason as the first.

Looks saved in Chrome at chromaglass.web.app are not in the app: the app has its own
storage, like a second browser. In Chrome, save each preset you need as a file (the
download button beside it in the presets menu) and the MIDI map
(`.chromaglass-midi.json`), then load them in the app the same way.

## Signing it with your Developer ID (optional, once)

An Apple Developer Program membership ($99 a year, already needed for the iPhone
app) lets CI sign and notarize the download, so it opens with no warning. Add these
as secrets of the `mac-signing` environment (Settings → Environments → New
environment, named `mac-signing`; under Deployment branches and tags choose Selected
branches and add `main`; no required reviewers), not as repository secrets:

| Secret | What |
|---|---|
| `CSC_LINK` | Your *Developer ID Application* certificate and key, exported from Keychain Access as a `.p12`, then base64 (`base64 -i cert.p12 \| pbcopy`) |
| `CSC_KEY_PASSWORD` | The password you gave the `.p12` |
| `APPLE_ID` | Your Apple ID email |
| `APPLE_APP_SPECIFIC_PASSWORD` | An app-specific password from account.apple.com → Sign-In and Security |
| `APPLE_TEAM_ID` | The ten-character team ID from developer.apple.com → Membership |

The same environment holds one more, `DOWNLOADS_TOKEN`, which signs nothing: it lets a
release reach the public repository people download from, `jstevoh/chromaglass-releases`
(PLAN.md 19ak-96b, `scripts/downloads.mjs`, the last job of `desktop.yml`). It is a
fine-grained personal access token (GitHub → Settings → Developer settings →
Fine-grained tokens): repository access to `chromaglass-releases` alone, the one
permission Contents: Read and write, and a year to live. Each release says so from 45
days before it runs out; make a new one the same way and save it over the old. Without
it a release here still succeeds and the job warns; once this repository is private it
is red instead, because installed Macs would not hear of the version.

With them a Run workflow on main signs with the hardened runtime and notarizes; every
other run (each pull request, a run on a branch) signs ad hoc, which is what lets an
Apple silicon Mac open it at all. Why an environment (the security audit of
2026-10-28): the certificate signs anything as ChromaGlass, and the app installs a
newer signed build by itself. A repository secret is readable by any workflow a
branch's pull request writes for itself, and a pull request's build runs that branch's
own build config, scripts and dependencies; an environment that only main may use is
out of their reach. Once the environment holds the five, delete the repository copies
(Settings → Secrets and variables → Actions). `npm run cisecrets` holds the workflow to
this. Notarising adds a wait on Apple's notary service to
every signed run, from a few minutes to over half an hour (the first ones, on
2026-10-27, took about 30), which is why the build job allows 75 minutes. The
`.p12` and its key are kept off the repository; lose them and a new Developer ID
certificate is made on developer.apple.com and the two `CSC_` secrets replaced.
The first signed release is also the first that can
update itself in place; apps installed from ad hoc releases keep offering the
download, once more, and update in place from then on.

## How it is put together

- `main.js`: the main process. Picks the port (3000, the next free one if taken),
  keeps the show key, starts the server, grants the show's permissions (sound,
  cameras, MIDI, screens) to its own pages only, opens the show window, and puts the
  projector window on the projector's screen in full screen. Why each of these, at
  length, is in its comments. It hands the show server the Show menu's OSC-in and Syphon
  doors for the owner's assistant (`outputsHook`, PLAN 44k-14; also
  `globalThis.__chromaglassOutputs` for `npm run desktop`).
- `updates.js`: finds new releases and offers or installs them (above), with
  electron-updater; `npm run updates` checks it in plain Node, and `npm run
  desktop -- --packaged` checks the packed app against a feed of its own.
  The hand-over to the native app (PLAN 54n-1, 54n-2c): `macOSHold(info,
  systemVersion)` holds a release whose feed names a `minimumMacOS` this Mac is
  below and says why (state `held`, and Check for Updates says it); a feed's
  `handover: true` is the page's `state.handover`, and while it is on its way the
  page's show kit is kept in `userData` by `saveHandoverKit(fs, join, dir, text)`
  (`HANDOVER_KIT`, `HANDOVER_KIT_MAX`; ipc `chromaglass:handover-kit-save`).
  The feed itself is `node scripts/handoverfeed.mjs`; `npm run handover` checks both.
- `metalWall.js`: a wall drawn by Metal (PLAN 13.8a). A page renders offscreen at two
  thirds of a screen's pixels each way and is never shown; each frame goes, as the
  IOSurface it was painted into, to a native window on that screen, where MetalFX
  enlarges it and a display link presents it on the screen's vsync. Nothing in the menu
  opens one yet: the projector's own page cannot take this road while it is a window the
  show opens (the file's head says what was read and measured; PLAN 13.8f is the way round, in
  the native Mac shell).
  The Metal is a plain library in `native/metal/` (its README), bound for Node by
  `native/metal/binding.mm` here and built by `native/metal/build.mjs` (`npm --prefix
  desktop run native`, which `start`, `pack` and `dist` run first). `npm run desktop`'s
  Metal wall line checks the road with a page of its own.
- `pickSource.js`: Film → a window opens a visual picker with previews, app icons and search over every window and screen (replacing the 12-button message box; 49k / H5-03). `npm run assistant`'s `pick-window`.
- `windowGuard.js`: drops a show/hide event that reaches a window already
  destroyed (Electron's own listener threw "Object has been destroyed" on it, in a
  box over the show) and writes every main-process error to
  `~/Library/Logs/ChromaGlass/main.log`, never a box (`guardWindowEvents`,
  `logMainErrors`; also `globalThis.__chromaglassMainErrors` for `npm run desktop`).
- `preload.cjs`: tells the page it is in the app (`isDesktopApp()` in
  `src/lib/platform.ts`), which is what lets `useProjector` send the show to a
  projector without waiting for a click.
- `electron-builder.config.cjs`: what goes in the app (this folder, `dist/`, the
  server's two files), the Mac's Info.plist strings, and signing.
- `ndi.js`, `ndiHelper.js`, `ndiSender.js`, `libndi.js`: NDI® Out (PLAN.md 13.3; NDI®
  is a registered trademark of Vizrt NDI AB, https://ndi.video/). Show → NDI® Out (Pro)
  starts the NDI helper, a utility process of its own that loads NDI's libndi through
  koffi, and hands it and the show page the two ends of one MessagePort: the page posts
  the plate's pixels (src/lib/ndiOut.ts), the helper sends them, and a fault in NDI's
  closed library ends the helper, never the show. `makeNdiOut` (ndi.js) is the switch,
  Pro only by `isProTier`, its state `globalThis.__chromaglassNdi`; the page and the
  phone reach it through the preload's `ndi` (`set`, `state`, `onState`). The About box
  and the menu carry NDI's trademark line and its link, as NDI's SDK terms ask.
  `npm run ndiout` checks the helper and the switch in plain Node.
- `fetch-ndi.mjs`: puts NDI's libndi in the build. NDI's licence lets the app carry
  the library but keeps its SDK out of a public repository, so desktop.yml fetches NDI's
  signed installer on each build, checks NDI signed it, and copies out only
  `libndi.dylib`, its `libndi_licenses.txt` and the SDK's `Version.txt` into
  `vendor/ndi/` (ignored by git), which `electron-builder.config.cjs` copies into
  `Contents/Resources/ndi/`; electron-builder signs it with the app. The owner accepted
  NDI's SDK licence for ChromaGlass on 2026-11-29; the app's terms carry its end-user
  conditions (public/terms.html §5a). On a Mac with the SDK already downloaded,
  `NDI_SDK_PKG=<the .pkg> node desktop/fetch-ndi.mjs` uses it instead.
- `scripts/desktop.mjs` (`npm run desktop`): the check, run on the packed app by
  `.github/workflows/desktop.yml` on a Mac. Its NDI line (`scripts/desktop-ndi.mjs`)
  takes the app's own libndi and a receiver in the check (`scripts/ndiReceiver.mjs`).

Next in §13: Syphon out (step 2), a native add-on that publishes the plate from
Electron's shared texture, so Resolume, VDMX or OBS take the plate as a layer.
