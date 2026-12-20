# 13-native-4d-3: the packed app drops CHROMAGLASS_LIBNDI
Need: mac
Mac: mbp
Item: 13-native-4d-3
Run: the native job's log in a release run of `desktop.yml` (`node scripts/macpack.mjs --check`), or by hand on the MacBook Pro after a pack, `node scripts/macpack.mjs --check "mac/release/ChromaGlass Native.app"`
Waits: the `licence door` line that names what the opened app dropped must list `CHROMAGLASS_LIBNDI` beside `FIREBASE_AUTH_EMULATOR`, `LICENSE_PUBLIC_KEY` and `NODE_OPTIONS`; the `libndi` lines still load the app's own copy
Added: 2026-12-20

The cloud run (`npm run macshell -- --core` with a Linux Swift) proves the rule and the library
list; this run proves the real packed binary reads the same list, with the variable set to a
library in the forger's folder. If the door line is red because the name is missing, the binary
was packed before this change.
