# 13-native-6b-14d: the packed app draws through its own Dawn helper
Need: mac
Mac: mbp
Item: 13-native-6b-14d
Run: on the release Mac once, `brew install cmake go` and `bash mac/dawn/build.sh` (about twenty minutes the first time, for macOS 26); then the signed native release run (desktop.yml, workflow_dispatch on main), or by hand `node scripts/macpack.mjs --dawn-node <dawn.node>` and `node scripts/macpack.mjs --check`; install that build on the MacBook Pro, turn View → Plate Drawn by Metal on, quit and open it
Waits: the pack's summary names the plate helper; `--check`'s dawnplate lines all ok (team, arm64, minos 26.0, importIOSurface, the packed host drawing a look); on the MacBook Pro the item shows, the plate draws under the page after the relaunch, hands land; moving dawn.node aside makes the next launch fall back to the page's plate and turns the item off
Added: 2026-12-19

Written and checked in the cloud (the staged helper draws on llvmpipe); the Swift builds only on
macOS, and the signing, minos and library-validation lines run only on a Mac.

Reading 2026-12-22 at `4506f10` (screen on and display awake all night, checked before each run; plan log `docs/plan/log/2026-12/22-mbp-readings.md`): not taken: it needs a hand at the Mac (a controller, a click, credentials or an installed signed app).

Reading 2026-12-23 on the MacBook Pro at `fda70ed91` (plan log `docs/plan/log/2026-12/23-mbp-readings.md`): not taken. The ChromaGlass.app installed on the MacBook Pro is the Electron 1.3.2808, which has no plate helper; this needs the signed native release installed and the View item ticked by hand.

Reading 2026-12-24 on the MacBook Air at `fda70ed91` (swap 9 to 12 GB on every run, so timings are not clean; plan log `docs/plan/log/2026-12/24-late-mbp-air-readings.md`): `mac/dawn/build.sh` reused its tree (one file recompiled); dawn.node arm64, minos 26.0. `macpack --dawn-node`: 227 MB, "plate by Metal 14.4 MB"; `--check` 32/33 ok, every dawnplate line ok (signed like the app, arm64 only, importIOSurface, the packed helper drew a look on the GPU); the one FAIL is NDI Out (`desktop/fetch-ndi.mjs` not run), not a plate line. The MacBook Pro install steps are still owed.
