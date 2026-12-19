# 54n-11: the Gate A list held by a check, and the native lines for awake, quits and the display

Ships: 54n-11a

Gate A's list (PLAN 54n-A) was true only on the day it was written: it says which of
`npm run desktop`'s proofs the native Mac app must match, and nothing went red when `desktop`
gained a proof the list did not name. `npm run gatelist` (`scripts/gatelist.mjs`, the logic shard,
every PR) now reads both sides from their sources: every name `desktop` can print, taken from
the `check(...)` calls in `scripts/desktop*.mjs` with the TypeScript parser, and every name the
list quotes, in a row's "Electron's proof" cell or in "Not on the list, and why". It is red on
a proof the list does not name and on a name the list quotes that `desktop` no longer makes.
Each rule is proven on made sources first (a proof added, a proof renamed, a name quoted in the
wrong cell).

Its first run on the real list was red. Two proofs were real gaps, now rows 37 and 38 with
items of their own (below). Five were named without quotes or not at all: "system
audio" (row 10), "NDI out" (row 23), "a window gone" (its second half is row 32, its first is
Electron's own and is in "Not on the list") and "Syphon out" and "Metal wall" (both in "Not on
the list"). The list now quotes them; the check reads 24 proofs in five files, 23 names, ok.

The native lines 54n-11 and 54n-10 ask for are written and not yet read. `scripts/macshell-gate.mjs`
adds to `npm run macshell`: in part 3 (a Mac), the app's process read in macOS's own list of
what keeps the display awake (with `caffeinate` as a control that must be seen and this script
as one that must not), a phone of the check's own joining the app's show server, hearing the
plate's state from the show window and changing a setting on it, and the show's window closed as
its red button closes it with a projector open, the app gone with code 0 and its port bindable
again. In part 2 (`--core`, every PR), the two readings those lines lean on are proven on known
answers: the awake-list reader on a made listing (two processes whose ids share digits, a system
hold and a display hold), and the phone's reading on the real `server/remote-server.js` with no
display, a wrong key, a display that is not the page asked about and a deaf display, each of
which must read as a failure, and an honest display, which must pass (Audio Impact 0.6 heard,
0.63 heard back after the change). Two cases in the app's check door serve the Mac lines
(`check-pid`, `check-close-show`).

`npm run macshell -- --core` was run whole in a cloud session with a Swift toolchain unpacked
beside it: 142 of 142, two of them the new core readings. The pull request's native Mac job
compiles the two door cases when it packs the app (`scripts/macpack.mjs` runs `swift build`),
and nothing has run them or part 3.

One review of the new checks (the check skeptic) found five ways they could pass while
measuring nothing, and each is closed with a made case that is red without the fix. `gatelist`
counted only plain `check(...)` calls, so a proof made through `h.check(...)`, `check.call(...)`
or a renamed hand-off was not a proof to it: any use of `check` or `skip` it cannot follow is
now red. It read a name's variable file-wide, so a shadowing parameter or a reassigned `let`
gave a name the source never prints: names are read in their own scope, and one that cannot be
read is red. A name covered every line under it, so a new `desktop` line under an old name (a
sixth "OSC closed", say) reached no row: the lines under each name are counted and pinned, 58
lines under 24 names on 2026-12-19, and a count that moves is red until the new line is read
against its row. The name it sets aside ("the run finished") is set aside only as the one call
in `scripts/desktop.mjs`. And the awake line passed on any display hold in the app's name,
which a web view playing sound can take with AppDelegate's own hold deleted: it now asks for
the hold that carries the app's reason, "A show is on", proven on a made listing with a web
view's hold beside a system hold under that reason.

## Found
- **54n-11a** (S, shipped 2026-12-19): **The parity list's own check**, `npm run gatelist`: red
  when `npm run desktop` makes a proof 54n-A does not name, and when 54n-A quotes a name
  `desktop` no longer makes. Gate A row 36. The half of 54n-11 that needs no Mac.
- **54n-11b** (S, open): **Each `desktop` line read against its row's native proof.** The list
  matches names, and a name can stand on several different lines: "projector" on 8, "OSC
  closed" on 5, "licence" and "entitlements" on 4 each. `npm run gatelist` pins how many (58
  under 24 names) so a new one is seen, but nobody has yet read the 58 one by one against the
  "Native's proof" cells. Row 15 is the first to look at: its native proof names the "OSC"
  line only, and "OSC closed" has four of its own (a new app listens for none, the Show menu
  opens and closes it with no restart, the assistant's choice is the menu's, the choice is
  kept for the next launch). The outcome is a row per line the native check lacks, or the cell saying which
  native line answers it.
- **54n-12** (S, open): **Ambient TV's caps read in the native app**: with Ambient picked, the
  page steps at thirty a second and draws under the cap on a 120 Hz screen; picked off, sixty
  again. `desktop`'s "ambient TV" line, for this app. Found by `npm run gatelist` (row 37): the
  native check holds that the menu's pick reaches the page, not that the plate slows.
- **54n-13** (S, open): **The crash report's road out of the native app**: the report Worker's
  address is in the bundles the native app serves and the Worker's preflight answers the app's
  origin. `desktop`'s "workers" line, for this app. Found by `npm run gatelist` (row 38):
  `desktop.yml` passes the address to the native build and nothing reads it there; the native
  app's origin is not Electron's, so the Worker's allow-list may not name it.

## Notes
- **54n-11**: its check shipped as 54n-11a. Its two native lines (rows 4 and 7: kept awake,
  quits and frees the port) are written and wait on a Mac's reading,
  `docs/plan/needs/54n-11-mac.md`. Row 4's "Native's proof" and row 7's still read as before in
  the list; they change when the Mac has read the lines.
- **54n-10**: the two lines are written (row 22), their phone proven on the real show server in
  `--core`; the app's half waits on a Mac, `docs/plan/needs/54n-10-mac.md`.
- **54n-8**: shipped 2026-12-05 (row 18); only 54n-8b is open. It was still being handed on as
  owed on 2026-12-19.
- **54n-3**: shipped 2026-11-29 (every encoder outputs something), but 54n-A's row 25 still
  says "owed", and row 24 says the stream is owed though 13-native-5 shipped. The list's
  "Native today" column is not kept by the fold; a pass over rows 6, 8, 15 to 19, 24 and 25
  against the item rows would put it right.
- **54n-11**: the Tally in 54n-A now says 38 rows; its counts of done and owed are 2026-12-05's.
