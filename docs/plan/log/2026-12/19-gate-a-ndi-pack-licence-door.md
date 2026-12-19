# 13.3-7b, 13-native-4d-2: libndi packed into the native app, and its licence door tried

Ships: 13.3-7b, 13-native-4d-2

**13.3-7b.** `scripts/macpack.mjs` now packs NDI's library into `Contents/Resources/ndi`
(`scripts/macpack-ndi.mjs`), from `--ndi-dir`, `CHROMAGLASS_NDI_DIR` or desktop/fetch-ndi.mjs's
folder, which desktop.yml's native job now fills as the Electron job does. The SDK never enters
the repository. It is signed by the app's identity beside dawn.node, because Node and the app run
with library validation. `--check` holds the library and its licence (and Version.txt when NDI ships one), a signature of the app's team (or ad hoc
on an ad hoc pack), the arm64 slice, the seven `NDIlib_*` symbols the sender binds, and a load
on the packed Node: a dlopen that reaches "self-register" has mapped the library and passed
validation. A pack without it says so, and `--check` fails unless CI wrote
`CHROMAGLASS_NDI_FETCH=failed` (NDI's download down), the Electron check's own rule.

**13-native-4d-2.** `--check` tries the door on the real packed app (`scripts/macpack-door.mjs`).
A forged Pro key is signed with a pair of the check's own. The packed Node first shows the
forgery working where the door is open: the key is valid Pro with `LICENSE_PUBLIC_KEY` set and
Free without it, and a `NODE_OPTIONS --require` hook runs. Then the app is opened with all of it
in its environment, plus a sign-in emulator. Its server must answer Free with sign-in required,
refuse the forged key with 403, leave no hook mark, and name what it dropped on its launch line.
With desktop.yml's one-time check key (`DESKTOP_CHECK_PRIVATE_KEY_FILE`, now passed to the native
check), a key signed by it must unlock Pro: the door opens to the right key. Last, the binary is
copied out of its bundle and run with the network off and `CHROMAGLASS_REPO`/`SERVER_ROOT`/`NODE`
pointing at the app's own server. A release build is always packed, so it must drop all of them,
say it could not find its show and listen on nothing.

Checked in the cloud: `node --check` on the three modules, lint, sizes. The lines themselves
run only on a Mac: desktop.yml's native job, whose one-time check key every run makes. A pull
request's pack is ad hoc, so library validation is tried only on a signed pack:
`needs/13-native-4d-2-mac.md`.

## Found
- **13-native-4d-3** (S, open): `CHROMAGLASS_LIBNDI` is not on LicenceDoor's never-packed list,
  so a packed app loads whatever dylib its environment names, ahead of its own signed copy.
  Library validation refuses one of another team on a Developer ID build, but an ad hoc pack has
  no validation. Drop it when packed (or check the team before dlopen), as `NODE_*` and `DYLD_*` are.

## Notes
- **13-native-4d-2**: the page's own lines under WebKit with the network off (the page, not
  only the helper, must not reach out) stay an owner's-Mac reading in the needs file.
- **13.3-7**: on a packed app the MBP reading no longer needs `CHROMAGLASS_LIBNDI`.
