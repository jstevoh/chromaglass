# 13-native-6b-14d: the Dawn helper packed into the signed Mac app

Ships: 13-native-6b-14d

View → Plate Drawn by Metal (13-native-6's switch) was in a repo debug build only, because the
packed app carried no Dawn helper. Now `scripts/macpack.mjs` packs one into
`Contents/Resources/dawnplate/`: the host, every local module it imports (found by following its
imports in `scripts/dawnplate-pack.mjs`, so a helper module another lane adds is packed without
a list to keep), the engine bundle `plate.mjs`, and a dawn.node thinned to arm64, checked to
export `importIOSurface` and to be built for no newer macOS than the app's own (26.0), and
signed with the app's identity before Node (library validation under the hardened runtime).
`mac/dawn/build.sh` now builds for macOS 26 (`MACOSX_DEPLOYMENT_TARGET`, with a stamp that forces
a full rebuild when it changes), and `desktop.yml`'s signed release run builds dawn.node on the
owner's Mac before the pack when cmake and go are there. Packing is never what fails a release:
a missing, wrong-arch or too-new dawn.node warns and the app ships without the item.

The app: `DawnPlatePacked.swift` (`PackedPlateHelper`) finds the packed folder and gives the
helper an environment of its own (no `NODE_*`, `DYLD_*` or `CG_DAWN*` from outside, `CG_DAWN_NODE`
the packed dawn.node); the menu item shows in a debug build or in a packed app that carries the
helper; the choice is off by default as before. The page's engine door (`Resources/engine.js`)
is now injected in release builds too, since the choice plays through it. The check doors'
words stay out of the release binary (`--check-eval` in `PlateByMetalChoice` moved under DEBUG).
The lane where the page stops drawing its plate should read `PlateByMetalChoice.playing` (chosen
and not refused) rather than `chosenAtLaunch`.

Checks: `npm run dawnplate`'s new line runs the helper staged as the app packs it, in a folder of
its own: 100% lit, 35 colours on llvmpipe; by hand, the same folder without
`dawnplate-film.mjs` exits 1 (`ERR_MODULE_NOT_FOUND`). `node scripts/macpack.mjs --check` on a
Mac holds a packed helper to: its files there, dawn.node signed by the app's team, arm64 only,
minos 26.0 or older, loaded by the packed Node with `importIOSurface` under a stripped
environment, and the packed host drawing a look offscreen. A build that was given a dawn.node
(`--dawn-node`, or the release run's `CG_DAWN_NODE`) and still packed no helper is red there. The Swift was written in the cloud
and builds in CI's macOS job. The owner's packed app with the switch on is
`docs/plan/needs/13-native-6b-14d-mbp.md`. No phone change: the Mac app alone.

## Found
- **13-native-6b-14g** (S, open): `macpack --check` launches the packed app with a fresh
  `CHROMAGLASS_USER_DATA` but the app's defaults are shared, so on a Mac where the owner turned
  Plate Drawn by Metal on, the release check plays through the helper, and a helper failure
  there turns the owner's choice off. Give check launches a defaults suite of their own.
- **13-native-6b-14h** (S, open): the first signed release run after this builds dawn.node from
  scratch on the owner's Mac (about twenty minutes, a few GB under `~/cg-scratch/dawn`), inside
  the native job's 90 minutes; later runs compile only what changed.

## Notes
- **13-native-6b-14e** partly: in a packed app with the switch chosen, a helper that will not
  open, or ends with an error, turns the choice off (`PlateByMetalChoice.refuse`, logged) and
  the page draws its own plate; the debug app started with `--dawn-plate` still shows its fail
  dialog. What the owner sees when it happens (a note on the page) is still open.
