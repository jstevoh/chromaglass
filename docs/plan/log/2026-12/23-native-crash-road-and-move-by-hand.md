# 54n-13: the crash report's road out of the native app, and the Electron copies moved by hand

Ships: 54n-13

**54n-13 (Gate A row 38).** `npm run gatelist` found on 2026-12-19 that `desktop`'s "workers"
line had no native twin: desktop.yml built the native app's site with the crash report's
address, and nothing read the address back out of what the packed app serves or asked the
report Worker from the native page's origin. `macpack --check` now does, in its own module
(`scripts/macpack-workers.mjs`, because macpack.mjs is past 40 KB): every .js under the packed
`dist`, then a preflight from `http://localhost:<the port this open served on>`, which is the
origin WebKit sends (ShowWindow.swift's `home`). A run without the address prints a skip line,
not an ok, as the Electron line does; desktop.yml now passes `VITE_CRASH_REPORT_URL` to the
step that runs `--check`. The Worker itself needed no change: its list already allows
`http://localhost:<any port>` (server/report-worker.js `ALLOWED_ORIGINS`), and the new
known-answer check `npm run macworkers` (logic shard) holds that to the real Worker module
behind a local server: 5 of 5 (address in a nested chunk ok; address dropped, a Worker naming
only the public site, no bundles each FAIL; no address a skip).

**No hand-over release (the owner, 2026-12-23).** The L8 plan wanted one last Electron
release to point Electron's update feed at the native app, and the release thread says no
more Electron releases. A feed-only path exists: Sparkle and Squirrel.Mac would take a native
app packed under the Electron app's bundle id, served from a held `desktop-v` release with
`scripts/handoverfeed.mjs`'s latest-mac.yml, and Sparkle later accepts the bundle id changing
back to `art.chromaglass.native` because it trusts a valid EdDSA signature over the code
signature's designated requirement (Sparkle's SUUpdateValidator, 2.x). Its costs decided it:
WKWebView keeps page storage per bundle id, so the flip back would drop the saved looks and
set a second time (or every native release would need a second pack under Electron's id),
and it is a release in the freeze, for about two installed copies (release downloads:
desktop-v1.3.3021 latest-mac.yml fetched 2 times, its zip 2). So the Electron feed stays at
1.3.3021, never moves again, and the installed copies move by hand
(docs/plan/needs/54n-13-move-by-hand.md). Electron 1.3.3021 stays installed as the 12-30
rehearsal's spare; deleting `desktop/` still waits for the owner's typed words.

## Found

- **54n-13b** (S): the workers line reads the packed site off disk; the page WebKit loads is
  the same bytes (the open line proves index.html byte for byte), but a line that reads the
  chunks the opened page fetched would also prove the served chunks, as desktop's does.

## Notes

- **54n-1** the hand-over kit (PR 1811) stays in the code but is never switched on: no
  latest-mac.yml with `handover: true` will be published. Retiring it goes with `desktop/`.
- **54n-2c** steps 2 and 3 (the kit on a hand-over feed, the held update below macOS 26) will
  not be taken: there is no hand-over feed. Step 1 (the file carry) still holds for any Mac.
