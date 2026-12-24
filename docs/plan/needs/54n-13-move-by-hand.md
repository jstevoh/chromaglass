# 54n-13: the installed Electron copies moved to the native app by hand, and the workers line read
Need: mac
Mac: any
Item: 54n-13
Run: node scripts/macpack.mjs --check "mac/release/ChromaGlass Native.app"
Waits: the owner's two Macs leaving Electron with their show; the first native release check that has the crash report's address
Added: 2026-12-23

There is no hand-over release (the owner, 2026-12-23): Electron's feed stays at 1.3.3021. On
each Mac with the Electron app (the Air and the MacBook Pro), after the 12-30 rehearsal:

1. In the Electron app, Set → **Back up everything** (one `.chromaglass-show.json` in
   Downloads: looks, sets, sequences, liquids, MIDI map, projector layout, stream
   destinations). Quit it.
2. Open the native app. On first open it carries the files Electron kept beside its page
   (show.json, license.json, tvs.json, the assistant and TLS folders; Handover.swift), once,
   never over a file the native app already has. If `handover.json` is already in
   `~/Library/Application Support/ChromaGlass Native` from an earlier open, nothing new comes
   across, so sign in again there if the licence does not show.
3. Set → **Restore from backup…** with the file from step 1. Read the set, a saved look and the
   MIDI map back. Re-enter each stream key (they stay in the keychain under Electron's name)
   and pair the TVs again if they do not show.
4. Leave the Electron app in Applications until `desktop/` is deleted on the owner's word.

The workers line: the first release run of the native job with the repository secret
`VITE_CRASH_REPORT_URL` set prints `ok   workers: …` with the bundle count and the preflight's
status; while the secret is unset it prints `skip  workers: …`, which is right.

The wiring itself (the env name, the packed site's folder, the served port) has not yet been
seen to fail on a Mac: every run so far skips. Once on either Mac, with a packed app built
without the address, run
`VITE_CRASH_REPORT_URL=https://example.invalid/report node scripts/macpack.mjs --check "mac/release/ChromaGlass Native.app"`
and it must print `FAIL  workers: … the address in none; … got no answer`. Then delete this file.
