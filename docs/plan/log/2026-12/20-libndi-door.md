# 13-native-4d-3: a packed app loads only its own NDI library

Ships: 13-native-4d-3

`CHROMAGLASS_LIBNDI` names a libndi for NdiOut to `dlopen` into the app's own process, the one
that holds the licence. It was not on LicenceDoor's never-packed list, and even if it had been,
`NdiHost` built its library list from the raw process environment, so the door's filter would not
have reached it. Now the variable is on the list (`LicenceDoor.swift`), `NdiLibrary.places` takes
`packed:` and reads the environment through `LicenceDoor.decide` when it is set, and `ShowHost`
hands `Launch.packed` to `NdiHost(packed:)`. From the repository the variable still leads the list,
so the checks' stand-in and a developer's own libndi keep working. `NDI_RUNTIME_DIR_V6` (NDI's own
runtime folder) and NDI Tools stay: library validation on a Developer ID build is the lock on those.

Checks, run here with a Linux Swift 6.2 (`npm run macshell -- --core`, 209 of 209): the door line
now drops 16 names, `CHROMAGLASS_LIBNDI` among them (`scripts/macshell-host.mjs`); two new NDI lines
(`scripts/macshell-ndi.mjs`) prove a packed app's list is Electron's with the variable unset, the
app's own copy first, and that a packed sender pointed by the variable at the loadable stand-in
opens nothing and says it looked only in its own places, while the repository's list, as a control,
still starts with the variable. `scripts/macpack-door.mjs` now also forges the variable on the real
packed app and requires the door to name it among what it dropped (a Mac's run).
A third NDI line reads the two app lines no Linux build compiles (`NdiHost` passes `packed: packed`,
`ShowHost` makes it with `launch.packed`). Control: with the name taken off `neverPacked` the run is
203 of 210 (the door line says "still there: CHROMAGLASS_LIBNDI", both new NDI lines go red and the
packed sender opens the stand-in); with it back, 210 of 210.

## Found
- **13-native-4d-4** (S, open): the Electron app's `desktop/libndi.js` still reads `CHROMAGLASS_LIBNDI` when packed. Left alone on purpose: Electron takes fixes only and retires in late January, its hardened runtime keeps library validation on, and `scripts/desktop-ndi.mjs` points the packed app at the stand-in through that variable. If Electron outlives Gate A, gate it on `app.isPackaged` and move that check to a repository launch.
- **13-native-4d-5** (XS, open): `docs/checks-map.md` and the header of `scripts/macpack-door.mjs` name "`swift test`'s LicenceDoorTests", but `mac/` has no test target; the rule is held by `scripts/macshell-host.mjs`'s door lines through the probe. Correct the two references.

- **13-native-4d-6** (XS, open, the owner's call): `NDI_RUNTIME_DIR_V6` still reaches a packed app's list, so with the app's own copy missing it names a folder to load from. On a Developer ID build library validation refuses any libndi not signed by the app's team (and so also Vizrt's own runtime and NDI Tools), so it matters only on an ad hoc pack; decide whether a packed app drops it too, or drops those two places altogether since validation already makes them dead.

## Notes
- **13-native-4d-3**: done in code and checked in a cloud session with Swift; the packed, signed app's door line naming the variable waits on a Mac (`docs/plan/needs/13-native-4d-3-mac.md`).
