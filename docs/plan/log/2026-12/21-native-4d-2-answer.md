# 13-native-4d-2: the release run answers the licence door and libndi needs

Ships: none

The held release build of 2026-12-21 (`desktop.yml` run 50870057499, native job on the owner's
always-on Mac, version 1.3.3029, Developer ID, macOS 27.2.1) passed `node scripts/macpack.mjs
--check` 37 of 37. That run is what the needs 13-native-4d-2-mac and 13-native-4d-3-mac waited
for, so both files are deleted here and the answer is written below. The one part of 4d-2 no
check takes (Wi-Fi off, Console watched by a person) stays as the narrower
`docs/plan/needs/13-native-4d-2-wifi-off-mbp.md`.

The same PR stops the release log printing the runner's home folder through `CG_DAWN_NODE`.
"Build dawn.node" wrote build.sh's absolute output path into `$GITHUB_ENV`, and every later step's
log opens with the job's env, so the home folder showed in 6 lines of the run's public log. The
step now writes the path relative to the workspace (`path.relative(process.cwd(), …)`). Every step
that reads it runs from the workspace root and `macpack.mjs` resolves it with `path.resolve`, so it
names the same file; the Dawn build sits beside the runner's folder under the same home, so the
relative path climbs out without naming the home. Lines of the run's log naming the home through
`CG_DAWN_NODE`: 6 before, 0 expected on the next release run.

Checks: `npm run lint`, `npm run sizes`, `npm run planlog`. The workflow change runs only on the
owner's Mac; the next release run's "Pack the native app" and "Check the packed app" steps (the
plate drawn by Metal packed whole, dawn.node loads under the signature) are its proof.

## Notes
- **13-native-4d-2** Run 50870057499 answered every line of the need that a check takes. libndi:
  packed with NDI's notices (30.5 MB, v6.4.0.2), signed as the app is, arm64 with all 7 entry
  points NdiOut.swift resolves, and the packed Node loads it under the app's library validation.
  Licence door: the forged key is Pro on the bare Node with the forger's key and an invalid
  signature without it, and the NODE_OPTIONS mark is left on bare Node (the controls); the opened
  app says Free and asks for sign-in with the forged key in place, refuses the typed forged key
  (403), opens Pro with the build's one-time check key, leaves no NODE_OPTIONS mark, and quits on
  SIGTERM with 0. The loose copy: macOS killed the Developer ID copy 0.0 s in (the kernel's
  check_signature error 1, load code signature error 4; codesign refused the copy and passed the
  app), so the check signed it ad hoc and ran it again, and the line "copied out of its bundle
  (signed ad hoc, as macOS will not run the Developer ID copy loose)" passed: no show, 7 names
  dropped, nothing listened. Network off: the profile the app opens in refuses a connection
  (EPERM). Left: the by-hand Wi-Fi-off look at Console (needs/13-native-4d-2-wifi-off-mbp.md).
- **13-native-4d-2** The release log still names the runner's home folder in 39 lines the
  workflow does not write: the runner's own lines (working directory, git's safe.directory and
  .gitconfig copy, the tool cache, npm's cache), MAC_SIGN_KEYCHAIN under `$RUNNER_TEMP`,
  fetch-ndi's folder line, Swift's warnings with absolute paths and codesign's "replacing existing
  signature". Making them all relative is not in a workflow's reach; the repository going private,
  or a runner account with a neutral name, ends it.
- **13-native-4d-3** Answered by the same run: the opened app's own log names what it dropped as
  CHROMAGLASS_LIBNDI, FIREBASE_AUTH_EMULATOR, LICENSE_PUBLIC_KEY, NODE_OPTIONS, and the libndi
  lines still load the app's own copy.
