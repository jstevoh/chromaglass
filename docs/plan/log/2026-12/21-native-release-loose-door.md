# The native release build: the loose-copy door line on a Developer ID app, and Dawn on the release Mac

Ships: 13-native-4d-2 (the loose-copy line on a signed build), 13-native-6b-14h (tools part)

The held build of 2026-12-20 (desktop.yml run 50840937228) built the Electron app and failed the
native job for two reasons.

- **The loose copy.** `macpack --check`'s "copied out of its bundle" line copies the app's main
  binary out of the .app and runs it pointed back at the app's own server and Node. On the ad hoc
  packs a PR makes, macOS runs that copy and the binary must refuse by itself. On the Developer ID
  pack a release makes (hardened runtime, sealed bundle) macOS kills the copy before `main()`, so
  it wrote no log and the line failed with "no host.log (it ended SIGKILL)". A kill before
  `main()` never reaches the door (the binary's own code), and a crash or jetsam would read the
  same, so the death is not taken as a pass. When the copy dies that way, by a SIGKILL the check
  did not send and before any line, the check signs the same copy again ad hoc without the
  hardened runtime (the signature macOS runs loose, as on a PR's packs) and runs it again: the
  program's bytes are the release's, so the full test (drops the names, says it found no show,
  nothing listened on either run, no mark) is the door measured on the release's own code.
  What codesign says of the Developer ID copy and of the app, and the kernel's or AMFI's lines
  for the pid, are printed beside it for the reader.
- **Dawn on the release Mac.** The `owner-mac` runners had no cmake or go, so "Build dawn.node" was
  skipped and the app shipped without the Metal helper. On the always-on Mac, cmake and ninja were
  already there and go is now installed (all under the Homebrew prefix that the runners' `.path`
  already names). `mac/dawn/build.sh` ran there once under maclock (17.6 min, exit 0, its
  importIOSurface check passed), so the release job's Dawn build is warm.

Checks: `npm run lint`, `npm run sizes`. The new line runs only on macOS; the next release run of
`desktop.yml` is its proof (docs/plan/needs/13-native-4d-2-mac.md).

## Found

- 13-native-6b-14m: the MacBook Pro's runner also carries `owner-mac`; its tools were last used
  by hand (dawn.node rebuilt there 12-21), and whether its runner's PATH finds cmake and go is
  to be read there (docs/plan/needs/13-native-4d-2-mac.md).

## Notes

- 13-native-6b-14h: tools on the always-on Mac done and its Dawn cache warm; the 20-minute cold
  build is paid once per Dawn version, not per release.
